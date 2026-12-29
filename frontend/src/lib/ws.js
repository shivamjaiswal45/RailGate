import { Client } from '@stomp/stompjs';

// Shared STOMP WebSocket client with live connection state listeners.
const topics = new Map(); // topic -> { handlers: Set, sub }
const statusListeners = new Set();
let client = null;
let connected = false;

function notifyStatus() {
  statusListeners.forEach((fn) => fn(connected));
}

function wsUrl() {
  if (import.meta.env.VITE_WS_URL) return import.meta.env.VITE_WS_URL;
  const proto = window.location.protocol === 'https:' ? 'wss' : 'ws';
  return `${proto}://${window.location.host}/ws`;
}

function attach(topic, entry) {
  if (!connected || entry.sub) return;
  entry.sub = client.subscribe(topic, (msg) => {
    let body;
    try {
      body = JSON.parse(msg.body);
    } catch {
      return;
    }
    entry.handlers.forEach((h) => h(body));
  });
}

function ensureClient() {
  if (client) return;
  client = new Client({ brokerURL: wsUrl(), reconnectDelay: 3000 });
  client.onConnect = () => {
    connected = true;
    notifyStatus();
    topics.forEach((entry, topic) => {
      entry.sub = null;
      attach(topic, entry);
    });
  };
  client.onWebSocketClose = () => {
    connected = false;
    notifyStatus();
    topics.forEach((entry) => {
      entry.sub = null;
    });
  };
  client.onStompError = () => {
    connected = false;
    notifyStatus();
  };
  client.activate();
}

export function onWsStatus(listener) {
  ensureClient();
  statusListeners.add(listener);
  listener(connected);
  return () => statusListeners.delete(listener);
}

export function subscribe(topic, handler) {
  ensureClient();
  let entry = topics.get(topic);
  if (!entry) {
    entry = { handlers: new Set(), sub: null };
    topics.set(topic, entry);
  }
  entry.handlers.add(handler);
  attach(topic, entry);
  return () => {
    entry.handlers.delete(handler);
    if (entry.handlers.size === 0) {
      entry.sub?.unsubscribe();
      topics.delete(topic);
    }
  };
}
