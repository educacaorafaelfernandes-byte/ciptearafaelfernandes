// Teste ponta a ponta das telas no jsdom, contra os emuladores de Auth e Firestore.
const { JSDOM } = require('/tmp/test/node_modules/jsdom');
const BASE = 'http://127.0.0.1:5050/';
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ok = 0, falhas = 0;
const chk = (c, m) => { if (c) { ok++; console.log('OK   ' + m); } else { falhas++; console.log('FALHA ' + m); } };
async function abrir(pag) {
  const erros = [];
  const dom = await JSDOM.fromURL(BASE + pag, {
    runScripts: 'dangerously', resources: 'usable', pretendToBeVisual: true,
    beforeParse(w) {
      w.fetch = (...a) => fetch(...a); w.Headers = Headers; w.Request = Request; w.Response = Response;
      Object.defineProperty(w, 'crypto', { value: require('crypto').webcrypto });
      w.scrollTo = () => {}; w.Element.prototype.scrollIntoView = function () {}; w.print = () => {}; w.confirm = () => true;
      w.HTMLCanvasElement.prototype.getContext = () => ({ drawImage() {}, getImageData: (x, y, W, H) => ({ data: new Uint8ClampedArray(W * H * 4).fill(240) }) });
      w.HTMLCanvasElement.prototype.toDataURL = () => 'data:image/jpeg;base64,' + 'Q'.repeat(3000);
      w.Image = class { set src(v) { this._s = v; this.width = 300; this.height = 400; setTimeout(() => this.onload && this.onload(), 5); } get src() { return this._s; } };
      w.URL.createObjectURL = () => 'blob:teste';
      w.addEventListener('error', e => erros.push(e.message));
    }
  });
  dom.erros = erros;
  return dom;
}
const esperar = async (fn, ms = 15000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { try { const r = fn(); if (r) return r; } catch (e) {} await sleep(150); } return null; };
const val = (w, id, v) => { const e = w.document.getElementById(id); e.value = v; e.dispatchEvent(new w.Event('input', { bubbles: true })); e.dispatchEvent(new w.Event('change', { bubbles: true })); };
const clicar = (w, el) => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
const arquivo = (w, el, nome, tipo, conteudo) => { const f = new w.File([conteudo], nome, { type: tipo }); Object.defineProperty(el, 'files', { value: [f], configurable: true }); el.dispatchEvent(new w.Event('change', { bubbles: true })); };
async function verificarEmail(email) {
  const r = await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/projects/demo-ciptea/accounts:query', { method: 'POST', headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }, body: JSON.stringify({ returnUserInfo: true }) });
  const u = (await r.json()).userInfo.find(x => x.email === email);
  await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/projects/demo-ciptea/accounts:update', { method: 'POST', headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }, body: JSON.stringify({ localId: u.localId, emailVerified: true }) });
  return u.localId;
}
async function perfil(uid, p) {
  const nome = `projects/demo-ciptea/databases/(default)/documents/usuarios/${uid}`;
  const r = await fetch(`http://127.0.0.1:8080/v1/${nome}?updateMask.fieldPaths=perfil`, { method: 'PATCH', headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }, body: JSON.stringify({ fields: { perfil: { stringValue: p } } }) });
  if (!r.ok) throw new Error(await r.text());
}
async function contaNova(pag, nome, email) {
  const dom = await abrir(pag); const w = dom.window, $ = i => w.document.getElementById(i);
  await esperar(() => !$('auth').classList.contains('hidden'));
  clicar(w, $('a-t2')); val(w, 'a-nome', nome); val(w, 'a-email', email); val(w, 'a-senha', 'senha-teste-123'); clicar(w, $('a-ok'));
  await esperar(() => !$('verif').classList.contains('hidden'));
  const uid = await verificarEmail(email);
  clicar(w, $('v-ja'));
  return { dom, w, $, uid };
}

(async () => {
  await fetch('http://127.0.0.1:8080/emulator/v1/projects/demo-ciptea/databases/(default)/documents', { method: 'DELETE' });
  await fetch('http://127.0.0.1:9099/emulator/v1/projects/demo-ciptea/accounts', { method: 'DELETE' });
  // família
  const F1 = await contaNova('index.html?emulador', 'Juliana Freitas Costa', 'juliana@exemplo.com');
  let { w, $ } = F1;
  chk(await esperar(() => !w.document.getElementById('v-pedir').classList.contains('hidden') && $('wizard').querySelector('.stepper li')), 'família entra e vê o pedido em etapas');
  const nx = () => clicar(w, $('wizard').querySelector('[data-w="next"]'));
  const passo = () => [...w.document.querySelectorAll('.pstep')].find(x => !x.classList.contains('hidden'))?.dataset.s;
  nx(); chk(passo() === '1', 'etapa 1');
  nx(); chk(/Preencha/.test($('wizard').querySelector('[data-w="res"]').textContent), 'bloqueia campos vazios');
  [['p-nome', 'Sofia Valentina Freitas'], ['p-nasc', '2020-09-12'], ['p-local', 'Pau dos Ferros/RN'], ['p-mae', 'Juliana Freitas Costa'], ['p-rg', 'Certidão 000000'], ['p-cpf', '000.666.555-88'], ['p-tel', '(84) 90000-0808'], ['p-end', 'Rua Projetada D, 30, Centro, Rafael Fernandes/RN']].forEach(([i, v]) => val(w, i, v));
  nx(); chk(passo() === '2', 'etapa 2');
  [['r-nome', 'Juliana Freitas Costa'], ['r-par', 'Mãe'], ['r-doc', 'RG 0.001'], ['r-tel', '(84) 90000-0808']].forEach(([i, v]) => val(w, i, v));
  nx(); chk(passo() === '3', 'etapa 3');
  arquivo(w, $('wizard').querySelector('[data-w="foto"]'), 'foto.jpg', 'image/jpeg', 'x');
  for (const [t, n, m] of [['laudo', 'laudo.pdf', 'application/pdf'], ['docpessoa', 'certidao.pdf', 'application/pdf'], ['docresp', 'rg.pdf', 'application/pdf'], ['residencia', 'conta.pdf', 'application/pdf']]) { arquivo(w, $('wizard').querySelector(`[data-doc="${t}"]`), n, m, '%PDF-1.4 teste ' + t); await sleep(120); }
  await esperar(() => $('wizard').querySelectorAll('.pill.ok').length === 4);
  chk($('wizard').querySelectorAll('.pill.ok').length === 4 && $('wizard').querySelector('[data-w="fotoprev"] img'), 'foto e 4 documentos anexados');
  nx(); chk(passo() === '4' && /Sofia Valentina Freitas/.test($('wizard').querySelector('[data-w="rev"]').textContent), 'revisão');
  const ci = $('wizard').querySelector('[data-w="ciente"]'); ci.checked = true; ci.dispatchEvent(new w.Event('change', { bubbles: true }));
  nx();
  const fim = await esperar(() => !$('fim').classList.contains('hidden') && $('fim').textContent);
  const protocolo = (fim || '').match(/\d{4}-[0-9A-Z]{6}/)?.[0];
  chk(!!protocolo, 'pedido enviado com protocolo ' + protocolo + ($('wizard').querySelector('[data-w="res"]')?.textContent || ''));
  w.location.hash = 'meus';
  chk(await esperar(() => /Em triagem/.test($('meus').textContent)), 'Meus pedidos mostra em triagem');
  chk(F1.dom.erros.length === 0, 'sem erros na página da família ' + F1.dom.erros.join(' | '));

  // servidores
  const D = await contaNova('painel.html?emulador', 'Carlos Medeiros', 'carlos@exemplo.gov');
  chk(await esperar(() => !D.$('espera').classList.contains('hidden')), 'servidor novo fica aguardando liberação');
  await perfil(D.uid, 'dirigente');
  clicar(D.w, D.$('e-rec'));
  chk(await esperar(() => D.$('lista').querySelector('[data-p]')), 'dirigente vê a lista de pedidos');
  const A = await contaNova('painel.html?emulador', 'Marta Alves', 'marta@exemplo.gov');
  await esperar(() => !A.$('espera').classList.contains('hidden'));
  D.w.location.hash = 'equipe';
  const sel = await esperar(() => D.$('equipe').querySelector(`select[data-uid="${A.uid}"]`));
  chk(!!sel, 'dirigente vê a nova servidora na equipe');
  sel.value = 'atendente'; sel.dispatchEvent(new D.w.Event('change', { bubbles: true }));
  await sleep(1500);
  clicar(A.w, A.$('e-rec'));
  const itemA = await esperar(() => A.$('lista').querySelector('[data-p]'));
  chk(!!itemA, 'atendente liberada vê os pedidos');
  clicar(A.w, itemA);
  chk(await esperar(() => /Acesso restrito/.test(A.$('docs').textContent)), 'atendente não abre o laudo');
  A.$('motivo') && (A.$('motivo').value = '');
  clicar(A.w, await esperar(() => A.$('det').querySelector('[data-a="conferir"]')));
  chk(await esperar(() => /Em análise técnica/.test(A.$('det').textContent)), 'atendente envia à análise');
  // dirigente faz análise e emissão
  D.w.location.hash = 'pedidos'; clicar(D.w, D.$('recarregar'));
  const itemD = await esperar(() => D.$('lista').querySelector('[data-p]')); clicar(D.w, itemD);
  const abrirL = await esperar(() => D.$('docs').querySelector('[data-arq]') && [...D.$('docs').querySelectorAll('.doc')].find(x => /Laudo/.test(x.textContent))?.querySelector('[data-arq]'));
  clicar(D.w, abrirL);
  chk(await esperar(() => /Abrir o PDF/.test(D.$('docview').textContent)), 'dirigente abre o laudo');
  await esperar(() => D.$('motivo')); D.$('motivo').value = 'Laudo com CID F84.0, CRM e assinatura conferidos.';
  clicar(D.w, D.$('det').querySelector('[data-a="apto"]'));
  chk(await esperar(() => /Aguardando aprovação/.test(D.$('det').textContent)), 'parecer apto registrado');
  clicar(D.w, await esperar(() => D.$('det').querySelector('[data-a="emitir"]')));
  const num = await esperar(() => (D.$('det').textContent.match(/RN-RFE-\d{4}-00001/) || [])[0]);
  chk(!!num, 'carteira emitida ' + num);
  chk(await esperar(() => /Laudo visualizado/.test(D.$('plog').textContent) && /Carteira emitida/.test(D.$('plog').textContent)), 'auditoria do pedido mostra laudo aberto e emissão');
  clicar(D.w, D.$('det').querySelector('[data-a="ver"]'));
  chk(await esperar(() => D.$('faces').querySelectorAll('.card').length === 2 && D.$('faces').querySelector('.qr svg')), 'carteira frente e verso com QR');
  const href = D.$('faces').querySelector('a.qr').getAttribute('href');
  chk(/verificar\.html\?c=[0-9A-Z]{26}$/.test(href), 'QR aponta para a verificação');
  chk(D.dom.erros.length === 0 && A.dom.erros.length === 0, 'sem erros no painel ' + D.dom.erros.concat(A.dom.erros).join(' | '));
  // verificação pública
  const V = await abrir(href.replace(BASE, '') + '&emulador');
  chk(await esperar(() => /Carteira válida/.test(V.window.document.getElementById('ver').textContent)), 'verificação pública mostra válida');
  const vt = V.window.document.getElementById('ver').textContent;
  chk(!/000\.666/.test(vt) && !/F84/.test(vt) && /Sofia V\. Freitas/.test(vt), 'verificação sem CPF nem CID e com nome abreviado');
  const V2 = await abrir('verificar.html?c=ZZZZZZZZZZZZZZZZZZZZZZZZZZ&emulador');
  chk(await esperar(() => /não encontrada/.test(V2.window.document.getElementById('ver').textContent)), 'código inexistente');
  // família vê a carteira
  F1.w.location.hash = 'pedir'; F1.w.location.hash = 'meus';
  const vb = await esperar(() => F1.$('meus').querySelector('[data-ver]'));
  clicar(F1.w, vb);
  chk(await esperar(() => F1.$('meus').querySelectorAll('.card').length === 2), 'família vê a carteira emitida');
  console.log(`\n${ok} passaram, ${falhas} falharam`);
  process.exit(falhas ? 1 : 0);
})().catch(e => { console.log('ERRO', e); process.exit(1); });
