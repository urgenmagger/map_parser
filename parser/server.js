const http = require('http');
const { spawn } = require('child_process');

const PORT = process.env.PORT || 3000;
const SCRIPT = '/var/www/parser/yandex-reviews-probe.js';

const server = http.createServer((req, res) => {
  if (req.method !== 'POST') {
    res.writeHead(405);
    res.end(JSON.stringify({ success: false, error: 'Method not allowed' }));
    return;
  }

  let body = '';
  req.on('data', (chunk) => { body += chunk; });
  req.on('end', () => {
    let url;
    try {
      url = JSON.parse(body).url;
    } catch {
      res.writeHead(400);
      res.end(JSON.stringify({ success: false, error: 'Invalid JSON' }));
      return;
    }

    if (!url) {
      res.writeHead(400);
      res.end(JSON.stringify({ success: false, error: 'url is required' }));
      return;
    }

    const proc = spawn('node', [SCRIPT, url], {
      env: { ...process.env, PUPPETEER_EXECUTABLE_PATH: '/usr/bin/chromium-browser' },
      timeout: 300_000,
    });

    let stdout = '';
    let stderr = '';

    proc.stdout.on('data', (d) => { stdout += d; });
    proc.stderr.on('data', (d) => { stderr += d; });

    proc.on('close', (code) => {
      if (code !== 0) {
        res.writeHead(500);
        res.end(JSON.stringify({ success: false, error: stderr || 'Parser process failed' }));
        return;
      }

      try {
        const data = JSON.parse(stdout);
        res.writeHead(data.success ? 200 : 422);
        res.end(JSON.stringify(data));
      } catch {
        res.writeHead(500);
        res.end(JSON.stringify({ success: false, error: 'Parser returned invalid JSON' }));
      }
    });

    proc.on('error', (err) => {
      res.writeHead(500);
      res.end(JSON.stringify({ success: false, error: err.message }));
    });
  });
});

server.listen(PORT, () => {
  console.log(`Parser server listening on port ${PORT}`);
});
