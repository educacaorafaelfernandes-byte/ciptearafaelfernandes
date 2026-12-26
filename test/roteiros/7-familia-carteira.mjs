import { esperar, ferramentas, entrarOuCriar, placar } from './h.mjs';
export default async ({ w, $, erros }) => {
  const { clicar } = ferramentas(w); const { chk, lista } = placar();
  await entrarOuCriar({ w, $ }, '', 'juliana@exemplo.com', false);
  w.location.hash = 'meus'; w.dispatchEvent(new w.HashChangeEvent('hashchange'));
  const b = await esperar(() => $('meus').querySelector('[data-ver]'));
  chk(!!b && /Emitida/.test($('meus').textContent), 'família vê o pedido emitido');
  clicar(b);
  chk(await esperar(() => $('meus').querySelectorAll('.card').length === 2 && $('meus').querySelector('.phone')), 'família vê a carteira impressa e digital');
  chk(!erros.length, 'sem erros ' + erros.join(' | '));
  return { lista };
};
