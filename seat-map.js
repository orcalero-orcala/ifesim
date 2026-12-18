"use strict";

const seatRows = (from, to, groups, skipped = []) =>
  Array.from({length: to - from + 1}, (_, index) => from + index)
    .filter((row) => !skipped.includes(row))
    .map((row) => ({row, groups}));

const wideEconomy = ["ABC", "DFG", "HJK"];
const seatMaps = {
  "737": {
    name: "Boeing 737-800 NG",
    Business: seatRows(6, 8, ["AC", "HK"]),
    Economy: seatRows(21, 46, ["ABC", "HJK"], [24])
  },
  "777": {
    name: "Boeing 777-300ER (314 seats)",
    First: seatRows(1, 2, ["A", "DG", "K"]),
    Business: seatRows(6, 16, ["A", "DG", "K"], [13]).map(({row}) => ({
      row, groups: row === 8 ? ["C", "  ", "H"] : row % 2 === 0 ? ["C", "EF", "H"] : ["A", "DG", "K"]
    })),
    Economy: [
      ...seatRows(21, 23, wideEconomy),
      ...seatRows(25, 25, ["   ", "DFG", "   "]),
      ...seatRows(26, 37, wideEconomy),
      ...seatRows(38, 38, ["ABC", "   ", "HJK"]),
      ...seatRows(39, 51, wideEconomy),
      ...seatRows(52, 52, ["A C", "DFG", "H K"])
    ]
  }
};

function aircraftSeats(aircraft, cabin) {
  return seatMaps[aircraft][cabin].flatMap(({row, groups}) =>
    [...groups.join("").replaceAll(" ", "")].map((letter) => row + letter));
}

function cabinForSeat(aircraft, seat) {
  return Object.keys(seatMaps[aircraft]).filter((key) => key !== "name")
    .find((cabin) => aircraftSeats(aircraft, cabin).includes(seat));
}
