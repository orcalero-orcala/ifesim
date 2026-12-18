"use strict";

const airports = {
  CGK: ["Jakarta", -6.126, 106.656, "Asia/Jakarta"],
  AMS: ["Amsterdam", 52.309, 4.764, "Europe/Amsterdam"],
  DPS: ["Denpasar", -8.748, 115.167, "Asia/Makassar"],
  SIN: ["Singapore", 1.364, 103.991, "Asia/Singapore"],
  HND: ["Tokyo", 35.549, 139.780, "Asia/Tokyo"],
  SYD: ["Sydney", -33.946, 151.177, "Australia/Sydney"],
  KUL: ["Kuala Lumpur", 2.746, 101.710, "Asia/Kuala_Lumpur"],
  BKK: ["Bangkok", 13.690, 100.750, "Asia/Bangkok"],
  JED: ["Jeddah", 21.670, 39.150, "Asia/Riyadh"],
  KNO: ["Medan", 3.642, 98.886, "Asia/Jakarta"],
  SUB: ["Surabaya", -7.380, 112.787, "Asia/Jakarta"],
  UPG: ["Makassar", -5.062, 119.554, "Asia/Makassar"],
  DJJ: ["Jayapura", -2.576, 140.516, "Asia/Jayapura"],
  LHR: ["London", 51.470, -0.454, "Europe/London"],
  LAX: ["Los Angeles", 33.942, -118.409, "America/Los_Angeles"]
};

const $ = (id) => document.getElementById(id);
const screen = $("screen");
const menu = $("menu");
const panel = $("panel");
const desc = $("desc");
const cover = $("cover");
const notice = $("notice");
const pa = $("pa");
const crew = $("crew");
const map = $("map");
const storageKey = "garuda-ife.flight.v6";
const defaults = {flight: "GA88", seat: "22K", origin: "CGK", destination: "AMS", duration: 865, elapsed: 85, altitude: 35000, speed: 890, gate: "", pa: "", locked: false, reset: "", destinationTime: "", temperature: -52};
const fields = ["flight", "seat", "origin", "destination", "duration", "elapsed", "altitude", "speed", "gate", "destinationTime", "temperature"];
const channel = typeof BroadcastChannel === "function" ? new BroadcastChannel("garuda-ife.v5") : null;
const displayMode = new URLSearchParams(location.search).has("passenger");
const originForMessages = location.origin === "null" ? "*" : location.origin;
const kinds = {"Movies": "movies", "Music": "music", "TV Shows": "tv", "Kids Video": "kidsVideo", "Kids Audio": "kidsAudio"};
const filmAdditions = {
  movies: [[7, "Mortal Kombat Legends: Scorpion's Revenge", "Animation · 2020"]],
  music: [[4, "20s Piano Pop Covers (Vol. 8)", "Flying Fingers"]],
  kidsVideo: [
    [1, "Tom and Jerry: Robin Hood and His Merry Mouse", "Animation · 2012"],
    [2, "Nancy Drew and the Hidden Staircase", "Family · 2019"],
    [3, "The Hobbit: An Unexpected Journey", "Adventure · 2012"],
    [4, "The Hobbit: The Desolation of Smaug", "Adventure · 2013"]
  ]
};
let state = {...defaults, ...readStorage(storageKey, {})};
if (!airports[state.origin] || !airports[state.destination]) state = {...defaults};
let lang = readStorage("garuda-ife.v5.language", "English");
let skin = readStorage("garuda-ife.v5.skin", 0);
let group = "Entertainment";
let current = "";
let query = "";
let sort = "";
let selected = 0;
let scrollTop = 0;
let selectedTitle = null;
let mapStats = false;
let passengerWindow;
let displayHeartbeat = 0;
let interruptedMedia;
let mediaUrl;
const ipa = () => lang === "Bahasa Indonesia";
const words = (english, indonesian) => ipa() ? indonesian : english;
const airportName = (code) => airports[code][0];
const airportLabel = (code) => airportName(code) + " (" + code + ")";
const flightLabel = () => state.flight + " | " + airportLabel(state.origin) + " - " + airportLabel(state.destination);
const remaining = () => Math.max(0, state.duration - state.elapsed);
const clock = (number) => Math.floor(number / 60) + ":" + String(number % 60).padStart(2, "0");
const plane = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="m21 3-3-1-6 7-8-2-2 2 7 4-4 5-3-1-1 2 5 3 4-5 4 6 2-1-1-9z"/></svg>';

function readStorage(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}

function writeStorage(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* State remains usable in memory. */ }
}

function welcome() {
  cover.hidden = false;
  cover.dataset.page = "welcome";
  cover.style.backgroundImage = "linear-gradient(transparent 45%,#001329aa),url(assets/bali.jpg)";
  cover.innerHTML = '<span class="brand">Garuda Indonesia</span><span>Kelingking Beach, Nusa Penida, Bali</span>'
    + '<div class="welcomeText"><strong>' + words("Welcome Onboard", "Selamat Datang") + ' ' + esc(state.seat) + '</strong>'
    + '<div id="welcome-flight"></div><button class="welcome-continue">' + words("Touch screen or press any key to continue", "Sentuh layar atau tekan tombol untuk melanjutkan") + '</button>'
    + '<br><small class="photo-credit">Chainwit. / Wikimedia Commons / CC BY 4.0</small></div>';
  $("welcome-flight").textContent = flightLabel();
  cover.onclick = personal;
}

function personal() {
  cover.dataset.page = "personal";
  cover.onclick = null;
  cover.style.backgroundImage = "linear-gradient(#00294c26,#00183452),url(assets/tulamben.jpg),url(assets/bali.jpg)";
  const previews = [0, 1, 2].map(i => '<button class="skin-preview preview-' + i + (skin === i ? ' chosen' : '') + '" data-skin="' + i + '" aria-label="Skin ' + (i + 1) + '" aria-pressed="' + (skin === i) + '">'
    + '<span class="preview-flight">GA88 | CGK - AMS</span><span class="preview-title">✦ Entertainment</span>'
    + '<span class="preview-menu">' + menus.Entertainment.map(([name, index]) => '<span><svg viewBox="0 0 64 64" aria-hidden="true">' + previewIcon(index, i) + '</svg>' + esc(name) + '</span>').join("") + '</span>'
    + '<span class="preview-dock">Information　　Service</span></button>').join("");
  cover.innerHTML = '<span class="brand">Garuda Indonesia</span><span>Tulamben, Bali</span>'
    + '<div class="personal"><h2>' + words("Personalize", "Personalisasi") + '</h2><p>' + words("Select language:", "Pilih bahasa:") + '</p>'
    + ["English", "Bahasa Indonesia"].map(name => '<button data-language="' + name + '" class="' + (lang === name ? "chosen" : "") + '" aria-pressed="' + (lang === name) + '">' + name + '</button>').join(" ")
    + '<p>' + words("Select skin:", "Pilih tema:") + '</p><div class="skins">' + previews + '</div>'
    + '<small class="photo-credit">Tilonaut / Wikimedia Commons / CC BY 3.0</small>'
    + '<button class="orange continue" id="continue">' + words("Continue", "Lanjut") + '</button></div>';
  cover.querySelectorAll("[data-language]").forEach(button => button.onclick = () => {
    lang = button.dataset.language;
    document.documentElement.lang = ipa() ? "id" : "en";
    writeStorage("garuda-ife.v5.language", lang);
    personal();
    cover.querySelector('[data-language="' + lang + '"]').focus();
  });
  cover.querySelectorAll("[data-skin]").forEach(button => button.onclick = () => {
    skin = Number(button.dataset.skin);
    writeStorage("garuda-ife.v5.skin", skin);
    personal();
    cover.querySelector('[data-skin="' + skin + '"]').focus();
  });
  $("continue").onclick = openEntertainment;
}

function previewIcon(index, preview) {
  return icons[index].replace(/\bid="([^"]+)"/g, 'id="preview-' + preview + '-$1"')
    .replace(/url\(#([^)]*)\)/g, 'url(#preview-' + preview + '-$1)');
}

function openEntertainment() {
  cover.hidden = true;
  home();
  menu.firstElementChild?.focus();
}

function update() {
  const flight = screen.querySelector(".flight");
  flight.innerHTML = '<span>' + esc(flightLabel()) + '</span>' + plane;
  flight.title = flightLabel();
  if ($("welcome-flight")) $("welcome-flight").textContent = flightLabel();
  if (!map.hidden) mapView(mapStats);
  updateInterrupt();
}

function activate(name) {
  if (state.pa || state.locked) return;
  if (kinds[name]) {
    current = name;
    query = sort = "";
    scrollTop = 0;
    showCatalog();
  } else if (name === "Kid’s World") home(name);
  else if (name === "Maps") mapView(false);
  else if (name === "Plug & Play") showLocalPlayer();
  else if (name === "Gate Connect") dialog(airportLabel(state.destination) + " · " + (state.gate || words("Gate pending", "Gate belum ditentukan")));
  else if (name === "Cabin Comfort") showComfort();
  else if (name === "Survey") showSurvey();
  else if (name === "Safety Features") dialog(words("Follow the instructions of your cabin crew during the flight.", "Ikuti petunjuk awak kabin selama penerbangan."));
  else if (name === "Islamic World") dialog(words("Local time at destination: ", "Waktu setempat di tujuan: ") + destinationTime());
  else dialog(words("This service is currently unavailable.", "Layanan ini sedang tidak tersedia."));
}

function dialog(text) {
  const message = $("message");
  message.replaceChildren(document.createTextNode(text));
  notice.hidden = false;
  notice.querySelector(".orange").focus();
}

function catalogEntries(kind) {
  const list = catalog[kind].map(([title, meta], index) => ({title, meta, ...media[kind][index]}));
  for (const [index, title, meta] of filmAdditions[kind] || []) {
    const extra = typeof extraMedia === "undefined" ? undefined : extraMedia[title];
    if (extra?.image) list.splice(index, 0, {title, meta, ...extra});
  }
  return list;
}

function showCatalog() {
  base();
  selectedTitle = null;
  screen.classList.add("movie-mode");
  if (current.startsWith("Kids")) screen.classList.add("kids");
  menu.style.display = "none";
  desc.hidden = true;
  panel.hidden = false;
  screen.querySelectorAll(".nav").forEach(button => button.hidden = true);
  $("heading").innerHTML = esc(current) + " <small>| List All</small>";
  const compact = current === "Music" || current === "Kids Audio";
  panel.innerHTML = '<div class="catalog' + (compact ? ' album-grid' : '') + '" aria-label="' + esc(current) + '"></div>'
    + '<div class="rail"><button id="scroll-up" aria-label="Scroll up">⌃</button>'
    + '<input type="range" class="track" id="scroll-track" min="0" max="1000" value="0" aria-label="Catalog scroll position">'
    + '<button id="scroll-down" aria-label="Scroll down">⌄</button></div>'
    + '<div class="side"><button id="catalog-search">Search ' + esc(current) + '</button>'
    + '<input id="q" type="search" aria-label="Search titles" placeholder="Search title" hidden>'
    + '<select id="sort" aria-label="Sort titles"><option value="">Sort ' + esc(current) + '</option><option value="az">A–Z</option><option value="za">Z–A</option></select></div>';
  const list = panel.querySelector(".catalog");
  const track = $("scroll-track");
  const maxScroll = () => Math.max(0, list.scrollHeight - list.clientHeight);
  const sync = () => {
    const max = maxScroll();
    track.value = max ? Math.round(list.scrollTop * 1000 / max) : 0;
    track.disabled = max === 0;
    $("scroll-up").disabled = list.scrollTop < 1;
    $("scroll-down").disabled = list.scrollTop >= max - 1;
  };
  function draw() {
    const filtered = catalogEntries(kinds[current]).filter(entry => (entry.title + " " + entry.meta).toLowerCase().includes(query.trim().toLowerCase()));
    if (sort) filtered.sort((a, b) => a.title.localeCompare(b.title) * (sort === "az" ? 1 : -1));
    list.replaceChildren(...filtered.map(entry => catalogCard(entry)));
    if (!filtered.length) list.innerHTML = '<p class="catalog-empty">No results found.</p>';
    list.scrollTop = scrollTop;
    sync();
  }
  $("q").value = query;
  $("q").hidden = !query;
  $("sort").value = sort;
  $("catalog-search").onclick = search;
  $("q").oninput = () => {
    query = $("q").value;
    scrollTop = 0;
    draw();
  };
  $("sort").onchange = () => {
    sort = $("sort").value;
    scrollTop = 0;
    draw();
  };
  list.onscroll = () => {
    if (!list.isConnected) return;
    scrollTop = list.scrollTop;
    sync();
  };
  track.oninput = () => { list.scrollTop = maxScroll() * track.value / 1000; };
  $("scroll-up").onclick = () => list.scrollBy({top: -list.clientHeight / 2, behavior: "smooth"});
  $("scroll-down").onclick = () => list.scrollBy({top: list.clientHeight / 2, behavior: "smooth"});
  draw();
  requestAnimationFrame(() => { if (list.isConnected) sync(); });
}

function catalogCard(entry) {
  const button = document.createElement("button");
  const title = current === "TV Shows" ? entry.title + " " + entry.meta : entry.title;
  button.className = "film";
  button.title = title;
  button.innerHTML = '<span class="art-slot"><span class="art-fallback">' + esc(title) + '</span></span><span class="film-title">' + esc(title) + '</span>';
  putArtwork(button.querySelector(".art-slot"), entry.image);
  button.onclick = () => showDetail(entry);
  return button;
}

function putArtwork(holder, url) {
  if (!url) return;
  const image = document.createElement("img");
  image.alt = "";
  image.decoding = "async";
  image.addEventListener("error", () => image.remove(), {once: true});
  image.src = url;
  holder.append(image);
}

function search() {
  if (!current) activate("Movies");
  if (!$("q")) showCatalog();
  $("q").hidden = false;
  $("q").focus();
}

function showDetail(entry) {
  selectedTitle = entry;
  $("heading").innerHTML = esc(entry.title) + " <small>| List All</small>";
  panel.innerHTML = '<div class="detail"><div class="detail-art"></div><article>'
    + '<p>' + esc(entry.meta) + '</p>' + (entry.subtitle ? '<p>' + esc(entry.subtitle) + '</p>' : "")
    + (entry.duration ? '<p>' + esc(entry.duration) + ' min</p>' : "")
    + (entry.synopsis ? '<p>' + esc(entry.synopsis) + '</p>' : "")
    + '<div id="detail-player"></div><div class="detail-actions"><button id="list-all">❮ List All</button></div></article></div>'
    + '<div class="side"><button id="detail-search">Search ' + esc(current) + '</button><button id="detail-sort">Sort ' + esc(current) + ' ▼</button></div>';
  putArtwork(panel.querySelector(".detail-art"), entry.image);
  $("list-all").onclick = showCatalog;
  $("detail-search").onclick = search;
  $("detail-sort").onclick = () => { showCatalog(); $("sort").focus(); };
  const player = $("detail-player");
  if (entry.tracks?.length || entry.preview) mountPlayer(player, entry.tracks, entry.preview, current.includes("Music") || current.includes("Audio"));
  else if (!trailers[entry.title]) player.textContent = words("Preview unavailable.", "Cuplikan belum tersedia.");
  const buttons = panel.querySelector(".detail-actions");
  if (trailers[entry.title]) externalButton(buttons, trailers[entry.title], "Official trailer");
  if (entry.link) externalButton(buttons, entry.link, entry.source || (current === "TV Shows" ? "TVmaze" : "Apple Music"));
}

function externalButton(parent, url, label) {
  const link = document.createElement("a");
  link.href = url;
  link.target = "_blank";
  link.rel = "noopener";
  link.textContent = label;
  parent.append(link);
}

function mountPlayer(parent, tracks, preview, audio) {
  const player = document.createElement(audio ? "audio" : "video");
  player.controls = true;
  player.preload = "none";
  player.playsInline = true;
  const status = document.createElement("p");
  status.setAttribute("role", "status");
  player.onerror = () => { status.textContent = words("Could not load the preview.", "Cuplikan gagal dimuat."); };
  if (tracks?.length) {
    const select = document.createElement("select");
    select.setAttribute("aria-label", "Track preview");
    for (const track of tracks) select.add(new Option(track.name, track.preview));
    select.onchange = () => { status.textContent = ""; player.src = select.value; };
    player.src = select.value;
    parent.append(select);
  } else player.src = preview;
  parent.append(player, status);
}

function showLocalPlayer() {
  base();
  menu.style.display = "none";
  desc.hidden = true;
  panel.hidden = false;
  $("heading").textContent = "Plug & Play";
  panel.innerHTML = '<label>Audio or video file <input type="file" id="local-media" accept="audio/*,video/*"></label><div id="local-player"></div>';
  $("local-media").onchange = (event) => {
    const player = $("local-player");
    player.replaceChildren();
    if (mediaUrl) URL.revokeObjectURL(mediaUrl);
    const file = event.target.files[0];
    mediaUrl = file ? URL.createObjectURL(file) : undefined;
    if (file) mountPlayer(player, null, mediaUrl, file.type.startsWith("audio/"));
  };
}

function showComfort() {
  dialog(words("Display brightness", "Kecerahan layar"));
  const range = document.createElement("input");
  range.type = "range";
  range.min = "50";
  range.max = "100";
  range.value = readStorage("garuda-ife.v5.brightness", 100);
  range.setAttribute("aria-label", "Display brightness");
  range.oninput = () => {
    screen.style.filter = "brightness(" + range.value + "%)";
    writeStorage("garuda-ife.v5.brightness", Number(range.value));
  };
  $("message").append(range);
}

function showSurvey() {
  dialog(words("Rate your onboard entertainment", "Beri nilai hiburan Anda"));
  const select = document.createElement("select");
  select.setAttribute("aria-label", "Cabin rating");
  select.add(new Option("–", ""));
  for (let i = 5; i >= 1; i--) select.add(new Option(String(i)));
  select.onchange = () => {
    if (!select.value) return;
    writeStorage("garuda-ife.v5.survey", Number(select.value));
    dialog(words("Rating saved on this device.", "Nilai tersimpan di perangkat ini."));
  };
  $("message").append(select);
}

function back() {
  if (!notice.hidden) notice.hidden = true;
  else if (!map.hidden) map.hidden = true;
  else if (!cover.hidden && cover.dataset.page === "personal") welcome();
  else if (current && selectedTitle) showCatalog();
  else home(group === "Kid’s World" && !current ? "Entertainment" : group);
}

function destinationTime() {
  return state.destinationTime || new Intl.DateTimeFormat(ipa() ? "id" : "en", {
    hour: "2-digit", minute: "2-digit", timeZone: airports[state.destination][3]
  }).format(new Date());
}

function routeGeometry() {
  const vector = (code) => {
    const [, latitude, longitude] = airports[code];
    const phi = latitude * Math.PI / 180;
    const lambda = longitude * Math.PI / 180;
    return [Math.cos(phi) * Math.cos(lambda), Math.cos(phi) * Math.sin(lambda), Math.sin(phi)];
  };
  const from = vector(state.origin);
  const to = vector(state.destination);
  const dot = from.reduce((sum, component, i) => sum + component * to[i], 0);
  const angle = Math.acos(Math.min(1, Math.max(-1, dot)));
  const pointAt = (progress) => {
    const location = angle < .00001 ? from : from.map((component, i) => (
      (component * Math.sin((1 - progress) * angle) + to[i] * Math.sin(progress * angle)) / Math.sin(angle)
    ));
    return [
      1000 * (.5 + Math.atan2(location[1], location[0]) / (2 * Math.PI)),
      500 * (.5 - Math.atan2(location[2], Math.hypot(location[0], location[1])) / Math.PI)
    ];
  };
  let lastX;
  const path = Array.from({length: 91}, (_, index) => {
    const [x, y] = pointAt(index / 90);
    const move = lastX === undefined || Math.abs(x - lastX) > 500;
    lastX = x;
    return (move ? "M" : "L") + x.toFixed(2) + " " + y.toFixed(2);
  }).join(" ");
  const progress = Math.min(state.elapsed / state.duration, 1);
  const traveled = Math.round(6371 * angle * progress);
  const [x, y] = pointAt(progress);
  const pins = [state.origin, state.destination].map((code, i) => {
    const [pinX, pinY] = pointAt(i);
    const right = pinX > 880;
    return '<circle cx="' + pinX + '" cy="' + pinY + '" r="5" fill="#f4cb55"/>'
      + '<text x="' + (pinX + (right ? -12 : 12)) + '" y="' + (pinY + (i ? -10 : 20)) + '" text-anchor="' + (right ? "end" : "start") + '">' + esc(airportName(code)) + ' (' + code + ')</text>';
  }).join("");
  const glyph = '<g transform="translate(' + (x - 12) + ' ' + (y - 12) + ')" fill="#fff" stroke="#09234d" stroke-width="1">' + plane.match(/<path[^>]*\/>/)[0] + '</g>';
  return {path, pins, glyph, traveled};
}

function mapView(stats) {
  if (state.pa || state.locked) return;
  mapStats = stats;
  map.hidden = false;
  const route = routeGeometry();
  const scene = stats
    ? '<div class="stats"><section><article>FLIGHT STATUS<hr>Distance Traveled　' + route.traveled.toLocaleString() + ' km<br>Time Since Departure　' + clock(state.elapsed) + '</article>'
      + '<article>FLIGHT INFORMATION<hr>Altitude　' + esc(state.altitude) + ' ft<br>Ground Speed　' + esc(state.speed) + ' km/h<br>Outside Air Temperature　' + esc(state.temperature) + ' °C</article></section>'
      + '<svg viewBox="0 0 900 240"><path d="M110 170Q450 -20 790 170" fill="none" stroke="#80d35c" stroke-width="5"/><text x="80" y="210" fill="white" font-size="24">' + esc(airportName(state.origin))
      + '</text><text x="810" y="210" text-anchor="end" fill="white" font-size="24">' + esc(airportName(state.destination)) + '</text></svg></div>'
    : '<div class="map-scene"><img src="assets/world.svg" alt=""><svg viewBox="0 0 1000 500" preserveAspectRatio="none" aria-label="' + esc(flightLabel()) + '" role="img">'
      + '<path d="' + route.path + '" fill="none" stroke="#91ea70" stroke-width="3"/>' + route.pins + route.glyph + '</svg></div>';
  map.innerHTML = '<div class="mapbar"><span>Flight Information · ' + esc(state.flight) + '</span><button id="close-map" aria-label="Close map">×</button></div>'
    + scene + '<div class="mapbar"><button id="map-home">⌂ HOME</button><button id="map-toggle">' + (stats ? "Map" : "Flight Status")
    + '</button><span>Time to ' + esc(airportName(state.destination)) + ': ' + clock(remaining()) + '</span><span>Local time: ' + esc(destinationTime()) + '</span></div>';
  $("close-map").onclick = () => { map.hidden = true; };
  $("map-home").onclick = home.bind(null, "Entertainment");
  $("map-toggle").onclick = () => mapView(!stats);
}

function refreshCrew() {
  $("announcement-status").textContent = state.pa ? "Announcement active" : "No active announcement";
  $("announce-end").disabled = !state.pa;
  $("lock-toggle").textContent = state.locked ? "Enable IFE" : "Disable IFE";
  $("display-status").textContent = Date.now() - displayHeartbeat < 8000
    ? "Passenger window connected"
    : "Local control is active. Open a passenger window for a second display.";
}

function updateInterrupt() {
  const blocked = Boolean(state.pa || state.locked);
  const wasBlocked = !pa.hidden;
  pa.hidden = !blocked;
  for (const item of screen.children) {
    if (item !== pa) item.inert = blocked;
  }
  if (blocked) {
    if (!wasBlocked) notice.hidden = true;
    $("pa-title").textContent = state.pa ? "Passenger Announcement in Progress" : "Entertainment temporarily unavailable";
    $("pa-message").textContent = state.pa || "Please wait until the crew enables your screen.";
    const player = panel.querySelector("video, audio");
    if (player && !player.paused) {
      interruptedMedia = player;
      player.pause();
    }
  } else if (wasBlocked && interruptedMedia) {
    if (interruptedMedia.isConnected) interruptedMedia.play().catch(() => {});
    interruptedMedia = undefined;
  }
}

function receive(next) {
  if (!next || !airports[next.origin] || !airports[next.destination]) return;
  if (state.reset === next.reset && fields.every(field => state[field] === next[field]) && state.pa === next.pa && state.locked === next.locked) return;
  const reset = state.reset !== next.reset;
  state = {...defaults, ...next};
  if (reset) {
    map.hidden = notice.hidden = true;
    if (state.reset.startsWith("home")) openEntertainment();
    else { home(); welcome(); }
  }
  update();
  refreshCrew();
}

function transport(data) {
  channel?.postMessage(data);
  const peer = displayMode ? window.opener : passengerWindow;
  if (peer && !peer.closed) peer.postMessage({...data, ife: storageKey}, originForMessages);
}

function publish(patch) {
  const next = {...state, ...patch};
  writeStorage(storageKey, next);
  receive(next);
  transport({type: "state", state: next});
}

function listen(data) {
  if (data?.type === "state") receive(data.state);
  if (data?.type === "hello" && !displayMode) transport({type: "state", state});
  if (data?.type === "heartbeat" && !displayMode) {
    displayHeartbeat = Date.now();
    refreshCrew();
  }
}

function launch() {
  if (crew.open) return;
  for (const field of fields) $("flight-form").elements[field].value = state[field];
  $("flight-form").elements.elapsed.max = state.duration;
  $("announcement-text").value = state.pa;
  $("save-status").textContent = "";
  refreshCrew();
  crew.showModal();
}

const form = $("flight-form");
for (const field of ["origin", "destination"]) {
  for (const code of Object.keys(airports)) form.elements[field].add(new Option(airportLabel(code), code));
  form.elements[field].onchange = () => form.elements.destination.setCustomValidity("");
}
form.elements.duration.oninput = () => { form.elements.elapsed.max = form.elements.duration.value || 1800; };
form.onsubmit = (event) => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(form));
  if (data.origin === data.destination) {
    form.elements.destination.setCustomValidity("Choose an airport different from the departure airport.");
    form.elements.destination.reportValidity();
    return;
  }
  for (const field of ["flight", "seat", "gate", "destinationTime"]) data[field] = data[field].trim().toUpperCase();
  if (!data.flight || !data.seat) {
    $("save-status").textContent = "Enter a flight number and seat.";
    return;
  }
  for (const field of ["duration", "elapsed", "altitude", "speed", "temperature"]) data[field] = Number(data[field]);
  publish(data);
  $("save-status").textContent = "Flight updated.";
};
$("admin-close").onclick = () => crew.close();
$("announcement-preset").onchange = (event) => {
  if (event.target.value) $("announcement-text").value = event.target.value;
};
$("announce-start").onclick = () => {
  const message = $("announcement-text").value.trim();
  if (!message) {
    $("announcement-status").textContent = "Choose a preset or enter a message.";
    $("announcement-text").focus();
    return;
  }
  publish({pa: message});
  window.speechSynthesis?.cancel();
  if ($("announce-voice").checked && "SpeechSynthesisUtterance" in window) {
    const utterance = new SpeechSynthesisUtterance(message);
    utterance.lang = ipa() ? "id-ID" : "en-US";
    window.speechSynthesis?.speak(utterance);
  }
};
$("announce-end").onclick = () => {
  window.speechSynthesis?.cancel();
  publish({pa: ""});
};
$("lock-toggle").onclick = () => publish({locked: !state.locked});
function resetDisplay(page) {
  window.speechSynthesis?.cancel();
  publish({reset: page + Date.now(), pa: "", locked: false});
  crew.close();
}
$("reset").onclick = () => resetDisplay("welcome");
$("open-entertainment").onclick = () => resetDisplay("home");
$("display-open").onclick = () => {
  const url = new URL(location.href);
  url.searchParams.set("passenger", "1");
  passengerWindow = window.open(url, "garuda-ife-passenger", "popup,width=1280,height=800");
  $("display-status").textContent = passengerWindow
    ? "Waiting for the passenger window…"
    : "Popup blocked. F2 and Admin can still control this screen.";
};

document.addEventListener("keydown", event => {
  if (event.key === "F2") {
    event.preventDefault();
    if (crew.open) crew.close();
    else launch();
    return;
  }
  if (crew.open || !pa.hidden) return;
  if (!cover.hidden && cover.dataset.page === "welcome" && !["Tab", "Shift", "Control", "Alt", "Meta", "Escape"].includes(event.key)) {
    if (event.target.closest(".adminlaunch")) return;
    event.preventDefault();
    personal();
    return;
  }
  if (event.key === "Escape") back();
  if (cover.hidden && map.hidden && notice.hidden && menu.style.display !== "none" && ["ArrowLeft", "ArrowRight"].includes(event.key)) {
    event.preventDefault();
    const items = [...menu.children];
    selected = (selected + (event.key === "ArrowRight" ? 1 : items.length - 1)) % items.length;
    items[selected]?.focus();
  }
});
if (channel) channel.onmessage = (event) => listen(event.data);
window.addEventListener("message", (event) => {
  const peer = displayMode ? window.opener : passengerWindow;
  if (peer && peer === event.source && event.origin === location.origin && event.data?.ife === storageKey) listen(event.data);
});
window.addEventListener("storage", (event) => {
  if (event.key === storageKey && event.newValue) receive(readStorage(storageKey, defaults));
});
if (displayMode) {
  $("display-open").hidden = true;
  transport({type: "hello"});
  transport({type: "heartbeat"});
  setInterval(() => transport({type: "heartbeat"}), 2000);
}
screen.style.filter = "brightness(" + readStorage("garuda-ife.v5.brightness", 100) + "%)";
document.documentElement.lang = ipa() ? "id" : "en";
home();
welcome();
update();
