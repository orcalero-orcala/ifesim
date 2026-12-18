"use strict";

const pairDialog = $("pair-dialog");
const codeOutput = $("pair-code");
const pairStatus = $("pair-status");
const pairApproval = $("pair-approval");
const pairDisconnect = $("pair-disconnect");
const regeneratePair = $("regenerate-pair");
const codeLifetime = 5 * 60 * 1000;
let passengerPair;

function closePassengerPair(message, notify = false) {
  const session = passengerPair;
  passengerPair = undefined;
  if (session) {
    clearTimeout(session.timeout);
    const link = session.attempt?.link;
    const node = session.node;
    const mqtt = session.mqtt;
    if (notify && session.approved && link?.open) {
      link.send({type: "disconnect"});
      setTimeout(() => {
        link.close();
        node?.close();
        mqtt?.close();
      }, 60);
    } else {
      closePairAttempt(session);
      node?.close();
      mqtt?.close();
    }
  }
  codeOutput.hidden = true;
  pairApproval.hidden = true;
  pairDisconnect.hidden = true;
  regeneratePair.hidden = !message;
  pairStatus.textContent = message || "";
}

function closePairAttempt(session) {
  const attempt = session.attempt;
  session.attempt = undefined;
  if (!attempt) return;
  clearTimeout(attempt.timeout);
  attempt.link?.close();
}

function readyForCode() {
  pairApproval.hidden = true;
  pairStatus.textContent = words("Enter this code on the other device.", "Masukkan kode ini di perangkat lain.");
}

async function startPassengerPair() {
  closePassengerPair();
  const session = {};
  passengerPair = session;
  pairStatus.textContent = words("Connecting to PeerJS…", "Menghubungkan ke PeerJS…");

  for (let tries = 0; tries < 3; tries++) {
    if (passengerPair !== session) return;
    session.code = pairingCode();
    const node = openPeerNode(passengerPeerId(session.code), {
      autoReconnect: true,
      onConnection: (conn) => acceptPairRequest(session, conn),
      onError: () => {
        if (passengerPair !== session || session.approved) return;
        closePassengerPair(words("PeerJS connection failed. Try again.", "Koneksi PeerJS gagal. Coba lagi."));
      }
    });
    session.node = node;
    try {
      await node.ready;
      if (passengerPair !== session) {
        node.close();
        return;
      }
      session.mqtt = openMqttRelay(
        passengerMqttTopic(session.code),
        (data) => handlePassengerMqtt(session, data),
        () => {
          if (passengerPair === session && session.approved && session.attempt?.isMqtt) {
            closePassengerPair(words("Admin connection lost.", "Koneksi Admin terputus."));
          }
        }
      );
      session.mqtt.ready.catch(() => {});
      session.expires = Date.now() + codeLifetime;
      session.timeout = setTimeout(() => {
        if (passengerPair === session) closePassengerPair(words("Code expired. Generate a new one.", "Kode kedaluwarsa. Buat kode baru."));
      }, codeLifetime);
      codeOutput.value = session.code;
      codeOutput.hidden = false;
      readyForCode();
      return;
    } catch (err) {
      node.close();
      if (session.node === node) session.node = undefined;
      if (err?.type === "unavailable-id" && tries < 2) continue;
      if (passengerPair === session) {
        closePassengerPair(words("PeerJS is unavailable. Check your internet and try again.", "PeerJS tidak tersedia. Periksa internet dan coba lagi."));
      }
      return;
    }
  }
}

function acceptPairRequest(session, conn) {
  if (passengerPair !== session || session.attempt || !pairDialog.open || Date.now() >= (session.expires || 0)) {
    try { conn.close(); } catch { /* Ignore close errors. */ }
    return;
  }
  const attempt = {remotePeerId: conn.peer};
  session.attempt = attempt;
  const failAttempt = () => {
    if (passengerPair !== session || session.attempt !== attempt) return;
    if (session.approved) {
      closePassengerPair(words("Admin connection lost.", "Koneksi Admin terputus."));
    } else {
      closePairAttempt(session);
      readyForCode();
    }
  };
  attempt.timeout = setTimeout(failAttempt, 20000);
  attempt.link = watchPeerConnection(conn, {
    openTimeoutMs: 15000,
    onOpen: () => {
      if (passengerPair !== session || session.attempt !== attempt) return;
      pairStatus.textContent = words("Admin device connecting…", "Perangkat Admin sedang terhubung…");
    },
    onData: (data) => onPairMessage(session, attempt, data),
    onClose: failAttempt,
    onError: failAttempt
  });
}

function handlePassengerMqtt(session, data) {
  if (passengerPair !== session || typeof data?.replyTo !== "string" ||
      !data.replyTo.startsWith("garuda-ife/pair/v1/admin/")) return;

  if (session.attempt?.isMqtt) {
    if (session.attempt.replyTo === data.replyTo) {
      onPairMessage(session, session.attempt, data);
    }
    return;
  }

  if (session.approved || !pairDialog.open || Date.now() >= (session.expires || 0) || data.type !== "hello") return;
  closePairAttempt(session);

  const replyTo = data.replyTo;
  const attempt = {isMqtt: true, replyTo};
  session.attempt = attempt;
  attempt.timeout = setTimeout(() => {
    if (passengerPair === session && session.attempt === attempt && !session.approved) {
      closePairAttempt(session);
      readyForCode();
    }
  }, 20000);
  attempt.link = {
    get open() { return Boolean(session.mqtt?.open); },
    send(msg) { return session.mqtt?.publish(replyTo, msg) || false; },
    close() {}
  };
  onPairMessage(session, attempt, data);
}

function onPairMessage(session, attempt, data) {
  if (passengerPair !== session || session.attempt !== attempt) return;
  if (data?.type === "disconnect") {
    if (session.approved) closePassengerPair(words("Admin device disconnected.", "Perangkat Admin terputus."));
    else { closePairAttempt(session); readyForCode(); }
    return;
  }
  if (!session.approved && data?.type === "hello" && Date.now() < session.expires &&
      typeof data.verification === "string" && /^[0-9A-F]{4}–[0-9A-F]{4}$/.test(data.verification)) {
    clearTimeout(attempt.timeout);
    attempt.ready = true;
    $("pair-verification").textContent = data.verification;
    pairApproval.hidden = false;
    pairStatus.textContent = words("Compare the verification code with the Admin device.", "Cocokkan kode verifikasi dengan perangkat Admin.");
    attempt.link.send({type: "waiting"});
    return;
  }
  if (!session.approved || data?.type !== "command" || !Number.isSafeInteger(data.requestId)) return;
  const next = remoteFlightState(data.patch);
  if (!next) {
    sendRemoteState({requestId: data.requestId, error: "The passenger screen could not apply that change."});
    return;
  }
  writeStorage(storageKey, next);
  receive(next, {echoRemote: false});
  channel?.postMessage({type: "state", state});
  sendRemoteState({requestId: data.requestId});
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
  if (session?.approved) session.attempt.link.send({type: "state", state, playing: !safetyScreen.hidden, ...details});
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
  if (!session?.attempt?.ready || Date.now() >= session.expires) return;
  session.approved = true;
  clearTimeout(session.timeout);
  clearTimeout(session.attempt.timeout);
  if (!session.attempt.isMqtt) session.mqtt?.close();
  session.attempt.link.send({type: "approved", state, playing: !safetyScreen.hidden});
  codeOutput.hidden = true;
  pairApproval.hidden = true;
  pairDialog.close();
};
$("decline-pair").onclick = () => {
  const session = passengerPair;
  if (!session?.attempt) return;
  session.attempt.link.send({type: "declined"});
  closePairAttempt(session);
  readyForCode();
};
regeneratePair.onclick = startPassengerPair;
pairDisconnect.onclick = () => closePassengerPair(words("Admin device disconnected.", "Perangkat Admin terputus."), true);
pairDialog.addEventListener("close", () => {
  if (!passengerPair?.approved) closePassengerPair();
});
