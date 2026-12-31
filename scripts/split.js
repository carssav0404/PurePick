// Run from the PurePick folder: node scripts/split.js
// Tidies the current index.html
const fs = require('fs');
const file = 'public/index.html';
const backup = 'index.original.html';
const stop = (msg) => { console.error(msg + ' Nothing was changed.'); process.exit(1); };

if (fs.existsSync(backup)) stop(backup + ' already exists.');
const original = fs.readFileSync(file, 'utf8');
const css = original.match(/<style>([\s\S]*?)<\/style>/);
const js = original.match(/<script>([\s\S]*?)<\/script>/);
if (!css || !js) stop('Could not find <style> or <script>.');

let app = js[1];
const swap = (from, to) => {
  if (!from.test(app)) stop('Did not find ' + from + '.');
  app = app.replace(from, () => to);
};
swap(/^function api\(.*$/m, '// Backend calls live in api.js');
swap(/api\("\/api\/basket",\{items:S\.cart\}\)/, 'API.saveBasket(S.cart)');
swap(/api\("\/api\/basket"\)/, 'API.loadBasket()');
swap(/api\("\/api\/auth"\)/, 'API.me()');
swap(/api\("\/api\/products"\)/, 'API.products()');
swap(/location\.href="\/api\/login"/, 'API.login()');

const api = `// Every backend call the page makes. S is the page state from app.js.
function request(url, body) {
  const headers = { 'Content-Type': 'application/json' };
  if (S.token) headers.Authorization = 'Bearer ' + S.token;
  const options = { method: body ? 'POST' : 'GET', headers };
  if (body) options.body = JSON.stringify(body);
  return fetch(url, options).then((res) =>
    res.json().then((data) => {
      if (res.ok) return data;
      const error = new Error(data.error || 'Request failed');
      error.status = res.status;
      throw error;
    }));
}

const API = {
  products: () => request('/api/products'),
  me: () => request('/api/auth'),
  login: () => { location.href = '/api/login'; },
  loadBasket: () => request('/api/basket'),
  saveBasket: (items) => request('/api/basket', { items }),
};
`;

const html = original
  .replace(css[0], () => '<link rel="stylesheet" href="style.css">')
  .replace(js[0], () => '<script src="api.js"></script>\n<script src="app.js"></script>');

fs.writeFileSync(backup, original);
fs.writeFileSync('public/style.css', css[1].trim() + '\n');
fs.writeFileSync('public/app.js', app.trim() + '\n');
fs.writeFileSync('public/api.js', api);
fs.writeFileSync(file, html);
console.log('Done: index.html, style.css, app.js, api.js. Backup: ' + backup);