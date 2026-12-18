"use strict";

const peerLibraryUrl = new URL("assets/peerjs.min.js", document.currentScript.src);
const pairingPeerId = (code) => "garuda-ifesim-v1-" + code;
let peerLibrary;

function loadPairingPeer() {
  if (window.Peer) return Promise.resolve(window.Peer);
  if (!peerLibrary) {
    peerLibrary = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = peerLibraryUrl;
      script.onload = () => window.Peer ? resolve(window.Peer) : reject(new Error("PeerJS did not load"));
      script.onerror = () => reject(new Error("PeerJS could not load"));
      document.head.append(script);
    }).catch((error) => {
      peerLibrary = undefined;
      throw error;
    });
  }
  return peerLibrary;
}

function pairingCode() {
  const value = crypto.getRandomValues(new Uint32Array(1))[0];
  return String(100000 + value % 900000);
}
