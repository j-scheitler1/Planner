import type { LiveMessage } from '../../../shared/planner.ts';

const PING_INTERVAL_MS = 15_000;
const RECONNECT_DELAY_MS = 2_000;

interface LiveUpdateHandlers {
  /** Runs on every connection, because changes may have been missed while disconnected. */
  onConnect(): void;
  onMessage(message: LiveMessage): void;
  /** The connection was lost or refused. It is retried automatically. */
  onDisconnect(): void;
}

interface LiveConnection {
  /** Does nothing while disconnected. */
  send(message: unknown): void;
  stop(): void;
}

/** Keeps a connection open for the other person's changes and pointer. */
export function startLiveUpdates(handlers: LiveUpdateHandlers): LiveConnection {
  let socket: WebSocket;
  let isStopped = false;
  let isAnswered = true;
  let reconnectTimer: ReturnType<typeof setTimeout> | undefined;

  function connect() {
    clearTimeout(reconnectTimer);
    const current = new WebSocket('/api/events');
    socket = current;
    isAnswered = true;
    current.onopen = handlers.onConnect;
    current.onmessage = ({ data }: MessageEvent<string>) => {
      isAnswered = true;
      if (data !== 'pong') handlers.onMessage(JSON.parse(data) as LiveMessage);
    };
    current.onclose = () => handleLoss(current);
  }

  function handleLoss(lost: WebSocket) {
    if (isStopped || lost !== socket) return;
    handlers.onDisconnect();
    clearTimeout(reconnectTimer);
    reconnectTimer = setTimeout(connect, RECONNECT_DELAY_MS);
  }

  /** After sleep or a network change, a dead connection can look open until it is tested. */
  function checkConnection() {
    if (socket.readyState !== WebSocket.OPEN) return;
    if (isAnswered) {
      isAnswered = false;
      socket.send('ping');
    } else {
      const dead = socket;
      dead.close();
      handleLoss(dead);
    }
  }

  connect();
  const pingTimer = setInterval(checkConnection, PING_INTERVAL_MS);
  window.addEventListener('online', connect);

  return {
    send: (message) => {
      if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
    },
    stop: () => {
      isStopped = true;
      clearTimeout(reconnectTimer);
      clearInterval(pingTimer);
      window.removeEventListener('online', connect);
      socket.close();
    },
  };
}
