const MAX_DELAY_MS = 10_000;

// Open a WebSocket to the game server and keep it open, reconnecting with
// exponential backoff (1s, 2s, 4s, 8s, then 10s) whenever it drops.
export function connect({ onMessage }) {
  const url = `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/ws`;
  let ws;
  let delay = 1000;
  let timer;
  let closed = false;

  function open() {
    ws = new WebSocket(url);
    ws.onopen = () => (delay = 1000);
    ws.onmessage = (event) => onMessage(JSON.parse(event.data));
    ws.onclose = () => {
      if (closed) return;
      timer = setTimeout(open, delay);
      delay = Math.min(delay * 2, MAX_DELAY_MS);
    };
  }
  open();

  return {
    send(msg) {
      if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
    },
    close() {
      closed = true;
      clearTimeout(timer);
      ws.close();
    },
  };
}
