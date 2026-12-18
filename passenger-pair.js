"use strict";

const pairDialog = $("pair-dialog");
const codeOutput = $("pair-code");
const pairStatus = $("pair-status");
const pairApproval = $("pair-approval");
const pairDisconnect = $("pair-disconnect");
const regeneratePair = $("regenerate-pair");
const codeLifetime = 5 * 60 * 1000;
let passengerPair;

function closePassengerPair(message) {
  const session = passengerPair;
  passengerPair = undefined;
  if (session) {
    clearTimeout(session.timeout);
    clearTimeout(session.approvalTimeout);
    session.peer?.destroy();
  }
  codeOutput.hidden = true;
  pairApproval.hidden = true;
  pairDisconnect.hidden = true;
  regeneratePair.hidden = !message;
  pairStatus.textContent = message || "";
}

async function startPassengerPair() {
  closePassengerPair();
  const session = {};
  passengerPair = session;
  pairStatus.textContent = words("Creating a pairing code…", "Membuat kode pairing…");
  try {
    const Peer = await loadPairingPeer();
    if (passengerPair !== session) return;
    registerPassengerPeer(session, Peer, 0);
  } catch {
    if (passengerPair === session) closePassengerPair(words("Could not start pairing. Try again.", "Pairing gagal dimulai. Coba lagi."));
  }
}

function registerPassengerPeer(session, Peer, attempt) {
  const code = pairingCode();
  const peer = new Peer(pairingPeerId(code));
  session.peer = peer;
  clearTimeout(session.timeout);
  session.timeout = setTimeout(() => {
    closePassengerPair(words("Pairing timed out. Generate a new code.", "Waktu pairing habis. Buat kode baru."));
  }, 15000);
  peer.on("open", () => {
    if (passengerPair !== session || session.peer !== peer) return;
    clearTimeout(session.timeout);
    session.expires = Date.now() + codeLifetime;
    session.timeout = setTimeout(() => {
      closePassengerPair(words("Code expired. Generate a new one.", "Kode kedaluwarsa. Buat kode baru."));
    }, codeLifetime);
    codeOutput.value = code;
    codeOutput.hidden = false;
    pairStatus.textContent = words("Enter this code on the other device.", "Masukkan kode ini di perangkat lain.");
  });
  peer.on("connection", (link) => acceptPairRequest(session, link));
  peer.on("error", (error) => {
    if (passengerPair !== session || session.peer !== peer || session.approved) return;
    if (error.type === "unavailable-id" && attempt < 3) {
      peer.destroy();
      registerPassengerPeer(session, Peer, attempt + 1);
      return;
    }
    closePassengerPair(words("Pairing server unavailable. Try again.", "Server pairing tidak tersedia. Coba lagi."));
  });
}

function acceptPairRequest(session, link) {
  if (passengerPair !== session || session.link || Date.now() >= (session.expires || 0)) {
    link.close();
    return;
  }
  session.link = link;
  const releaseRequest = () => {
    if (passengerPair !== session || session.link !== link) return;
    if (session.approved) {
      closePassengerPair(words("Admin device disconnected.", "Perangkat Admin terputus."));
      return;
    }
    clearTimeout(session.approvalTimeout);
    session.link = undefined;
    pairApproval.hidden = true;
    pairStatus.textContent = words("Enter this code on the other device.", "Masukkan kode ini di perangkat lain.");
    link.close();
  };
  session.approvalTimeout = setTimeout(releaseRequest, 30000);
  link.on("open", () => {
    if (passengerPair !== session || session.link !== link || !pairDialog.open || Date.now() >= session.expires) {
      releaseRequest();
      return;
    }
    link.send({type: "waiting"});
    pairApproval.hidden = false;
    pairStatus.textContent = words("Approve the device you just connected.", "Setujui perangkat yang baru Anda hubungkan.");
  });
  link.on("data", (data) => {
    if (passengerPair !== session || !session.approved || session.link !== link || data?.type !== "command") return;
    if (!Number.isSafeInteger(data.requestId)) return;
    const next = remoteFlightState(data.patch);
    if (!next) {
      sendRemoteState({requestId: data.requestId, error: "The passenger screen could not apply that change."});
      return;
    }
    writeStorage(storageKey, next);
    receive(next);
    channel?.postMessage({type: "state", state});
    sendRemoteState({requestId: data.requestId});
  });
  link.on("close", releaseRequest);
  link.on("error", releaseRequest);
}

function remoteFlightState(patch) {
  if (!patch || typeof patch !== "object" || Array.isArray(patch)) return null;
  const fieldsInPatch = Object.keys(patch);
  const allowed = [...fields, "pa", "locked", "reset", "safety"];
  if (!fieldsInPatch.length || fieldsInPatch.some((field) => !allowed.includes(field))) return null;
  if (!safetyScreen.hidden && fieldsInPatch.some((field) => ["pa", "locked", "reset", "safety"].includes(field))) return null;
  const next = {...state, ...patch};
  if (!routeExists(next.origin, next.destination) || !["737", "777"].includes(next.aircraft)) return null;
  if (typeof next.flight !== "string" || !/^[A-Z0-9 -]{1,12}$/.test(next.flight) ||
      typeof next.seat !== "string" || !/^[0-9]{1,2}[A-K]$/.test(next.seat)) return null;
  if ((Object.hasOwn(patch, "seat") || Object.hasOwn(patch, "aircraft")) && !cabinForSeat(next.aircraft, next.seat)) return null;
  if (typeof next.gate !== "string" || next.gate.length > 12 ||
      typeof next.destinationTime !== "string" || next.destinationTime.length > 12) return null;
  const limits = {duration: [1, 1800], elapsed: [0, next.duration], altitude: [0, 60000], speed: [0, 1500], temperature: [-100, 80]};
  if (Object.entries(limits).some(([name, [min, max]]) =>
    !Number.isFinite(next[name]) || next[name] < min || next[name] > max)) return null;
  if (Object.hasOwn(patch, "pa") && typeof patch.pa !== "boolean") return null;
  if (Object.hasOwn(patch, "locked") && typeof patch.locked !== "boolean") return null;
  if (Object.hasOwn(patch, "safety")) {
    if (patch.safety !== true || state.pa) return null;
    next.safety = Date.now();
  }
  if (Object.hasOwn(patch, "reset")) {
    if (!["home", "welcome"].includes(patch.reset)) return null;
    next.reset = patch.reset + Date.now();
  }
  return next;
}

function sendRemoteState(details = {}) {
  const session = passengerPair;
  if (session?.approved && session.link.open) session.link.send({type: "state", state, playing: !safetyScreen.hidden, ...details});
}

function openPassengerPair() {
  notice.hidden = true;
  pairDialog.showModal();
  const localFile = location.protocol === "file:";
  const adminPage = new URL(localFile ? "admin/index.html" : "admin/", location.href);
  $("pair-admin-link").href = adminPage.href;
  $("pair-admin-link").textContent = localFile ? "Open Admin" : adminPage.host + adminPage.pathname;
  if (!passengerPair?.approved) startPassengerPair();
  else {
    pairDisconnect.hidden = false;
    pairStatus.textContent = words("Admin device connected.", "Perangkat Admin terhubung.");
  }
}

$("accept-pair").onclick = () => {
  const session = passengerPair;
  if (!session?.link?.open || Date.now() >= session.expires) return;
  session.approved = true;
  clearTimeout(session.timeout);
  clearTimeout(session.approvalTimeout);
  session.link.send({type: "approved", state, playing: !safetyScreen.hidden});
  session.peer.disconnect();
  codeOutput.hidden = true;
  pairApproval.hidden = true;
  pairDialog.close();
};
$("decline-pair").onclick = () => {
  const session = passengerPair;
  if (!session?.link) return;
  session.link.send({type: "declined"});
  clearTimeout(session.approvalTimeout);
  const link = session.link;
  session.link = undefined;
  pairApproval.hidden = true;
  pairStatus.textContent = words("Request declined. This code is still available.", "Permintaan ditolak. Kode ini masih berlaku.");
  link.close();
};
regeneratePair.onclick = startPassengerPair;
pairDisconnect.onclick = () => closePassengerPair(words("Admin device disconnected.", "Perangkat Admin terputus."));
pairDialog.addEventListener("close", () => {
  if (!passengerPair?.approved) closePassengerPair();
});
