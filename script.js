const canvas = document.getElementById('drawCanvas');
const ctx = canvas.getContext('2d');
const colorPicker = document.getElementById('colorPicker');
const sizePicker = document.getElementById('sizePicker');
const eraserBtn = document.getElementById('eraserBtn');
const clearBtn = document.getElementById('clearBtn');
const saveBtn = document.getElementById('saveBtn');
const phoneStatusLabel = document.getElementById('phoneStatus');
const phoneTip = document.getElementById('phoneTip');

let drawing = false;
let erasing = false;
let phoneDrawing = false;
let lastX = 0;
let lastY = 0;
let ws = null;

function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  canvas.width = rect.width * window.devicePixelRatio;
  canvas.height = rect.height * window.devicePixelRatio;
  canvas.style.width = rect.width + 'px';
  canvas.style.height = rect.height + 'px';
  ctx.setTransform(window.devicePixelRatio, 0, 0, window.devicePixelRatio, 0, 0);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = colorPicker.value;
  ctx.lineWidth = sizePicker.value;
  ctx.putImageData(imageData, 0, 0);
}

function getPointerPosition(event) {
  const rect = canvas.getBoundingClientRect();
  const x = (event.clientX - rect.left);
  const y = (event.clientY - rect.top);
  return { x, y };
}

function startDrawing(event) {
  drawing = true;
  const pos = getPointerPosition(event);
  lastX = pos.x;
  lastY = pos.y;
}

function stopDrawing() {
  drawing = false;
}

function draw(event) {
  if (!drawing) return;
  const pos = getPointerPosition(event);
  ctx.strokeStyle = erasing ? '#ffffff' : colorPicker.value;
  ctx.lineWidth = sizePicker.value;
  ctx.beginPath();
  ctx.moveTo(lastX, lastY);
  ctx.lineTo(pos.x, pos.y);
  ctx.stroke();
  lastX = pos.x;
  lastY = pos.y;
}

canvas.addEventListener('mousedown', startDrawing);
canvas.addEventListener('mousemove', draw);
canvas.addEventListener('mouseup', stopDrawing);
canvas.addEventListener('mouseleave', stopDrawing);

canvas.addEventListener('touchstart', (event) => {
  event.preventDefault();
  startDrawing(event.touches[0]);
});
canvas.addEventListener('touchmove', (event) => {
  event.preventDefault();
  draw(event.touches[0]);
});
canvas.addEventListener('touchend', (event) => {
  event.preventDefault();
  stopDrawing();
});

eraserBtn.addEventListener('click', () => {
  erasing = !erasing;
  eraserBtn.textContent = erasing ? 'Drawing' : 'Eraser';
});

clearBtn.addEventListener('click', () => {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
});

saveBtn.addEventListener('click', () => {
  const link = document.createElement('a');
  link.download = 'drawing.png';
  link.href = canvas.toDataURL('image/png');
  link.click();
});

function updatePhoneStatus(status, connected) {
  phoneStatusLabel.textContent = `Phone status: ${status}`;
  if (connected) {
    phoneTip.textContent = 'Phone is connected. Touch the phone screen to draw.';
  } else {
    phoneTip.textContent = 'Open mobile.html on your phone after starting the server.';
  }
}

function setupWebSocket() {
  if (!window.location.host || window.location.protocol === 'file:') {
    updatePhoneStatus('server required', false);
    return;
  }

  const url = `ws://${window.location.host}`;
  ws = new WebSocket(url);

  ws.addEventListener('open', () => {
    ws.send(JSON.stringify({ type: 'register', role: 'laptop' }));
    updatePhoneStatus('connected to server', false);
  });

  ws.addEventListener('message', (event) => {
    const data = JSON.parse(event.data);
    if (data.type === 'phoneConnected') {
      updatePhoneStatus('phone connected', true);
    }
    if (data.type === 'phoneDisconnected') {
      updatePhoneStatus('phone disconnected', false);
    }
    if (data.type === 'phoneDown') {
      phoneDrawing = true;
      const pos = getCanvasPosition(data);
      lastX = pos.x;
      lastY = pos.y;
    }
    if (data.type === 'phoneMove') {
      if (!phoneDrawing) return;
      const pos = getCanvasPosition(data);
      drawPhoneLine(pos.x, pos.y);
    }
    if (data.type === 'phoneUp') {
      phoneDrawing = false;
    }
  });

  ws.addEventListener('close', () => {
    updatePhoneStatus('server disconnected', false);
  });

  ws.addEventListener('error', () => {
    updatePhoneStatus('server connection failed', false);
  });
}

function getCanvasPosition(data) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: data.x * rect.width,
    y: data.y * rect.height,
  };
}

function drawPhoneLine(x, y) {
  ctx.strokeStyle = erasing ? '#ffffff' : colorPicker.value;
  ctx.lineWidth = sizePicker.value;
  ctx.beginPath();
  ctx.moveTo(lastX, lastY);
  ctx.lineTo(x, y);
  ctx.stroke();
  lastX = x;
  lastY = y;
}

window.addEventListener('resize', resizeCanvas);
window.addEventListener('load', () => {
  resizeCanvas();
  setupWebSocket();
});
