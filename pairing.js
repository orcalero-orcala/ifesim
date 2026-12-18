"use strict";

const pairPeerPrefix = "garuda-ife-pair-v1-";
const pairMqttBrokers = [
  "wss://broker.emqx.io:8084/mqtt",
  "wss://broker.hivemq.com:8884/mqtt"
];
const pairDebug = new URLSearchParams(location.search).has("debug");
const pairUtf8 = new TextEncoder();
const pairUnutf8 = new TextDecoder();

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
      {urls: "stun:stun.cloudflare.com:3478"}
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

function passengerMqttTopic(code) {
  return "garuda-ife/pair/v1/code/" + code;
}

function adminMqttTopic() {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  const id = Array.from(bytes, (n) => n.toString(16).padStart(2, "0")).join("");
  return "garuda-ife/pair/v1/admin/" + id;
}

function makeVerificationCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(4));
  const hex = Array.from(bytes, (n) => n.toString(16).padStart(2, "0")).join("").toUpperCase();
  return hex.slice(0, 4) + "–" + hex.slice(4);
}

function formatPairError(err) {
  const type = err?.type || err?.message || "unknown";
  if (type === "peer-unavailable") return "Kode tidak ditemukan (peer-unavailable). Pastikan layar Passenger masih terbuka.";
  if (type === "webrtc-failed") return "Koneksi WebRTC/ICE gagal.";
  if (type === "connection-timeout") return "Koneksi timeout (tidak ada respons dari perangkat tujuan).";
  if (type === "server-timeout") return "Server PeerJS (0.peerjs.com) tidak merespons.";
  if (type === "relay-failed") return "Relay WSS gagal terhubung. Periksa koneksi internet.";
  if (type === "network" || type === "socket-error" || type === "server-error") return "Gagal terhubung ke server PeerJS (" + type + ").";
  return "Koneksi gagal (" + type + ").";
}

function mqttEncodeString(str) {
  const bytes = pairUtf8.encode(str);
  return [(bytes.length >> 8) & 255, bytes.length & 255, ...bytes];
}

function mqttEncodeLength(len) {
  const out = [];
  do {
    let digit = len % 128;
    len = Math.floor(len / 128);
    if (len > 0) digit |= 128;
    out.push(digit);
  } while (len > 0);
  return out;
}

function mqttPacket(headerByte, body) {
  return new Uint8Array([headerByte, ...mqttEncodeLength(body.length), ...body]);
}

function openMqttRelay(subscribeTopic, onMessage, onFailure) {
  let closed = false;
  let activeWs = null;
  let pingTimer = null;
  let subscribed = false;

  const connectBroker = (brokerIndex) => new Promise((resolve, reject) => {
    if (closed) {
      reject(new Error("closed"));
      return;
    }
    const url = pairMqttBrokers[brokerIndex];
    pairLog("Connecting MQTT relay:", url);
    let settled = false;
    let ws;
    try {
      ws = new WebSocket(url, "mqtt");
    } catch (err) {
      reject(err);
      return;
    }
    ws.binaryType = "arraybuffer";
    activeWs = ws;

    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        try { ws.close(); } catch { /* Ignore close errors. */ }
        reject(new Error("MQTT relay timeout"));
      }
    }, 6000);

    ws.onopen = () => {
      if (closed) {
        try { ws.close(); } catch { /* Ignore close errors. */ }
        return;
      }
      const cid = "ife_" + Array.from(crypto.getRandomValues(new Uint8Array(6)), (n) => n.toString(16).padStart(2, "0")).join("");
      ws.send(mqttPacket(0x10, [...mqttEncodeString("MQTT"), 4, 2, 0, 60, ...mqttEncodeString(cid)]));
    };

    ws.onmessage = (event) => {
      if (closed) return;
      const buf = new Uint8Array(event.data);
      let offset = 0;
      while (offset < buf.length) {
        const header = buf[offset++];
        const pktType = header >> 4;
        let multiplier = 1;
        let remLen = 0;
        let byte;
        do {
          if (offset >= buf.length) return;
          byte = buf[offset++];
          remLen += (byte & 127) * multiplier;
          multiplier *= 128;
        } while (byte & 128);
        const end = offset + remLen;
        if (end > buf.length) return;

        if (pktType === 2) {
          ws.send(mqttPacket(0x82, [0, 1, ...mqttEncodeString(subscribeTopic), 0]));
        } else if (pktType === 9) {
          if (!settled) {
            settled = true;
            subscribed = true;
            clearTimeout(timer);
            pairLog("MQTT relay ready on", subscribeTopic);
            pingTimer = setInterval(() => {
              if (!closed && ws.readyState === WebSocket.OPEN) {
                try { ws.send(new Uint8Array([0xc0, 0x00])); } catch { /* Ignore ping errors. */ }
              }
            }, 25000);
            resolve();
          }
        } else if (pktType === 3) {
          let p = offset;
          const topicLen = (buf[p] << 8) | buf[p + 1];
          p += 2 + topicLen;
          if ((header & 0x06) !== 0) p += 2;
          if (p <= end) {
            try {
              const payload = JSON.parse(pairUnutf8.decode(buf.subarray(p, end)));
              pairLog("MQTT data received:", payload?.type || typeof payload);
              onMessage?.(payload);
            } catch { /* Ignore malformed packets. */ }
          }
        }
        offset = end;
      }
    };

    ws.onerror = () => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        reject(new Error("MQTT relay error"));
      }
    };

    ws.onclose = () => {
      clearInterval(pingTimer);
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        reject(new Error("MQTT relay closed"));
      } else if (!closed && subscribed) {
        pairLog("MQTT relay disconnected");
        onFailure?.();
      }
    };
  });

  const ready = (async () => {
    for (let i = 0; i < pairMqttBrokers.length; i++) {
      try {
        await connectBroker(i);
        return;
      } catch {
        if (closed) throw new Error("closed");
      }
    }
    const err = new Error("All MQTT relays failed");
    err.type = "relay-failed";
    throw err;
  })();

  return {
    ready,
    get open() {
      return !closed && subscribed && activeWs?.readyState === WebSocket.OPEN;
    },
    publish(topic, data) {
      if (closed || !subscribed || activeWs?.readyState !== WebSocket.OPEN) return false;
      try {
        const body = pairUtf8.encode(JSON.stringify(data));
        pairLog("MQTT data sent:", data?.type || typeof data);
        activeWs.send(mqttPacket(0x30, [...mqttEncodeString(topic), ...body]));
        return true;
      } catch {
        return false;
      }
    },
    close() {
      if (closed) return;
      closed = true;
      clearInterval(pingTimer);
      if (activeWs && activeWs.readyState === WebSocket.OPEN) {
        try { activeWs.send(new Uint8Array([0xe0, 0x00])); } catch { /* Ignore disconnect errors. */ }
      }
      try { activeWs?.close(); } catch { /* Ignore close errors. */ }
      activeWs = null;
    }
  };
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
  let relay = null;
  let switchingToRelay = false;
  const fallbackMs = handlers.relayFallbackMs ?? 4500;
  const timeoutMs = handlers.openTimeoutMs ?? 15000;
  let fallbackTimer;
  let openTimer;

  const activateRelay = async (reason) => {
    if (closed || opened || relay || switchingToRelay) return;
    if (!handlers.relaySubscribeTopic || !handlers.relayTargetTopic) return;
    switchingToRelay = true;
    clearTimeout(fallbackTimer);
    clearTimeout(openTimer);
    pairLog("Switching to WSS relay:", reason);
    try { conn.close(); } catch { /* Ignore WebRTC teardown errors. */ }

    const mqtt = openMqttRelay(
      handlers.relaySubscribeTopic,
      (data) => {
        if (!closed) handlers.onData?.(data);
      },
      () => {
        if (!closed) {
          const err = new Error("WSS relay disconnected.");
          err.type = "relay-failed";
          fail(err);
        }
      }
    );
    try {
      await mqtt.ready;
      if (closed) {
        mqtt.close();
        return;
      }
      relay = mqtt;
      handlers.onOpen?.("relay");
    } catch (err) {
      mqtt.close();
      fail(err);
    }
  };

  const fail = (err) => {
    if (closed) return;
    closed = true;
    clearTimeout(fallbackTimer);
    clearTimeout(openTimer);
    pairLog("Connection failed:", err?.type || err?.message || err);
    try { conn.close(); } catch { /* Ignore close errors. */ }
    relay?.close();
    handlers.onError?.(err);
  };

  if (!opened && fallbackMs > 0 && handlers.relaySubscribeTopic && handlers.relayTargetTopic) {
    fallbackTimer = setTimeout(() => {
      if (!opened && !closed && !relay && !switchingToRelay) {
        activateRelay("WebRTC ICE took too long");
      }
    }, fallbackMs);
  }

  if (!opened && timeoutMs > 0) {
    openTimer = setTimeout(() => {
      if (!opened && !closed && !relay && !switchingToRelay) {
        const err = new Error("PeerJS connection timed out.");
        err.type = "connection-timeout";
        fail(err);
      }
    }, timeoutMs);
  }

  const handleOpen = () => {
    if (closed || opened || relay || switchingToRelay) return;
    opened = true;
    clearTimeout(fallbackTimer);
    clearTimeout(openTimer);
    pairLog("DataChannel open with", conn.peer);
    handlers.onOpen?.("webrtc");
  };

  if (opened) queueMicrotask(handleOpen);
  conn.on("open", handleOpen);

  conn.on("data", (data) => {
    if (!closed && !relay && !switchingToRelay) {
      pairLog("Data received:", data?.type || typeof data);
      handlers.onData?.(data);
    }
  });

  conn.on("close", () => {
    if (closed || relay || switchingToRelay) return;
    closed = true;
    clearTimeout(fallbackTimer);
    clearTimeout(openTimer);
    pairLog("DataChannel closed");
    handlers.onClose?.();
  });

  conn.on("error", (err) => {
    if (relay || switchingToRelay) return;
    if (!opened && handlers.relaySubscribeTopic) {
      activateRelay(err?.type || "conn error");
      return;
    }
    fail(err);
  });

  conn.on("iceStateChanged", (state) => {
    if (closed || relay || switchingToRelay) return;
    pairLog("ICE state:", state);
    if (state === "failed" || (!opened && state === "closed")) {
      if (!opened && handlers.relaySubscribeTopic) {
        activateRelay("ICE " + state);
        return;
      }
      const err = new Error("WebRTC connection failed.");
      err.type = "webrtc-failed";
      fail(err);
    }
  });

  return {
    get open() {
      return !closed && (Boolean(relay?.open) || Boolean(conn.open));
    },
    send(data) {
      if (closed) return false;
      if (relay) {
        return relay.publish(handlers.relayTargetTopic, {
          ...data,
          replyTo: handlers.relaySubscribeTopic
        });
      }
      if (!conn.open) return false;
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
      clearTimeout(fallbackTimer);
      clearTimeout(openTimer);
      try { conn.close(); } catch { /* Ignore close errors. */ }
      relay?.close();
    }
  };
}
