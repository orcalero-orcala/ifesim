"use strict";

const pairPeerPrefix = "garuda-ife-pair-v1-";
const pairDebug = new URLSearchParams(location.search).has("debug");
const pairPeerOptions = {
  host: "0.peerjs.com",
  port: 443,
  path: "/",
  secure: true,
  debug: pairDebug ? 3 : 2,
  config: {
    iceServers: [
      {urls: "stun:stun.l.google.com:19302"},
      {urls: "stun:stun1.l.google.com:19302"},
      {urls: "stun:stun.cloudflare.com:3478"},
      {
        urls: ["turn:eu-0.turn.peerjs.com:3478", "turn:us-0.turn.peerjs.com:3478"],
        username: "peerjs",
        credential: "peerjsp"
      }
    ],
    iceCandidatePoolSize: 4
  }
};

function pairLog(...args) {
  console.info("[IFE-Pair]", ...args);
}

function pairingCode() {
  return String(100000 + crypto.getRandomValues(new Uint32Array(1))[0] % 900000);
}

function passengerPeerId(code) {
  return pairPeerPrefix + code;
}

function makeVerificationCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(4));
  const hex = Array.from(bytes, (n) => n.toString(16).padStart(2, "0")).join("").toUpperCase();
  return hex.slice(0, 4) + "–" + hex.slice(4);
}

function formatPairError(err) {
  const type = err?.type || err?.message || "unknown";
  if (type === "peer-unavailable") return "Kode tidak ditemukan (peer-unavailable). Pastikan layar Passenger masih terbuka.";
  if (type === "webrtc-failed") return "Koneksi WebRTC/ICE gagal (jaringan/NAT memblokir koneksi langsung).";
  if (type === "connection-timeout") return "Koneksi WebRTC timeout (tidak ada respons dari perangkat tujuan).";
  if (type === "server-timeout") return "Server PeerJS (0.peerjs.com) tidak merespons.";
  if (type === "network" || type === "socket-error" || type === "server-error") return "Gagal terhubung ke server PeerJS (" + type + ").";
  return "Koneksi gagal (" + type + ").";
}

function openPeerNode(id, handlers = {}) {
  if (typeof Peer !== "function") {
    return {
      peer: null,
      ready: Promise.reject(new Error("PeerJS library is not loaded.")),
      close() {}
    };
  }
  pairLog("Opening peer node", id || "(ephemeral)");
  const peer = id ? new Peer(id, pairPeerOptions) : new Peer(pairPeerOptions);
  let closed = false;
  let opened = false;
  let expire;

  const ready = new Promise((resolve, reject) => {
    expire = setTimeout(() => {
      if (closed || opened) return;
      const err = new Error("PeerJS server is not responding.");
      err.type = "server-timeout";
      pairLog("Peer open timeout");
      reject(err);
    }, 12000);

    peer.on("open", (assignedId) => {
      if (closed) return;
      opened = true;
      clearTimeout(expire);
      pairLog("Peer open:", assignedId);
      resolve(assignedId);
    });

    peer.on("error", (err) => {
      if (closed) return;
      pairLog("Peer error:", err?.type || err?.message || err);
      if (!opened) {
        clearTimeout(expire);
        reject(err);
      } else {
        handlers.onError?.(err);
      }
    });
  });

  if (handlers.onConnection) {
    peer.on("connection", (conn) => {
      pairLog("Incoming connection from", conn.peer);
      if (!closed) handlers.onConnection(conn);
    });
  }

  peer.on("disconnected", () => {
    if (closed || peer.destroyed) return;
    pairLog("Peer signaling disconnected");
    if (handlers.autoReconnect) {
      try { peer.reconnect(); } catch { /* Ignore reconnect errors on teardown. */ }
    }
  });

  return {
    peer,
    ready,
    close() {
      if (closed) return;
      closed = true;
      clearTimeout(expire);
      try { peer.destroy(); } catch { /* Ignore destroy errors. */ }
    }
  };
}

function watchPeerConnection(conn, handlers = {}) {
  let closed = false;
  let opened = Boolean(conn.open);
  const timeoutMs = handlers.openTimeoutMs ?? 15000;
  let openTimer;

  const fail = (err) => {
    if (closed) return;
    closed = true;
    clearTimeout(openTimer);
    pairLog("Connection failed:", err?.type || err?.message || err);
    try { conn.close(); } catch { /* Ignore close errors. */ }
    handlers.onError?.(err);
  };

  if (!opened && timeoutMs > 0) {
    openTimer = setTimeout(() => {
      if (!opened && !closed) {
        const err = new Error("PeerJS connection timed out.");
        err.type = "connection-timeout";
        fail(err);
      }
    }, timeoutMs);
  }

  const handleOpen = () => {
    if (closed || opened) return;
    opened = true;
    clearTimeout(openTimer);
    pairLog("DataChannel open with", conn.peer);
    handlers.onOpen?.();
  };

  if (opened) queueMicrotask(handleOpen);
  conn.on("open", handleOpen);

  conn.on("data", (data) => {
    if (!closed) {
      pairLog("Data received:", data?.type || typeof data);
      handlers.onData?.(data);
    }
  });

  conn.on("close", () => {
    if (closed) return;
    closed = true;
    clearTimeout(openTimer);
    pairLog("DataChannel closed");
    handlers.onClose?.();
  });

  conn.on("error", (err) => fail(err));

  conn.on("iceStateChanged", (state) => {
    if (closed) return;
    pairLog("ICE state:", state);
    if (state === "failed" || (!opened && state === "closed")) {
      const err = new Error("WebRTC connection failed.");
      err.type = "webrtc-failed";
      fail(err);
    }
  });

  return {
    get open() {
      return !closed && Boolean(conn.open);
    },
    send(data) {
      if (closed || !conn.open) return false;
      try {
        pairLog("Data sent:", data?.type || typeof data);
        conn.send(data);
        return true;
      } catch {
        return false;
      }
    },
    close() {
      if (closed) return;
      closed = true;
      clearTimeout(openTimer);
      try { conn.close(); } catch { /* Ignore close errors. */ }
    }
  };
}
