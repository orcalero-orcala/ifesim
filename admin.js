"use strict";

const form = $("flight-form");
const pairing = new URLSearchParams(location.search).get("screen");
const mainScreen = window.opener;
const isRemoteAdmin = !mainScreen || !pairing;
const siteRoot = new URL("./", document.currentScript.src);
const seatPicker = $("seat-picker");
const aircraftSelect = form.elements.aircraft;
const seat = form.elements.seat;
const airportCodes = Object.keys(airports).sort((a, b) => airportName(a).localeCompare(airportName(b)));
let state = flightState(readStorage(storageKey, {}));
let additionalScreen;
let lastMainReply = 0;
let lastAdditionalReply = 0;
let initializedFromScreen = false;
let edited = false;
let safetyPending = new Set();
let safetyError = false;
let completedSafety = 0;
let remoteSession;
let remoteRequestId = 0;
let remotePlaying = false;

for (const code of airportCodes) form.elements.origin.add(new Option(airportLabel(code), code));
for (const [code, layout] of Object.entries(seatMaps)) aircraftSelect.add(new Option(layout.name, code));

function fillDestinations(preferred) {
  const destination = form.elements.destination;
  destination.replaceChildren(...airportCodes
    .filter((code) => routeExists(form.elements.origin.value, code))
    .map((code) => new Option(airportLabel(code), code)));
  if ([...destination.options].some((option) => option.value === preferred)) destination.value = preferred;
}

function showSelectedSeat() {
  $("selected-seat").textContent = seat.value || "Choose a seat";
}

function fillFlightForm() {
  fillDraft(state);
}

function fillDraft(draft) {
  for (const name of fields) {
    if (name !== "destination") form.elements[name].value = draft[name];
  }
  fillDestinations(draft.destination);
  if (!seatMaps[aircraftSelect.value]) aircraftSelect.value = defaults.aircraft;
  if (!cabinForSeat(aircraftSelect.value, seat.value)) seat.value = "";
  form.elements.elapsed.max = draft.duration;
  showSelectedSeat();
}

function drawSeatMap() {
  const aircraft = aircraftSelect.value;
  const cabin = $("seat-cabin").value;
  const grid = $("seat-grid");
  grid.replaceChildren();
  for (const {row, groups} of seatMaps[aircraft][cabin]) {
    const line = document.createElement("div");
    line.className = "seat-row";
    const rowNumber = document.createElement("span");
    rowNumber.className = "seat-row-number";
    rowNumber.textContent = row;
    line.append(rowNumber);
    for (const columns of groups) {
      const block = document.createElement("div");
      block.className = "seat-block";
      for (const letter of columns) {
        if (letter === " ") {
          const gap = document.createElement("span");
          gap.className = "seat-space";
          gap.setAttribute("aria-hidden", "true");
          block.append(gap);
          continue;
        }
        const code = row + letter;
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = letter;
        button.setAttribute("aria-label", code);
        button.setAttribute("aria-pressed", String(seat.value === code));
        button.onclick = () => {
          seat.value = code;
          showSelectedSeat();
          changeDraft();
          seatPicker.close();
        };
        block.append(button);
      }
      line.append(block);
    }
    grid.append(line);
  }
  grid.scrollTop = 0;
}

$("choose-seat").onclick = () => {
  const aircraft = aircraftSelect.value;
  const cabinSelect = $("seat-cabin");
  cabinSelect.replaceChildren(...Object.keys(seatMaps[aircraft]).filter((key) => key !== "name")
    .map((cabin) => new Option(cabin, cabin)));
  cabinSelect.value = cabinForSeat(aircraft, seat.value) || "Economy";
  $("seat-map-title").textContent = seatMaps[aircraft].name;
  drawSeatMap();
  seatPicker.showModal();
  $("seat-grid").querySelector('[aria-pressed="true"]')?.scrollIntoView({block: "nearest"});
};
$("seat-cabin").onchange = drawSeatMap;
aircraftSelect.onchange = () => {
  if (!cabinForSeat(aircraftSelect.value, seat.value)) seat.value = "";
  showSelectedSeat();
};
seatPicker.addEventListener("close", () => $("choose-seat").focus());

function estimateFlight(origin, destination) {
  const radians = Math.PI / 180;
  const [, latA, lonA] = airports[origin];
  const [, latB, lonB] = airports[destination];
  const dot = Math.sin(latA * radians) * Math.sin(latB * radians) +
    Math.cos(latA * radians) * Math.cos(latB * radians) * Math.cos((lonB - lonA) * radians);
  const distance = 6371 * Math.acos(Math.max(-1, Math.min(dot, 1)));
  const speed = distance > 4000 ? 880 : 810;
  return {duration: Math.round(32 + distance * 60 / speed), speed, aircraft: distance > 4000 ? "777" : "737"};
}

function updateManualDuration() {
  const estimate = estimateFlight(form.elements.origin.value, form.elements.destination.value);
  form.elements.duration.value = estimate.duration;
  form.elements.elapsed.max = estimate.duration;
  form.elements.elapsed.value = Math.min(Number(form.elements.elapsed.value), estimate.duration);
}
form.elements.origin.onchange = () => {
  fillDestinations(form.elements.destination.value);
  updateManualDuration();
};
form.elements.destination.onchange = updateManualDuration;

const pick = (items) => items[Math.floor(Math.random() * items.length)];
$("randomize-flight").onclick = () => {
  const activeOrigin = form.elements.origin.value;
  const activeDestination = form.elements.destination.value;
  const [origin, destination] = pick(routes.flatMap(([from, to]) => [[from, to], [to, from]])
    .filter(([from, to]) => from !== activeOrigin || to !== activeDestination));
  const estimate = estimateFlight(origin, destination);
  fillDraft({...defaults, ...estimate, origin, destination,
    flight: "GA" + (100 + Math.floor(Math.random() * 800)),
    seat: pick(aircraftSeats(estimate.aircraft, "Economy")),
    elapsed: 0, altitude: 0, speed: 0, temperature: 26
  });
  changeDraft();
  $("save-status").textContent = "Scenario ready. Apply flight to send it to the passenger screen.";
};

function updateStatus() {
  const active = Boolean(state.pa);
  const awaitingCommand = Boolean(remoteSession?.pending);
  const safetyActive = isRemoteAdmin ? remotePlaying :
    state.safety > 0 && completedSafety !== state.safety &&
      (safetyPending.size > 0 || Date.now() - state.safety < (safetySeconds + 20) * 1000);
  const status = active ? "Announcement in progress" : "No active announcement";
  if ($("announcement-status").textContent !== status) $("announcement-status").textContent = status;
  $("announce-start").disabled = active || safetyActive || awaitingCommand;
  $("announce-end").disabled = !active || awaitingCommand;
  $("announce-voice").disabled = active;
  $("announcement-preset").disabled = active;
  $("announcement-text").disabled = active;
  $("lock-toggle").textContent = state.locked ? "Enable IFE" : "Disable IFE";
  $("lock-toggle").disabled = safetyActive || awaitingCommand;
  const mainConnected = mainScreen && !mainScreen.closed && Date.now() - lastMainReply < 10000;
  const extraConnected = additionalScreen && !additionalScreen.closed && Date.now() - lastAdditionalReply < 10000;
  const screens = isRemoteAdmin ? Number(Boolean(remoteSession?.approved)) : Number(Boolean(mainConnected)) + Number(Boolean(extraConnected));
  $("play-safety").disabled = safetyActive || active || !screens || awaitingCommand;
  $("reset").disabled = safetyActive || awaitingCommand;
  $("open-entertainment").disabled = safetyActive || awaitingCommand;
  form.querySelector('button[type="submit"]').disabled = awaitingCommand;
  const safetyStatus = safetyActive ? "Safety video in progress." :
    safetyError ? "Playback failed on a passenger screen." :
    completedSafety && completedSafety === state.safety ? "Safety video finished." : "";
  if ($("safety-status").textContent !== safetyStatus) $("safety-status").textContent = safetyStatus;
  const connection = screens ? screens + (screens === 1 ? " passenger screen connected" : " passenger screens connected") : "No passenger screen connected";
  if ($("connection-status").textContent !== connection) $("connection-status").textContent = connection;
}

function receive(next) {
  if (!next || !routeExists(next.origin, next.destination)) return;
  state = flightState(next);
  if (!edited) fillFlightForm();
  updateStatus();
}

function publish(patch) {
  if (isRemoteAdmin) return publishRemote(patch);
  initializedFromScreen = true;
  state = {...state, ...patch};
  writeStorage(storageKey, state);
  const packet = {type: "state", state};
  channel?.postMessage(packet);
  sendFlightMessage(mainScreen, packet);
  sendFlightMessage(additionalScreen, packet);
  updateStatus();
  return true;
}

function changeDraft() {
  edited = true;
  $("save-status").textContent = "";
}
form.addEventListener("input", changeDraft);
form.addEventListener("invalid", (event) => {
  if ($("advanced-flight").contains(event.target)) $("advanced-flight").open = true;
}, true);
form.elements.duration.oninput = () => { form.elements.elapsed.max = form.elements.duration.value || 1800; };
form.onsubmit = (event) => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(form));
  if (!routeExists(data.origin, data.destination)) {
    $("save-status").textContent = "Choose a route from the destination list.";
    return;
  }
  for (const name of ["flight", "seat", "gate", "destinationTime"]) data[name] = data[name].trim().toUpperCase();
  if (!data.flight || !cabinForSeat(data.aircraft, data.seat)) {
    $("save-status").textContent = "Enter a flight number and choose a seat on the seat map.";
    return;
  }
  for (const name of ["duration", "elapsed", "altitude", "speed", "temperature"]) data[name] = Number(data[name]);
  edited = false;
  if (publish(data) && !isRemoteAdmin) {
    fillFlightForm();
    $("save-status").textContent = "Flight updated.";
  }
};

$("announce-voice").onchange = () => {
  $("spoken-controls").hidden = !$("announce-voice").checked;
  $("announce-error").textContent = "";
};
$("announcement-preset").onchange = (event) => {
  if (event.target.value) $("announcement-text").value = event.target.value;
  $("announce-error").textContent = "";
};
$("announcement-text").oninput = () => {
  $("announcement-preset").value = "";
  $("announce-error").textContent = "";
};
$("announce-start").onclick = () => {
  const spoken = $("announce-voice").checked;
  const message = $("announcement-text").value.trim();
  if (spoken && !message) {
    $("announce-error").textContent = "Choose a preset or enter a spoken message.";
    $("announcement-text").focus();
    return;
  }
  if (!publish({pa: true})) return;
  if (spoken && window.speechSynthesis && "SpeechSynthesisUtterance" in window) {
    const utterance = new SpeechSynthesisUtterance(message);
    utterance.lang = readStorage("garuda-ife.v5.language", "English") === "Bahasa Indonesia" ? "id-ID" : "en-US";
    window.speechSynthesis.speak(utterance);
  }
  $("announce-end").focus();
};
$("announce-end").onclick = () => {
  window.speechSynthesis?.cancel();
  publish({pa: false});
  $("announce-start").focus();
};
$("play-safety").onclick = () => {
  safetyError = false;
  completedSafety = 0;
  safetyPending = new Set([mainScreen, additionalScreen].filter((peer) => peer && !peer.closed));
  publish({safety: Date.now()});
};
$("lock-toggle").onclick = () => publish({locked: !state.locked});
function resetDisplay(page) {
  window.speechSynthesis?.cancel();
  if (publish({reset: page + Date.now(), pa: false, locked: false}) && !isRemoteAdmin) {
    $("display-status").textContent = page === "home" ? "Entertainment opened." : "Returned to the welcome screen.";
  }
}
$("reset").onclick = () => resetDisplay("welcome");
$("open-entertainment").onclick = () => resetDisplay("home");
$("display-open").onclick = () => {
  $("display-error").textContent = "";
  if (additionalScreen && !additionalScreen.closed) {
    additionalScreen.focus();
    return;
  }
  const url = new URL("index.html?passenger=1", siteRoot);
  additionalScreen = window.open(url, "garuda-ife-passenger", "popup,width=1280,height=800");
  $("display-error").textContent = additionalScreen ? "" : "Allow pop-ups to open a second passenger screen.";
};

window.addEventListener("message", (event) => {
  if (isRemoteAdmin || !isFlightMessage(event)) return;
  if (event.data.type === "safety-finished" && event.data.safety === state.safety &&
      (event.source === mainScreen || event.source === additionalScreen)) {
    safetyPending.delete(event.source);
    safetyError ||= Boolean(event.data.error);
    if (safetyPending.size === 0) completedSafety = state.safety;
    updateStatus();
    return;
  }
  if (event.source === mainScreen && event.data.type === "screen-ready") {
    lastMainReply = Date.now();
    if (!initializedFromScreen) {
      initializedFromScreen = true;
      receive(event.data.state);
    }
  } else if (additionalScreen && event.source === additionalScreen) {
    if (event.data.type === "screen-opened") sendFlightMessage(additionalScreen, {type: "state", state});
    else if (event.data.type !== "screen-ready") return;
    lastAdditionalReply = Date.now();
  } else return;
  updateStatus();
});
if (!isRemoteAdmin && channel) channel.onmessage = ({data}) => {
  if (data?.type === "state") receive(data.state);
};
window.addEventListener("storage", (event) => {
  if (!isRemoteAdmin && event.key === storageKey && event.newValue) receive(readStorage(storageKey, defaults));
});
function checkScreens() {
  for (const peer of safetyPending) {
    if (peer.closed) safetyPending.delete(peer);
  }
  sendFlightMessage(mainScreen, {type: "identify", pairing});
  sendFlightMessage(additionalScreen, {type: "identify"});
  const button = $("display-open");
  const label = additionalScreen && !additionalScreen.closed ? "Focus passenger window" : "Open passenger window";
  if (button.textContent !== label) button.textContent = label;
  updateStatus();
}

const pairingLogin = $("pair-login");
const pairingForm = $("pair-login-form");
const joinButton = pairingForm.querySelector('button[type="submit"]');
const pairingInput = $("code-input");

function endRemoteSession(message, notify = false) {
  const session = remoteSession;
  remoteSession = undefined;
  if (session) {
    clearTimeout(session.timeout);
    clearTimeout(session.pending?.timeout);
    const link = session.link;
    const node = session.node;
    if (notify && link?.open) {
      link.send({type: "disconnect"});
      setTimeout(() => {
        link.close();
        node?.close();
      }, 60);
    } else {
      link?.close();
      node?.close();
    }
  }
  window.speechSynthesis?.cancel();
  remotePlaying = false;
  $("crew").hidden = true;
  if (seatPicker.open) seatPicker.close();
  pairingLogin.hidden = false;
  joinButton.disabled = false;
  pairingInput.disabled = false;
  $("cancel-connect").hidden = true;
  $("admin-verification-box").hidden = true;
  $("pair-login-status").textContent = message;
  pairingInput.focus();
}

function publishRemote(patch) {
  const session = remoteSession;
  if (!session?.approved || session.pending) return false;
  const requestId = ++remoteRequestId;
  const command = {...patch};
  if (command.safety) command.safety = true;
  if (command.reset) command.reset = command.reset.startsWith("home") ? "home" : "welcome";
  session.pending = {
    requestId, patch,
    timeout: setTimeout(() => {
      if (remoteSession !== session || session.pending?.requestId !== requestId) return;
      endRemoteSession("The passenger screen stopped responding. Get a new pairing code to reconnect.");
    }, 8000)
  };
  $("command-status").textContent = "Sending to passenger screen…";
  session.link.send({type: "command", requestId, patch: command});
  updateStatus();
  return true;
}

function onRemoteData(session, data) {
  if (remoteSession !== session) return;
  if (data?.type === "waiting") {
    clearTimeout(session.timeout);
    session.timeout = setTimeout(() => endRemoteSession("This request expired. Try again with a current code.", true), 60000);
    $("pair-login-status").textContent = "Compare the verification code, then approve on the passenger screen.";
    return;
  }
  if (data?.type === "declined" || data?.type === "disconnect") {
    endRemoteSession(data.type === "declined" ? "The passenger screen declined the connection." : "The passenger screen disconnected.");
    return;
  }
  if (data?.type === "approved" && !session.approved && routeExists(data.state?.origin, data.state?.destination)) {
    session.approved = true;
    clearTimeout(session.timeout);
    edited = false;
    completedSafety = 0;
    safetyError = false;
    $("command-status").textContent = "";
    $("save-status").textContent = "";
    pairingLogin.hidden = true;
    $("crew").hidden = false;
    $("crew").querySelector("h1").focus();
  }
  if (!session.approved || !["approved", "state"].includes(data?.type) ||
      !routeExists(data.state?.origin, data.state?.destination)) return;
  if (remotePlaying && !data.playing) completedSafety = data.state.safety;
  remotePlaying = Boolean(data.playing);
  if (data.videoError) safetyError = true;
  if (data.requestId === session.pending?.requestId && session.pending) {
    clearTimeout(session.pending.timeout);
    $("command-status").textContent = data.error || "";
    if (session.pending.patch.flight && !data.error) $("save-status").textContent = "Flight updated.";
    session.pending = undefined;
  }
  receive(data.state);
}

pairingForm.onsubmit = async (event) => {
  event.preventDefault();
  if (remoteSession || !/^[0-9]{6}$/.test(pairingInput.value)) return;
  const code = pairingInput.value;
  const session = {verification: makeVerificationCode()};
  remoteSession = session;
  joinButton.disabled = pairingInput.disabled = true;
  $("cancel-connect").hidden = false;
  $("pair-login-status").textContent = "Connecting to PeerJS…";
  const fail = (message = "Could not connect to the passenger screen. Check the code and try again.") => {
    if (remoteSession === session) endRemoteSession(message);
  };
  session.timeout = setTimeout(() => fail("Connection timed out. Check the code and try again."), 18000);
  try {
    const targetPeerId = passengerPeerId(code);
    session.node = openPeerNode(null, {
      autoReconnect: true,
      onRelayData: (srcPeerId, data) => {
        if (remoteSession === session && srcPeerId === targetPeerId) {
          session.link?.deliverRelayData(data);
        }
      },
      onError: (err) => {
        if (remoteSession !== session) return;
        if (!session.approved) fail(formatPairError(err));
      }
    });
    await session.node.ready;
    if (remoteSession !== session) return;
    $("pair-login-status").textContent = "Connecting to passenger screen…";
    const conn = session.node.peer.connect(targetPeerId, {reliable: true, serialization: "json"});
    if (!conn) {
      fail();
      return;
    }
    session.link = watchPeerConnection(conn, {
      node: session.node,
      remotePeerId: targetPeerId,
      relayFallbackMs: 4500,
      openTimeoutMs: 15000,
      onOpen: () => {
        if (remoteSession !== session) return;
        $("admin-verification-code").textContent = session.verification;
        $("admin-verification-box").hidden = false;
        $("pair-login-status").textContent = "Waiting for the passenger screen to respond…";
        session.link.send({type: "hello", verification: session.verification});
      },
      onData: (data) => onRemoteData(session, data),
      onClose: () => {
        if (remoteSession !== session) return;
        fail(session.approved ? "The passenger screen disconnected." : "Could not connect to the passenger screen. Check the code and try again.");
      },
      onError: (err) => fail(formatPairError(err))
    });
  } catch (err) { fail(formatPairError(err)); }
};
$("cancel-connect").onclick = () => endRemoteSession("Pairing cancelled.", true);
$("end-remote-session").onclick = () => endRemoteSession("Disconnected from the passenger screen.", true);

fillFlightForm();
if (isRemoteAdmin) {
  pairingLogin.hidden = false;
  $("end-remote-session").hidden = false;
  $("display-open").hidden = true;
} else {
  $("crew").hidden = false;
  checkScreens();
  setInterval(checkScreens, 2000);
}
