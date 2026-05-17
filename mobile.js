const connectBtn = document.getElementById('connectBtn');
const mobileStatus = document.getElementById('mobileStatus');
const touchArea = document.getElementById('touchArea');
let ws = null;
let drawing = false;

function updateStatus(text) {
  mobileStatus.textContent = text;
}

function normalizeTouch(event) {
  const rect = touchArea.getBoundingClientRect();
  const touch = event.touches[0];
  return {
    x: Math.max(0, Math.min(1, (touch.clientX - rect.left) / rect.width)),
    y: Math.max(0, Math.min(1, (touch.clientY - rect.top) / rect.height)),
  };
}

function connect() {
  if (ws) {
    ws.close();
  }

  if (!window.location.host) {
    updateStatus('Open this page from a server');
    return;
  }

  const url = `ws://${window.location.host}`;
  ws = new WebSocket(url);

  ws.addEventListener('open', () => {
    updateStatus('Connected');
    ws.send(JSON.stringify({ type: 'register', role: 'phone' }));
  });

  ws.addEventListener('message', (event) => {
    const data = JSON.parse(event.data);
    if (data.type === 'registered') {
      updateStatus('Ready to draw');
    }
  });

  ws.addEventListener('close', () => {
    updateStatus('Disconnected');
  });

  ws.addEventListener('error', () => {
    updateStatus('Connection failed');
  });
}

function sendPhoneEvent(type, point) {
  if (!ws || ws.readyState !== WebSocket.OPEN) {
    updateStatus('Not connected');
    return;
  }
  ws.send(JSON.stringify({ type, ...point }));
}

connectBtn.addEventListener('click', connect);

touchArea.addEventListener('touchstart', (event) => {
  event.preventDefault();
  const pos = normalizeTouch(event);
  drawing = true;
  sendPhoneEvent('phoneDown', pos);
});

touchArea.addEventListener('touchmove', (event) => {
  event.preventDefault();
  if (!drawing) return;
  const pos = normalizeTouch(event);
  sendPhoneEvent('phoneMove', pos);
});

touchArea.addEventListener('touchend', (event) => {
  event.preventDefault();
  drawing = false;
  sendPhoneEvent('phoneUp', { x: 0, y: 0 });
});

window.addEventListener('load', connect);
