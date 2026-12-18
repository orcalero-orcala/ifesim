"use strict";

const $ = (id) => document.getElementById(id);
const screen = $("screen");
const crew = $("crew");
const notice = $("notice");
const passenger = $("passenger");
const storageKey = "garuda-ife.flight.v6";
const photoSource = "https://commons.wikimedia.org/wiki/File:Kelingking_Beach_(T-Rex_Bay)_of_Nusa_Penida,_Bali_(2025)_-_img_08.jpg";
const photoRemote = "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/11/Kelingking_Beach_%28T-Rex_Bay%29_of_Nusa_Penida%2C_Bali_%282025%29_-_img_08.jpg/1280px-Kelingking_Beach_%28T-Rex_Bay%29_of_Nusa_Penida%2C_Bali_%282025%29_-_img_08.jpg";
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
const labels = {
  welcome: ["Welcome", "Selamat datang"], home: ["Home", "Beranda"],
  movies: ["Movies", "Film"], tv: ["TV Shows", "Acara TV"], music: ["Music", "Musik"],
  kids: ["Kids’ World", "Dunia Anak"], kidsVideo: ["Kids Video", "Video Anak"], kidsAudio: ["Kids Audio", "Musik Anak"],
  map: ["Flight map", "Peta penerbangan"], services: ["Services", "Layanan"],
  plug: ["Plug & Play", "Plug & Play"],
  settings: ["Personalize", "Personalisasi"], back: ["Back", "Kembali"], full: ["Full screen", "Layar penuh"],
  seat: ["Seat", "Kursi"], onboard: ["Welcome aboard", "Selamat datang"],
  start: ["Start entertainment", "Buka hiburan"], search: ["Search titles", "Cari judul"],
  curated: ["Featured order", "Urutan pilihan"], clear: ["Clear", "Hapus"],
  empty: ["No titles match your search.", "Judul yang dicari tidak ditemukan."],
  catalog: ["ONBOARD LIBRARY", "KATALOG PESAWAT"], close: ["Close", "Tutup"]
};
const defaults = {flight: "GA88", seat: "22K", origin: "CGK", destination: "AMS", duration: 865, elapsed: 85, altitude: 35000, speed: 880, gate: "", pa: "", locked: false, reset: ""};
const flightKeys = ["flight", "seat", "origin", "destination", "duration", "elapsed", "altitude", "speed", "gate"];
const icons = {
  home: '<path d="M3 11 12 3l9 8v9H7v-9m3 9v-5h4v5"/>',
  movies: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 5v14m10-14v14M3 10h4m-4 4h4m10-4h4m-4 4h4m-11-5 4 3-4 3z"/>',
  tv: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="m8 2 4 4 4-4M8 21h8m1-11h1m-1 4h1"/>',
  music: '<path d="M9 17V5l11-2v12M9 9l11-2"/><ellipse cx="6" cy="17" rx="3" ry="2.5"/><ellipse cx="17" cy="15" rx="3" ry="2.5"/>',
  kids: '<path d="m12 2 2.8 6 6.7.9-4.8 4.7 1.1 6.7-5.8-3.2-5.8 3.2 1.1-6.7-4.8-4.7 6.7-.9z"/>',
  map: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18m-9-9c4 4 4 14 0 18-4-4-4-14 0-18Z"/>',
  services: '<path d="M4 17h16M5 15a7 7 0 0 1 14 0M12 6V4M3 20h18"/>',
  settings: '<path d="M4 6h16M4 12h16M4 18h16"/><path stroke-width="4" d="M8 6h.01m8 6h.01m-5 6h.01"/>',
  plug: '<path d="M12 21v-4m0 0c-3 0-5-2-5-5V8h10v4c0 3-2 5-5 5M9 8V3m6 5V3M5 8h14"/>',
  plane: '<path d="m12 2 1.5 7.5 7 4v2l-7-2-.5 5 3 2v1.5l-4-1-4 1v-1.5l3-2-.5-5-7 2v-2l7-4z"/>',
  up: '<path d="m5 15 7-7 7 7"/>', down: '<path d="m5 9 7 7 7-7"/>'
};
const vault = {
  read(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
  },
  write(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* In-memory state still works. */ }
  }
};
const translate = (en, id) => language === "id" ? id : en;
const label = (key) => translate(...labels[key]);
const airportName = (code) => airports[code][0];
const formatTime = (minutes) => `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}`;
const escapeHTML = (value) => String(value).replace(/[&<>"']/g, (char) => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"})[char]);
const icon = (name) => `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;
const isAlbum = (kind) => kind === "music" || kind === "kidsAudio";
const artIcon = (kind) => isAlbum(kind) ? "music" : kind === "tv" ? "tv" : "movies";

let language = vault.read("garuda-ife.language", "en") === "id" ? "id" : "en";
let skin = vault.read("garuda-ife.skin", "ocean");
let state = {...defaults, ...vault.read(storageKey, {})};
if (!airports[state.origin] || !airports[state.destination]) state = {...defaults};
let route = {page: "welcome"};
const historyStack = [];
let catalogObserver;
let interruptedMedia;
let pausedByAnnouncement = false;
let passengerWindow;
let localMediaUrl;
let pingAt = 0;
const displayView = new URLSearchParams(location.search).has("passenger");
const channel = typeof BroadcastChannel === "function" ? new BroadcastChannel(storageKey) : null;
const allowedOrigin = location.origin === "null" ? "*" : location.origin;

function currentRoute() {
  return `${airportName(state.origin)} (${state.origin}) → ${airportName(state.destination)} (${state.destination})`;
}

function go(page, details = {}) {
  if (state.pa || state.locked) return;
  const samePage = route.page === page && page !== "detail";
  if (samePage && !Object.keys(details).length) return;
  historyStack.push(route);
  route = {page, ...details};
  render(true);
}

function back() {
  if (state.pa || state.locked) return;
  route = historyStack.pop() || {page: "welcome"};
  render(true);
}

function updateChrome() {
  document.documentElement.lang = language;
  document.body.dataset.skin = skin;
  document.body.dataset.page = route.page;
  $("flight-chip").innerHTML = `${icon("plane")} <strong>${escapeHTML(state.flight)}</strong> <span class="city">${escapeHTML(airportName(state.origin))} → ${escapeHTML(airportName(state.destination))}</span><span>${state.origin}–${state.destination}</span>`;
  $("back").textContent = label("back");
  $("back").disabled = !historyStack.length && route.page === "welcome";
  $("fullscreen").textContent = label("full");
  $("nav").innerHTML = ["home", "movies", "tv", "music", "map"].map((name) => {
    const active = (route.kind || route.page) === name;
    return `<button data-go="${name}" ${active ? 'aria-current="page"' : ""}>${icon(name)}${label(name)}</button>`;
  }).join("");
}

function heading(title, kicker = "", caption = "") {
  return `<div><span class="eyebrow">${kicker}</span><h1>${escapeHTML(title)}</h1>${caption ? `<p>${escapeHTML(caption)}</p>` : ""}</div>`;
}

function tile(page, caption, glyph = page, title = label(page)) {
  return `<button class="tile" data-go="${page}">${icon(glyph)}<strong>${escapeHTML(title)}</strong><small>${escapeHTML(caption)}</small></button>`;
}

function render(focus = false) {
  catalogObserver?.disconnect();
  if (localMediaUrl) {
    URL.revokeObjectURL(localMediaUrl);
    localMediaUrl = undefined;
  }
  interruptedMedia = null;
  pausedByAnnouncement = false;
  updateChrome();
  if (route.page === "welcome") renderWelcome();
  else if (route.page === "home") renderHome();
  else if (catalog[route.page]) renderCatalog();
  else if (route.page === "detail") renderDetail();
  else if (route.page === "map") renderMap();
  else if (route.page === "settings") renderSettings();
  else if (route.page === "kids") renderKids();
  else if (route.page === "plug") renderPlug();
  else renderServices();
  if (focus) screen.focus({preventScroll: true});
  refreshInterrupt();
}

function mountPhoto() {
  const photo = $("bali-photo");
  if (!photo) return;
  photo.addEventListener("error", () => {
    if (photo.src === photoRemote) photo.hidden = true;
    else photo.src = photoRemote;
  });
  photo.src = "assets/bali.jpg";
}

function renderWelcome() {
  screen.innerHTML = `<section class="hero">
    <img id="bali-photo" alt="">
    <div><span class="eyebrow">KELINGKING BEACH · NUSA PENIDA, BALI</span>
    <h1>${label("onboard")}</h1><p class="route" id="welcome-route"></p>
    <div class="actions"><button class="primary" data-go="home">${label("start")}</button><button data-go="settings">${label("settings")}</button></div></div>
    <a class="photo-credit" href="${photoSource}" target="_blank" rel="noopener">Chainwit. / Wikimedia Commons · CC BY 4.0</a>
  </section>`;
  updateFlightView();
  mountPhoto();
}

function renderHome() {
  screen.innerHTML = `<section class="page"><div class="page-head">${heading(translate("Entertainment", "Hiburan"), label("catalog"))}</div>
    <article class="feature"><span class="eyebrow">${translate("YOUR FLIGHT", "PENERBANGAN ANDA")}</span><h2 id="home-destination"></h2><p id="home-flight"></p><button data-go="map">${icon("plane")} ${label("map")}</button></article>
    <div class="tile-grid">
      ${tile("movies", translate("Feature films and classics", "Film pilihan dan klasik"))}
      ${tile("tv", translate("Browse by episode", "Jelajahi per episode"))}
      ${tile("music", translate("Albums and track previews", "Album dan cuplikan lagu"))}
      ${tile("kids", translate("Family video and audio", "Video dan musik keluarga"))}
      ${tile("services", translate("Cabin and arrival information", "Informasi kabin dan kedatangan"))}
      ${tile("settings", translate("Choose a language and theme", "Pilih bahasa dan tema"))}
    </div></section>`;
  updateFlightView();
}

function renderKids() {
  screen.innerHTML = `<section class="page"><div class="page-head">${heading(label("kids"))}</div><div class="tile-grid">
    ${tile("kidsVideo", translate("Family films and animation", "Film keluarga dan animasi"), "movies")}
    ${tile("kidsAudio", translate("Soundtracks and songs", "Lagu dan musik film"), "music")}
  </div></section>`;
}

function art(kind, entry, shape = "") {
  const hue = 160 + [...entry[0]].reduce((sum, char) => sum + char.charCodeAt(0), 0) % 145;
  return `<span class="art ${shape}" style="--hue:${hue}">${icon(artIcon(kind))}<img alt="" hidden></span>`;
}

function setArtwork(container, url) {
  const image = container.querySelector("img");
  if (!url || !image) return;
  image.addEventListener("load", () => { image.hidden = false; }, {once: true});
  image.addEventListener("error", () => { image.hidden = true; }, {once: true});
  image.src = url;
}

function renderCatalog() {
  const kind = route.page;
  const view = route;
  screen.innerHTML = `<section class="page"><div class="page-head">
    ${heading(label(kind), label("catalog"))}
    <div class="filters"><input id="query" type="search" placeholder="${label("search")}" aria-label="${label("search")}">
    <select id="sort" aria-label="${translate("Sort titles", "Urutkan judul")}"><option value="">${label("curated")}</option><option value="az">A–Z</option><option value="za">Z–A</option></select></div></div>
    <div class="catalog-frame"><div id="cards" class="catalog ${isAlbum(kind) ? "albums" : ""}" aria-label="${label(kind)}"></div>
    <div class="rail"><button id="scroll-up" aria-label="${translate("Scroll up", "Gulir ke atas")}">${icon("up")}</button>
    <input id="scroll-range" type="range" min="0" max="1000" value="0" aria-label="${translate("Catalog scroll position", "Posisi gulir katalog")}">
    <button id="scroll-down" aria-label="${translate("Scroll down", "Gulir ke bawah")}">${icon("down")}</button></div></div>
    <p id="catalog-count" class="eyebrow" aria-live="polite"></p></section>`;
  const cards = $("cards");
  const rail = $("scroll-range");
  const maxScroll = () => Math.max(0, cards.scrollHeight - cards.clientHeight);
  function syncRail() {
    if (!cards.isConnected) return;
    const max = maxScroll();
    rail.value = max ? Math.round(1000 * cards.scrollTop / max) : 0;
    rail.disabled = !max;
    $("scroll-up").disabled = cards.scrollTop < 1;
    $("scroll-down").disabled = cards.scrollTop >= max - 1;
  }
  function draw(preservePosition) {
    catalogObserver?.disconnect();
    catalogObserver = new IntersectionObserver((entries, observer) => {
      for (const item of entries) {
        if (!item.isIntersecting) continue;
        const button = item.target;
        observer.unobserve(button);
        mediaFor(kind, Number(button.dataset.item)).then((data) => {
          if (button.isConnected) setArtwork(button, data?.image);
        });
      }
    }, {root: cards, rootMargin: "180px"});
    const query = $("query").value.trim().toLocaleLowerCase(language);
    const sort = $("sort").value;
    const entries = catalog[kind].map((entry, index) => ({entry, index}))
      .filter(({entry}) => entry.slice(0, 2).join(" ").toLocaleLowerCase(language).includes(query));
    if (sort) entries.sort((a, b) => a.entry[0].localeCompare(b.entry[0]) * (sort === "az" ? 1 : -1));
    cards.innerHTML = entries.length ? entries.map(({entry, index}) => `<button class="card" data-item="${index}">
      ${art(kind, entry)}<span class="card-copy"><strong title="${escapeHTML(entry[0])}">${escapeHTML(entry[0])}</strong><small>${escapeHTML(entry[1])}</small></span>
      </button>`).join("") : `<p class="empty">${label("empty")}</p>`;
    for (const button of cards.querySelectorAll(".card")) catalogObserver.observe(button);
    view.query = $("query").value;
    view.sort = sort;
    cards.scrollTop = preservePosition ? view.scroll || 0 : 0;
    view.scroll = cards.scrollTop;
    $("catalog-count").textContent = `${entries.length} ${translate("titles", "judul")}`;
    syncRail();
  }
  $("query").value = route.query || "";
  $("sort").value = route.sort || "";
  $("query").oninput = $("sort").onchange = () => draw(false);
  rail.oninput = () => { cards.scrollTop = maxScroll() * rail.value / 1000; };
  cards.addEventListener("scroll", () => { view.scroll = cards.scrollTop; syncRail(); }, {passive: true});
  $("scroll-up").onclick = () => cards.scrollBy({top: -cards.clientHeight * .67, behavior: "smooth"});
  $("scroll-down").onclick = () => cards.scrollBy({top: cards.clientHeight * .67, behavior: "smooth"});
  cards.onclick = (event) => {
    const item = event.target.closest("[data-item]");
    if (item) go("detail", {kind, index: Number(item.dataset.item)});
  };
  draw(true);
  requestAnimationFrame(syncRail);
}

async function mediaFor(kind, index) {
  return typeof media !== "undefined" ? media[kind]?.[index] : undefined;
}

function renderDetail() {
  const view = route;
  const {kind, index} = view;
  const entry = catalog[kind][index];
  screen.innerHTML = `<section class="page"><div class="page-head">${heading(entry[0], label(kind))}</div>
    <div class="detail">${art(kind, entry, isAlbum(kind) ? "square" : kind === "tv" ? "still" : "")}
    <article class="detail-copy"><span class="eyebrow">${escapeHTML(entry[1])}</span><div id="detail-meta" class="detail-copy"></div>
      <div class="actions"><button id="detail-back">${translate("Back to list", "Kembali ke daftar")}</button></div>
    </article></div></section>`;
  $("detail-back").onclick = back;
  mediaFor(kind, index).then((data) => {
    if (route !== view) return;
    setArtwork(screen, data?.image);
    const meta = $("detail-meta");
    const description = [data?.subtitle, data?.duration && `${data.duration} min`].filter(Boolean).join(" · ");
    if (description) {
      const p = document.createElement("p");
      p.textContent = description;
      meta.append(p);
    }
    if (data?.synopsis) {
      const p = document.createElement("p");
      p.textContent = data.synopsis;
      meta.append(p);
    }
    if (data?.preview || data?.tracks?.length) mountPreview(meta, data, isAlbum(kind));
    else if (!trailers[entry[0]]) {
      const p = document.createElement("p");
      p.textContent = translate("A playable preview is unavailable for this title.", "Cuplikan untuk judul ini belum tersedia.");
      meta.append(p);
    }
    if (trailers[entry[0]]) {
      const trailer = document.createElement("a");
      trailer.className = "trailer";
      trailer.href = trailers[entry[0]];
      trailer.target = "_blank";
      trailer.rel = "noopener";
      trailer.textContent = translate("Official trailer", "Trailer resmi");
      meta.append(trailer);
    }
    if (data?.link) {
      const link = document.createElement("a");
      link.href = data.link;
      link.target = "_blank";
      link.rel = "noopener";
      link.textContent = data.source || (kind === "tv" ? "TVmaze" : "Apple");
      meta.append(link);
    }
  });
}

function mountPreview(container, data, audio) {
  const player = document.createElement(audio ? "audio" : "video");
  const status = document.createElement("p");
  player.controls = true;
  player.preload = "none";
  player.setAttribute("playsinline", "");
  player.setAttribute("aria-label", translate("Media preview", "Cuplikan media"));
  status.setAttribute("role", "status");
  player.addEventListener("error", () => {
    status.textContent = translate("The preview could not load. Check your connection.", "Cuplikan gagal dimuat. Periksa koneksi Anda.");
  });
  if (audio && data.tracks?.length) {
    const select = document.createElement("select");
    select.setAttribute("aria-label", translate("Track preview", "Cuplikan lagu"));
    for (const track of data.tracks) select.add(new Option(track.name, track.preview));
    select.onchange = () => {
      status.textContent = "";
      player.src = select.value;
    };
    player.src = select.value;
    container.append(select);
  } else {
    player.src = data.preview;
    if (!audio && data.image) player.poster = data.image;
  }
  container.append(player, status);
}

function sphericalPoint(airport) {
  const [, lat, lon] = airport;
  const phi = lat * Math.PI / 180;
  const lambda = lon * Math.PI / 180;
  return [Math.cos(phi) * Math.cos(lambda), Math.cos(phi) * Math.sin(lambda), Math.sin(phi)];
}

function drawRoute() {
  const start = sphericalPoint(airports[state.origin]);
  const end = sphericalPoint(airports[state.destination]);
  const angle = Math.acos(Math.max(-1, Math.min(1, start.reduce((sum, value, i) => sum + value * end[i], 0))));
  const projected = (progress) => {
    const point = angle < 0.00001 ? start : start.map((value, i) => (
      value * Math.sin((1 - progress) * angle) + end[i] * Math.sin(progress * angle)
    ) / Math.sin(angle));
    const longitude = Math.atan2(point[1], point[0]) * 180 / Math.PI;
    const latitude = Math.atan2(point[2], Math.hypot(point[0], point[1])) * 180 / Math.PI;
    return [1000 * (longitude + 180) / 360, 500 * (90 - latitude) / 180];
  };
  let lastX;
  const path = Array.from({length: 91}, (_, index) => {
    const [x, y] = projected(index / 90);
    const move = lastX === undefined || Math.abs(x - lastX) > 500;
    lastX = x;
    return `${move ? "M" : "L"}${x.toFixed(2)} ${y.toFixed(2)}`;
  }).join(" ");
  const progress = Math.min(1, state.elapsed / state.duration);
  const [x, y] = projected(progress);
  const next = projected(Math.min(.9999, progress + .005));
  const previous = projected(Math.max(0, progress - .005));
  const deltaX = ((next[0] - previous[0] + 1500) % 1000) - 500;
  const bearing = 90 + Math.atan2(next[1] - previous[1], deltaX) * 180 / Math.PI;
  const pins = [state.origin, state.destination].map((code, index) => {
    const [pinX, pinY] = projected(index);
    const anchor = pinX > 935 ? "end" : "start";
    return `<circle cx="${pinX}" cy="${pinY}" r="5" fill="#ffd390"/><text x="${pinX + (anchor === "end" ? -10 : 10)}" y="${pinY + (index ? -11 : 20)}" text-anchor="${anchor}" font-size="17">${code}</text>`;
  }).join("");
  $("map-route").innerHTML = `<path d="${path}" fill="none" stroke="#85f4d5" stroke-width="3"/>${pins}
    <g transform="translate(${x} ${y}) rotate(${bearing}) translate(-12 -12)" fill="#eefcff" stroke="#052939" stroke-width="1.6">${icons.plane}</g>`;
  $("map-caption").textContent = currentRoute();
  const localTime = new Intl.DateTimeFormat(language, {
    hour: "2-digit", minute: "2-digit", timeZone: airports[state.destination][3]
  }).format(new Date());
  $("map-stats").innerHTML = [
    [translate("Distance traveled", "Jarak ditempuh"), `${Math.round(6371 * angle * progress).toLocaleString(language)} km`],
    [translate("Time to destination", "Waktu ke tujuan"), formatTime(Math.max(0, state.duration - state.elapsed))],
    [translate("Destination time", "Waktu di tujuan"), localTime],
    [translate("Altitude", "Ketinggian"), `${Number(state.altitude).toLocaleString(language)} ft`],
    [translate("Ground speed", "Kecepatan darat"), `${Number(state.speed).toLocaleString(language)} km/h`]
  ].map(([title, value]) => `<div class="panel"><small>${title}</small><strong>${value}</strong></div>`).join("");
}

function renderMap() {
  screen.innerHTML = `<section class="page"><div class="page-head">${heading(label("map"), translate("FLIGHT INFORMATION", "INFORMASI PENERBANGAN"))}
    <span id="map-caption"></span></div>
    <div class="map"><img src="assets/world.svg" alt=""><svg id="map-route" viewBox="0 0 1000 500" aria-hidden="true"></svg></div>
    <div class="stats" id="map-stats"></div></section>`;
  drawRoute();
}

function renderSettings() {
  screen.innerHTML = `<section class="page settings"><div class="page-head">${heading(label("settings"))}</div>
    <fieldset><legend>${translate("Language", "Bahasa")}</legend><div class="actions">
    <button data-language="en" aria-pressed="${language === "en"}">English</button>
    <button data-language="id" aria-pressed="${language === "id"}">Bahasa Indonesia</button></div></fieldset>
    <fieldset><legend>${translate("Display theme", "Tema layar")}</legend><div class="actions">
    ${[["ocean", "Ocean", "Laut"], ["dawn", "Dawn", "Fajar"], ["reef", "Reef", "Karang"]].map(([key, en, id]) => `<button class="swatch" data-skin="${key}" aria-pressed="${skin === key}">${translate(en, id)}</button>`).join("")}
    </div></fieldset><div><button class="primary" data-go="home">${label("start")}</button></div></section>`;
}

function renderServices() {
  screen.innerHTML = `<section class="page"><div class="page-head">${heading(label("services"))}</div><div class="tile-grid">
    <button class="tile" data-service="comfort">${icon("settings")}<strong>${translate("Cabin comfort", "Kenyamanan kabin")}</strong></button>
    <button class="tile" data-service="gate">${icon("plane")}<strong>${translate("Arrival gate", "Gate kedatangan")}</strong></button>
    <button class="tile" data-service="survey">${icon("services")}<strong>${translate("Cabin survey", "Survei kabin")}</strong></button>
    ${tile("plug", translate("Play an audio or video file from this device", "Putar file audio atau video dari perangkat ini"))}
  </div></section>`;
}

function renderPlug() {
  screen.innerHTML = `<section class="page"><div class="page-head">${heading(label("plug"))}</div>
    <div class="panel detail-copy"><label>${translate("Choose an audio or video file", "Pilih file audio atau video")}
    <input id="media-file" type="file" accept="audio/*,video/*"></label><div id="local-player" class="detail-copy"></div></div></section>`;
  $("media-file").onchange = (event) => {
    if (localMediaUrl) URL.revokeObjectURL(localMediaUrl);
    const file = event.target.files[0];
    const container = $("local-player");
    container.replaceChildren();
    localMediaUrl = file ? URL.createObjectURL(file) : undefined;
    if (!localMediaUrl) return;
    const title = document.createElement("p");
    title.textContent = file.name;
    container.append(title);
    mountPreview(container, {preview: localMediaUrl}, file.type.startsWith("audio/"));
  };
}

function openService(service) {
  const body = $("notice-body");
  if (service === "gate") {
    $("notice-title").textContent = translate("Arrival gate", "Gate kedatangan");
    body.textContent = `${airportName(state.destination)} (${state.destination}) · ${state.gate || translate("Gate pending", "Gate belum ditentukan")}`;
  } else if (service === "comfort") {
    $("notice-title").textContent = translate("Cabin comfort", "Kenyamanan kabin");
    body.innerHTML = `<label>${translate("Display brightness", "Kecerahan layar")} <input type="range" id="brightness" min="45" max="100"></label>`;
    const slider = $("brightness");
    slider.value = vault.read("garuda-ife.brightness", 100);
    slider.oninput = () => {
      passenger.style.filter = `brightness(${slider.value}%)`;
      vault.write("garuda-ife.brightness", Number(slider.value));
    };
  } else {
    $("notice-title").textContent = translate("Cabin survey", "Survei kabin");
    body.innerHTML = `<form id="survey-form"><label>${translate("Rate your entertainment experience", "Beri nilai pengalaman hiburan Anda")}
     <select name="rating" required><option value="">–</option>${[5, 4, 3, 2, 1].map((n) => `<option>${n}</option>`).join("")}</select></label>
     <button class="primary">${translate("Save rating", "Simpan nilai")}</button></form>`;
    $("survey-form").onsubmit = (event) => {
      event.preventDefault();
      vault.write("garuda-ife.surveyRating", Number(event.currentTarget.elements.rating.value));
      body.textContent = translate("Your rating was saved on this device.", "Nilai Anda tersimpan di perangkat ini.");
    };
  }
  $("notice-close").textContent = label("close");
  notice.showModal();
}

function updateFlightView() {
  if ($("welcome-route")) $("welcome-route").textContent = `${state.flight} · ${currentRoute()} · ${label("seat")} ${state.seat}`;
  if ($("home-destination")) {
    $("home-destination").textContent = `${airportName(state.origin)} → ${airportName(state.destination)}`;
    $("home-flight").textContent = `${state.flight} · ${state.origin}–${state.destination} · ${label("seat")} ${state.seat}`;
  }
  if ($("map-route")) drawRoute();
}

function transport(packet) {
  channel?.postMessage(packet);
  const peer = displayView ? window.opener : passengerWindow;
  if (peer && !peer.closed) peer.postMessage({...packet, ife: storageKey}, allowedOrigin);
}

function readPacket(packet) {
  if (packet?.type === "state") receiveState(packet.state);
  if (packet?.type === "hello") {
    if (displayView) transport({type: "display"});
    else transport({type: "state", state});
  }
  if (packet?.type === "display" && !displayView) {
    pingAt = Date.now();
    updateDisplayStatus();
  }
}

function receiveState(nextState) {
  if (!nextState || !airports[nextState.origin] || !airports[nextState.destination]) return;
  const reset = nextState.reset !== state.reset;
  state = {...defaults, ...nextState};
  if (reset) {
    historyStack.length = 0;
    route = {page: "welcome"};
    notice.close();
    render(true);
  } else {
    updateChrome();
    updateFlightView();
    refreshInterrupt();
  }
  refreshCrewStatus();
}

function publish(patch) {
  const nextState = {...state, ...patch};
  vault.write(storageKey, nextState);
  receiveState(nextState);
  transport({type: "state", state: nextState});
}

function openCrew() {
  if (crew.open) return;
  const form = $("flight-form");
  for (const field of flightKeys) form.elements[field].value = state[field];
  form.elements.elapsed.max = state.duration;
  $("announcement-text").value = state.pa;
  $("save-status").textContent = "";
  refreshCrewStatus();
  crew.showModal();
}

function refreshCrewStatus() {
  $("announcement-status").textContent = state.pa ? "Announcement active" : "No active announcement";
  $("announce-end").disabled = !state.pa;
  $("lock-toggle").textContent = state.locked ? "Unlock IFE" : "Lock IFE";
}

function updateDisplayStatus() {
  $("display-status").textContent = Date.now() - pingAt < 8000
    ? "Passenger window connected"
    : "Controls apply to this screen. Open a passenger window for a second display.";
}

function refreshInterrupt() {
  const blocked = Boolean(state.pa || state.locked);
  const overlay = $("interrupt");
  const wasBlocked = !overlay.hidden;
  passenger.inert = blocked;
  overlay.hidden = !blocked;
  if (blocked) {
    if (notice.open) notice.close();
    $("interrupt-label").textContent = state.pa ? translate("CABIN CREW", "AWAK KABIN") : "IFE";
    $("interrupt-title").textContent = state.pa
      ? translate("Passenger announcement", "Pengumuman penumpang")
      : translate("Entertainment is paused", "Hiburan dijeda");
    $("interrupt-text").textContent = state.pa || translate("Please wait for the crew to enable your screen.", "Mohon tunggu awak kabin mengaktifkan layar.");
    const player = screen.querySelector("audio, video");
    if (player && !player.paused) {
      interruptedMedia = player;
      pausedByAnnouncement = true;
      player.pause();
    }
    if (!wasBlocked && !crew.open) $("interrupt-admin").focus();
  } else if (wasBlocked) {
    if (pausedByAnnouncement && interruptedMedia?.isConnected) interruptedMedia.play().catch(() => {});
    pausedByAnnouncement = false;
    interruptedMedia = null;
    if (!crew.open) screen.focus({preventScroll: true});
  }
}

const flightForm = $("flight-form");
for (const field of ["origin", "destination"]) {
  for (const [code, [city]] of Object.entries(airports)) {
    flightForm.elements[field].add(new Option(`${city} (${code})`, code));
  }
}
flightForm.elements.duration.oninput = () => {
  flightForm.elements.elapsed.max = flightForm.elements.duration.value || 1800;
};
flightForm.onsubmit = (event) => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(flightForm));
  const destination = flightForm.elements.destination;
  if (data.origin === data.destination) {
    destination.setCustomValidity("Choose a destination different from departure.");
    destination.reportValidity();
    return;
  }
  for (const key of ["flight", "seat", "gate"]) data[key] = data[key].trim().toUpperCase();
  if (!data.flight || !data.seat) {
    $("save-status").textContent = "Enter a flight number and seat.";
    return;
  }
  for (const key of ["duration", "elapsed", "altitude", "speed"]) data[key] = Number(data[key]);
  publish(data);
  $("save-status").textContent = "Flight updated.";
};
for (const field of ["origin", "destination"]) {
  flightForm.elements[field].onchange = () => flightForm.elements.destination.setCustomValidity("");
}
$("admin-open").onclick = $("interrupt-admin").onclick = openCrew;
$("admin-close").onclick = () => crew.close();
crew.addEventListener("close", () => {
  if (state.pa || state.locked) $("interrupt-admin").focus();
  else $("admin-open").focus();
});
$("notice-close").onclick = () => notice.close();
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
    utterance.lang = language === "id" ? "id-ID" : "en-US";
    utterance.onerror = (event) => {
      if (!["canceled", "interrupted"].includes(event.error) && state.pa) {
        $("announcement-status").textContent = "Announcement active. Speech playback was unavailable.";
      }
    };
    window.speechSynthesis?.speak(utterance);
  }
};
$("announce-end").onclick = () => {
  window.speechSynthesis?.cancel();
  publish({pa: ""});
};
$("lock-toggle").onclick = () => publish({locked: !state.locked});
$("reset").onclick = () => {
  window.speechSynthesis?.cancel();
  publish({reset: `${Date.now()}-${Math.random()}`, pa: "", locked: false});
  crew.close();
};
$("display-open").onclick = () => {
  if (displayView) return;
  const url = new URL(location.href);
  url.searchParams.set("passenger", "1");
  passengerWindow = window.open(url, "garuda-ife-passenger", "popup,width=1280,height=800");
  if (!passengerWindow) {
    $("display-status").textContent = "The browser blocked the passenger window. This screen is connected to Crew controls.";
    return;
  }
  $("display-status").textContent = "Waiting for the passenger window…";
};
$("back").onclick = back;
$("fullscreen").onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    $("fullscreen").disabled = true;
    $("fullscreen").title = "Full screen is unavailable in this browser.";
  }
};

document.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  if (button.dataset.go) go(button.dataset.go);
  if (button.dataset.service) openService(button.dataset.service);
  if (button.dataset.language) {
    language = button.dataset.language;
    vault.write("garuda-ife.language", language);
    render();
    screen.querySelector(`[data-language="${language}"]`).focus();
  }
  if (button.classList.contains("swatch")) {
    skin = button.dataset.skin;
    vault.write("garuda-ife.skin", skin);
    render();
    screen.querySelector(`.swatch[data-skin="${skin}"]`).focus();
  }
});
document.addEventListener("keydown", (event) => {
  if (event.key === "F2") {
    event.preventDefault();
    if (crew.open) crew.close();
    else if (!notice.open) openCrew();
  }
  if (event.key === "Escape" && !crew.open && !notice.open && historyStack.length) back();
});

if (channel) channel.onmessage = (event) => readPacket(event.data);
window.addEventListener("message", (event) => {
  const peer = displayView ? window.opener : passengerWindow;
  if (peer && event.source === peer && event.origin === location.origin && event.data?.ife === storageKey) readPacket(event.data);
});
window.addEventListener("storage", (event) => {
  if (event.key === storageKey && event.newValue) receiveState(vault.read(storageKey, defaults));
});
if (displayView) {
  $("display-open").hidden = true;
  setInterval(() => transport({type: "display"}), 2000);
  transport({type: "hello"});
} else {
  updateDisplayStatus();
  setInterval(() => { if (pingAt) updateDisplayStatus(); }, 2500);
}
setInterval(() => { if (route.page === "map") drawRoute(); }, 30000);
passenger.style.filter = `brightness(${vault.read("garuda-ife.brightness", 100)}%)`;
render();
