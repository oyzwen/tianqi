// 零依赖本地开发与预览服务器（支持 SPA 路径直达 + 可选和风天气 JWT / API KEY 本地代理）
const http = require('http');
const https = require('https');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const PORT = Number(process.env.PORT) || 3000;
const ROOT = __dirname;
const QW_HOST = (process.env.QW_HOST || '').replace(/^https?:\/\//, '').replace(/\/+$/, '');
const QW_KEY = (process.env.QW_KEY || '').trim();
const QW_DEVELOPER_ID = (process.env.QW_DEVELOPER_ID || '').trim();
const QW_PROJECT_ID = (process.env.QW_PROJECT_ID || '').trim();
const QW_KEY_ID = (process.env.QW_KEY_ID || '').trim();
const QW_PRIVATE_KEY_PATH = (process.env.QW_PRIVATE_KEY_PATH || '').trim();

let cachedPrivateKey = null;
let cachedJwt = '';
let cachedJwtExp = 0;

if (QW_PRIVATE_KEY_PATH && fs.existsSync(QW_PRIVATE_KEY_PATH)) {
  try {
    cachedPrivateKey = crypto.createPrivateKey(fs.readFileSync(QW_PRIVATE_KEY_PATH, 'utf8'));
  } catch (err) {
    console.warn('读取 Ed25519 私钥失败：', err.message);
  }
}

function base64Url(input) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function getQWeatherAuthHeader() {
  if (cachedPrivateKey && QW_DEVELOPER_ID && QW_PROJECT_ID && QW_KEY_ID) {
    const now = Math.floor(Date.now() / 1000);
    if (!cachedJwt || now >= cachedJwtExp - 120) {
      const header = base64Url(JSON.stringify({ alg: 'EdDSA', kid: QW_KEY_ID }));
      const payload = base64Url(
        JSON.stringify({ iss: QW_DEVELOPER_ID, sub: QW_PROJECT_ID, iat: now - 30, exp: now + 3600 })
      );
      const signingInput = `${header}.${payload}`;
      const signature = base64Url(crypto.sign(null, Buffer.from(signingInput), cachedPrivateKey));
      cachedJwt = `${signingInput}.${signature}`;
      cachedJwtExp = now + 3600;
    }
    return { Authorization: `Bearer ${cachedJwt}` };
  }
  if (QW_KEY) {
    return { 'X-QW-Api-Key': QW_KEY };
  }
  return null;
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp'
};

function proxyQWeather(req, res) {
  const authHeader = getQWeatherAuthHeader();
  if (!QW_HOST || !authHeader) {
    res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ code: '503', message: '本地未配置和风天气认证参数，已自动回退 Open-Meteo' }));
    return;
  }

  const upstreamPath = req.url.replace(/^\/api\/qweather/, '') || '/';
  const options = {
    hostname: QW_HOST,
    port: 443,
    path: upstreamPath,
    method: 'GET',
    headers: {
      ...authHeader,
      'Accept': 'application/json',
      'Accept-Encoding': 'identity'
    }
  };

  const proxyReq = https.request(options, (proxyRes) => {
    res.writeHead(proxyRes.statusCode || 502, {
      'Content-Type': proxyRes.headers['content-type'] || 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=600'
    });
    proxyRes.pipe(res);
  });

  proxyReq.on('error', () => {
    if (!res.headersSent) {
      res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ code: '502', message: '和风天气上游连接失败' }));
    }
  });
  proxyReq.end();
}

const server = http.createServer((req, res) => {
  if ((req.url || '').startsWith('/api/qweather/')) {
    proxyQWeather(req, res);
    return;
  }

  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  const safePath = path.normalize(urlPath).replace(/^(\.\.[/\\])+/, '');
  let filePath = path.join(ROOT, safePath === path.sep || safePath === '.' ? 'index.html' : safePath);

  if (!filePath.startsWith(ROOT) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(ROOT, 'index.html');
  }

  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
    'Cache-Control': 'no-cache'
  });
  fs.createReadStream(filePath).pipe(res);
});

server.listen(PORT, '127.0.0.1', () => {
  const mode =
    cachedPrivateKey && QW_DEVELOPER_ID && QW_PROJECT_ID && QW_KEY_ID
      ? `JWT (${QW_HOST})`
      : QW_KEY
        ? `API KEY (${QW_HOST})`
        : '';
  console.log(`趣云天气本地预览已启动：http://localhost:${PORT}`);
  console.log(
    QW_HOST && mode
      ? `已启用和风天气本地代理：${mode}`
      : '未配置和风天气认证参数，当前使用 Open-Meteo（国内采用中国国标 AQI 换算）'
  );
});
