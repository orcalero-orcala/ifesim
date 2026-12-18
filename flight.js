"use strict";

const airports = {
  CGK: ["Jakarta", -6.126, 106.656, "Asia/Jakarta"],
  AMS: ["Amsterdam", 52.309, 4.764, "Europe/Amsterdam"],
  DPS: ["Denpasar", -8.748, 115.167, "Asia/Makassar"],
  SIN: ["Singapore", 1.364, 103.991, "Asia/Singapore"],
  HND: ["Tokyo Haneda", 35.549, 139.780, "Asia/Tokyo"],
  SYD: ["Sydney", -33.946, 151.177, "Australia/Sydney"],
  KUL: ["Kuala Lumpur", 2.746, 101.710, "Asia/Kuala_Lumpur"],
  BKK: ["Bangkok", 13.690, 100.750, "Asia/Bangkok"],
  JED: ["Jeddah", 21.670, 39.150, "Asia/Riyadh"],
  KNO: ["Medan", 3.642, 98.886, "Asia/Jakarta"],
  SUB: ["Surabaya", -7.380, 112.787, "Asia/Jakarta"],
  UPG: ["Makassar", -5.062, 119.554, "Asia/Makassar"],
  DJJ: ["Jayapura", -2.576, 140.516, "Asia/Jayapura"],
  TKG: ["Bandar Lampung", -5.242, 105.178, "Asia/Jakarta"],
  SRG: ["Semarang", -6.972, 110.375, "Asia/Jakarta"],
  PLM: ["Palembang", -2.898, 104.700, "Asia/Jakarta"],
  YIA: ["Yogyakarta", -7.906, 110.058, "Asia/Jakarta"],
  SOC: ["Solo", -7.516, 110.756, "Asia/Jakarta"],
  BKS: ["Bengkulu", -3.864, 102.339, "Asia/Jakarta"],
  DJB: ["Jambi", -1.638, 103.644, "Asia/Jakarta"],
  MLG: ["Malang", -7.926, 112.715, "Asia/Jakarta"],
  PGK: ["Pangkal Pinang", -2.163, 106.139, "Asia/Jakarta"],
  PNK: ["Pontianak", -0.151, 109.404, "Asia/Jakarta"],
  TNJ: ["Tanjung Pinang", 0.923, 104.532, "Asia/Jakarta"],
  BTH: ["Batam", 1.122, 104.119, "Asia/Jakarta"],
  PKY: ["Palangkaraya", -2.225, 113.943, "Asia/Pontianak"],
  PDG: ["Padang", -0.786, 100.281, "Asia/Jakarta"],
  BDJ: ["Banjarmasin", -3.442, 114.763, "Asia/Makassar"],
  PKU: ["Pekanbaru", 0.461, 101.445, "Asia/Jakarta"],
  LOP: ["Lombok", -8.758, 116.277, "Asia/Makassar"],
  BPN: ["Balikpapan", -1.268, 116.894, "Asia/Makassar"],
  AAP: ["Samarinda", -0.374, 117.255, "Asia/Makassar"],
  LBJ: ["Labuan Bajo", -8.486, 119.889, "Asia/Makassar"],
  PLW: ["Palu", -0.919, 119.910, "Asia/Makassar"],
  BTJ: ["Banda Aceh", 5.523, 95.420, "Asia/Jakarta"],
  KOE: ["Kupang", -10.171, 123.671, "Asia/Makassar"],
  MDC: ["Manado", 1.549, 124.926, "Asia/Makassar"],
  KDI: ["Kendari", -4.082, 122.418, "Asia/Makassar"],
  AMQ: ["Ambon", -3.711, 128.090, "Asia/Jayapura"],
  TTE: ["Ternate", 0.831, 127.381, "Asia/Jayapura"],
  SOQ: ["Sorong", -0.894, 131.287, "Asia/Jayapura"],
  TIM: ["Timika", -4.528, 136.887, "Asia/Jayapura"],
  MKQ: ["Merauke", -8.520, 140.418, "Asia/Jayapura"],
  GTO: ["Gorontalo", 0.638, 122.850, "Asia/Makassar"],
  HKG: ["Hong Kong", 22.308, 113.918, "Asia/Hong_Kong"],
  CAN: ["Guangzhou", 23.392, 113.299, "Asia/Shanghai"],
  PVG: ["Shanghai Pudong", 31.144, 121.808, "Asia/Shanghai"],
  MEL: ["Melbourne", -37.673, 144.843, "Australia/Melbourne"],
  ICN: ["Seoul Incheon", 37.460, 126.440, "Asia/Seoul"],
  MED: ["Medina", 24.553, 39.705, "Asia/Riyadh"],
  DOH: ["Doha", 25.273, 51.608, "Asia/Qatar"],
  NRT: ["Tokyo Narita", 35.773, 140.393, "Asia/Tokyo"]
};

// Airport pairs from GarudaMiles' April 2026 domestic and international route tables.
const routesByOrigin = {
  CGK: "TKG SRG PLM YIA SOC BKS DJB SUB MLG PGK PNK TNJ BTH PKY PDG BDJ PKU DPS LOP BPN AAP KNO LBJ UPG PLW BTJ KOE MDC KDI AMQ TTE SOQ DJJ TIM MKQ GTO SIN KUL BKK HKG CAN PVG MEL ICN SYD HND JED MED DOH AMS",
  DPS: "LBJ UPG SOQ YIA LOP SIN SYD ICN MEL NRT",
  SUB: "LOP DPS",
  UPG: "KDI PLW GTO MDC",
  DJJ: "TIM MKQ"
};
const routes = Object.entries(routesByOrigin).flatMap(([origin, destinations]) =>
  destinations.split(" ").map((destination) => [origin, destination]));

const $ = (id) => document.getElementById(id);
const storageKey = "garuda-ife.flight.v6";
const defaults = {flight: "GA88", seat: "22K", aircraft: "777", origin: "CGK", destination: "AMS", duration: 865, elapsed: 85, altitude: 35000, speed: 890, gate: "", pa: false, locked: false, reset: "", destinationTime: "", temperature: -52, safety: 0};
const safetySeconds = 270.1;
const fields = ["flight", "seat", "aircraft", "origin", "destination", "duration", "elapsed", "altitude", "speed", "gate", "destinationTime", "temperature"];
const channel = openFlightChannel();
const messageOrigin = location.protocol === "file:" ? "null" : location.origin;
const originForMessages = messageOrigin === "null" ? "*" : messageOrigin;
const airportName = (code) => airports[code][0];
const airportLabel = (code) => airportName(code) + " (" + code + ")";

function routeExists(origin, destination) {
  return routes.some(([from, to]) =>
    (from === origin && to === destination) || (from === destination && to === origin));
}

function flightState(saved) {
  const state = {...defaults, ...saved};
  if (routeExists(state.origin, state.destination)) return state;
  return {...defaults, pa: state.pa, locked: state.locked, reset: state.reset, safety: state.safety};
}

function openFlightChannel() {
  if (typeof BroadcastChannel !== "function") return null;
  try { return new BroadcastChannel("garuda-ife.v5"); } catch { return null; }
}

function readStorage(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}

function writeStorage(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* State remains usable in memory. */ }
}

function sendFlightMessage(peer, data) {
  if (peer && !peer.closed) peer.postMessage({...data, ife: storageKey}, originForMessages);
}

function isFlightMessage(event) {
  return event.origin === messageOrigin && event.data?.ife === storageKey;
}
