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
const storageKey = "garuda-ife.flight.v6";
const defaults = {flight: "GA88", seat: "22K", origin: "CGK", destination: "AMS", duration: 865, elapsed: 85, altitude: 35000, speed: 890, gate: "", pa: false, locked: false, reset: "", destinationTime: "", temperature: -52};
const fields = ["flight", "seat", "origin", "destination", "duration", "elapsed", "altitude", "speed", "gate", "destinationTime", "temperature"];
const channel = openFlightChannel();
const messageOrigin = location.protocol === "file:" ? "null" : location.origin;
const originForMessages = messageOrigin === "null" ? "*" : messageOrigin;
const airportName = (code) => airports[code][0];
const airportLabel = (code) => airportName(code) + " (" + code + ")";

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
