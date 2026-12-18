"use strict";

const form = $("flight-form");
const pairing = new URLSearchParams(location.search).get("screen");
const mainScreen = window.opener;
let state = {...defaults, ...readStorage(storageKey, {})};
let additionalScreen;
let lastMainReply = 0;
let lastAdditionalReply = 0;
let initializedFromScreen = false;
let edited = false;

for (const name of ["origin", "destination"]) {
  for (const code of Object.keys(airports)) form.elements[name].add(new Option(airportLabel(code), code));
  form.elements[name].onchange = () => form.elements.destination.setCustomValidity("");
}

function fillFlightForm() {
  for (const name of fields) form.elements[name].value = state[name];
  form.elements.elapsed.max = state.duration;
}

function updateStatus() {
  const active = Boolean(state.pa);
  const status = active ? "Announcement in progress" : "No active announcement";
  if ($("announcement-status").textContent !== status) $("announcement-status").textContent = status;
  $("announce-start").disabled = active;
  $("announce-end").disabled = !active;
  $("announce-voice").disabled = active;
  $("announcement-preset").disabled = active;
  $("announcement-text").disabled = active;
  $("lock-toggle").textContent = state.locked ? "Enable IFE" : "Disable IFE";
  const mainConnected = mainScreen && !mainScreen.closed && Date.now() - lastMainReply < 10000;
  const extraConnected = additionalScreen && !additionalScreen.closed && Date.now() - lastAdditionalReply < 10000;
  const screens = Number(Boolean(mainConnected)) + Number(Boolean(extraConnected));
  const connection = screens ? screens + (screens === 1 ? " passenger screen connected" : " passenger screens connected") : "No passenger screen connected";
  if ($("connection-status").textContent !== connection) $("connection-status").textContent = connection;
}

function receive(next) {
  if (!next || !airports[next.origin] || !airports[next.destination]) return;
  state = {...defaults, ...next};
  if (!edited) fillFlightForm();
  updateStatus();
}

function publish(patch) {
  initializedFromScreen = true;
  state = {...state, ...patch};
  writeStorage(storageKey, state);
  const packet = {type: "state", state};
  channel?.postMessage(packet);
  sendFlightMessage(mainScreen, packet);
  sendFlightMessage(additionalScreen, packet);
  updateStatus();
}

form.addEventListener("input", () => {
  edited = true;
  $("save-status").textContent = "";
});
form.elements.duration.oninput = () => { form.elements.elapsed.max = form.elements.duration.value || 1800; };
form.onsubmit = (event) => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(form));
  if (data.origin === data.destination) {
    form.elements.destination.setCustomValidity("Choose an airport different from the departure airport.");
    form.elements.destination.reportValidity();
    return;
  }
  for (const name of ["flight", "seat", "gate", "destinationTime"]) data[name] = data[name].trim().toUpperCase();
  if (!data.flight || !data.seat) {
    $("save-status").textContent = "Enter a flight number and seat.";
    return;
  }
  for (const name of ["duration", "elapsed", "altitude", "speed", "temperature"]) data[name] = Number(data[name]);
  edited = false;
  publish(data);
  fillFlightForm();
  $("save-status").textContent = "Flight updated.";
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
  publish({pa: true});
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
$("lock-toggle").onclick = () => publish({locked: !state.locked});
function resetDisplay(page) {
  window.speechSynthesis?.cancel();
  publish({reset: page + Date.now(), pa: false, locked: false});
  $("display-status").textContent = page === "home" ? "Entertainment opened." : "Returned to the welcome screen.";
}
$("reset").onclick = () => resetDisplay("welcome");
$("open-entertainment").onclick = () => resetDisplay("home");
$("display-open").onclick = () => {
  $("display-error").textContent = "";
  if (additionalScreen && !additionalScreen.closed) {
    additionalScreen.focus();
    return;
  }
  const url = new URL("index.html?passenger=1", location.href);
  additionalScreen = window.open(url, "garuda-ife-passenger", "popup,width=1280,height=800");
  $("display-error").textContent = additionalScreen ? "" : "Allow pop-ups to open a second passenger screen.";
};

window.addEventListener("message", (event) => {
  if (!isFlightMessage(event)) return;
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
if (channel) channel.onmessage = ({data}) => {
  if (data?.type === "state") receive(data.state);
};
window.addEventListener("storage", (event) => {
  if (event.key === storageKey && event.newValue) receive(readStorage(storageKey, defaults));
});
function checkScreens() {
  sendFlightMessage(mainScreen, {type: "identify", pairing});
  sendFlightMessage(additionalScreen, {type: "identify"});
  const button = $("display-open");
  const label = additionalScreen && !additionalScreen.closed ? "Focus passenger window" : "Open passenger window";
  if (button.textContent !== label) button.textContent = label;
  updateStatus();
}

fillFlightForm();
checkScreens();
setInterval(checkScreens, 2000);
