// Carrega uma página do site em Node com jsdom, usando o SDK do Firebase para Node (gRPC) contra os emuladores.
// Uso: node test/pagina.mjs <pagina.html?query> <roteiro.mjs>
import { JSDOM } from '/tmp/test/node_modules/jsdom/lib/api.js';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const [, , pagina, roteiro] = process.argv;
const RAIZ = '/tmp/webnode/';
const html = readFileSync(RAIZ + pagina.split('?')[0], 'utf8').replace(/<script[^>]*src="js\/[^"]*"[^>]*><\/script>/g, '');
const dom = new JSDOM(html, { url: 'http://127.0.0.1:5050/' + pagina, pretendToBeVisual: true });
const w = dom.window;
w.scrollTo = () => {}; w.Element.prototype.scrollIntoView = function () {}; w.print = () => {}; w.confirm = () => true;
w.HTMLCanvasElement.prototype.getContext = () => ({ drawImage() {}, getImageData: (x, y, W, H) => ({ data: new Uint8ClampedArray(W * H * 4).fill(240) }) });
w.HTMLCanvasElement.prototype.toDataURL = () => 'data:image/jpeg;base64,' + 'Q'.repeat(3000);
w.Image = class { set src(v) { this._s = v; this.width = 300; this.height = 400; setTimeout(() => this.onload && this.onload(), 5); } get src() { return this._s; } };
w.qrcode = require('/tmp/dl/package/qrcode.js');
for (const k of ['window', 'document', 'location', 'localStorage', 'sessionStorage', 'HTMLElement', 'Event', 'MouseEvent', 'FileReader', 'Image', 'File', 'confirm', 'scrollTo', 'innerWidth', 'getComputedStyle'])
  try { Object.defineProperty(globalThis, k, { value: w[k], configurable: true, writable: true }); } catch (e) {}
globalThis.addEventListener = (...a) => w.addEventListener(...a);
globalThis.URL.createObjectURL = () => 'blob:teste';
const erros = [];
process.on('unhandledRejection', e => erros.push(String(e && e.message || e)));
const app = { 'index.html': 'app-familia.js', 'painel.html': 'app-painel.js', 'verificar.html': 'app-verificar.js' }[pagina.split('?')[0]];
await import(RAIZ + 'js/' + app);
const r = await import(roteiro);
const res = await r.default({ w, $: i => w.document.getElementById(i), erros });
console.log('RESULTADO ' + JSON.stringify(res || {}));
process.exit(0);
