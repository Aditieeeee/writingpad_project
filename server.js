const http = require('http');
const fs = require('fs');
const path = require('path');
const WebSocket = require('ws');

const port = process.env.PORT || 3000;
const root = path.join(__dirname);

const server = http.createServer((req, res) => {
  const requestPath = req.url.split('?')[0];
  let filePath = requestPath === '/' ? '/index.html' : requestPath;
  filePath = path.join(root, path.normalize(filePath));

  if (!filePath.startsWith(root)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }

  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404);
      return res.end('Not found');
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = {
      '.html': 'text/html',
      '.css': 'text/css',
      '.js': 'application/javascript',
    }[ext] || 'application/octet-stream';

    res.writeHead(200, { 'Content-Type': contentType });
    fs.createReadStream(filePath).pipe(res);
  });
});

const wss = new WebSocket.Server({ server });
let laptopSocket = null;
const phoneSockets = new Set();

function safeSend(socket, data) {
  if (socket && socket.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify(data));
  }
}

wss.on('connection', (ws) => {
  ws.role = null;

  ws.on('message', (message) => {
    let data;
    try {
      data = JSON.parse(message.toString());
    } catch (error) {
      return;
    }

    if (data.type === 'register') {
      ws.role = data.role;
      if (ws.role === 'laptop') {
        laptopSocket = ws;
        safeSend(ws, { type: 'serverReady' });
      }
      if (ws.role === 'phone') {
        phoneSockets.add(ws);
        safeSend(ws, { type: 'registered' });
        safeSend(laptopSocket, { type: 'phoneConnected' });
      }
      return;
    }

    if (ws.role === 'phone') {
      safeSend(laptopSocket, data);
    }
  });

  ws.on('close', () => {
    if (ws.role === 'phone') {
      phoneSockets.delete(ws);
      safeSend(laptopSocket, { type: 'phoneDisconnected' });
    }
    if (ws.role === 'laptop' && laptopSocket === ws) {
      laptopSocket = null;
    }
  });
});

server.listen(port, () => {
  console.log(`Server running at http://localhost:${port}`);
});
