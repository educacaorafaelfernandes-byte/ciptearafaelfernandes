export const sleep = ms => new Promise(r => setTimeout(r, ms));
export const esperar = async (fn, ms = 20000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { try { const r = fn(); if (r) return r; } catch (e) {} await sleep(150); } return null; };
export function ferramentas(w) {
  const val = (id, v) => { const e = w.document.getElementById(id); e.value = v; e.dispatchEvent(new w.Event('input', { bubbles: true })); e.dispatchEvent(new w.Event('change', { bubbles: true })); };
  const clicar = el => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  const arquivo = (el, nome, tipo, conteudo) => { const f = new w.File([conteudo], nome, { type: tipo }); Object.defineProperty(el, 'files', { value: [f], configurable: true }); el.dispatchEvent(new w.Event('change', { bubbles: true })); };
  return { val, clicar, arquivo };
}
const H = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' };
export async function verificarEmail(email) {
  const r = await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/projects/demo-ciptea/accounts:query', { method: 'POST', headers: H, body: JSON.stringify({ returnUserInfo: true }) });
  const u = (await r.json()).userInfo.find(x => x.email === email);
  await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/projects/demo-ciptea/accounts:update', { method: 'POST', headers: H, body: JSON.stringify({ localId: u.localId, emailVerified: true }) });
  return u.localId;
}
export async function perfil(uid, p) {
  const n = `projects/demo-ciptea/databases/(default)/documents/usuarios/${uid}`;
  const r = await fetch(`http://127.0.0.1:8080/v1/${n}?updateMask.fieldPaths=perfil`, { method: 'PATCH', headers: H, body: JSON.stringify({ fields: { perfil: { stringValue: p } } }) });
  if (!r.ok) throw new Error(await r.text());
}
export async function entrarOuCriar({ w, $ }, nome, email, criar) {
  const { val, clicar } = ferramentas(w);
  await esperar(() => !$('auth').classList.contains('hidden'));
  if (criar) { clicar($('a-t2')); val('a-nome', nome); }
  val('a-email', email); val('a-senha', 'senha-teste-123'); clicar($('a-ok'));
  if (criar) { await esperar(() => !$('verif').classList.contains('hidden')); const uid = await verificarEmail(email); clicar($('v-ja')); return uid; }
}
export function placar() { const L = []; return { chk: (c, m) => { L.push([!!c, m]); console.log((c ? 'OK   ' : 'FALHA ') + m); }, lista: L }; }
