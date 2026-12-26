import { esperar, ferramentas, entrarOuCriar, placar } from './h.mjs';
export default async ({ w, $, erros }) => {
  const { clicar } = ferramentas(w); const { chk, lista } = placar();
  await entrarOuCriar({ w, $ }, '', 'marta@exemplo.gov', false);
  const it = await esperar(() => $('lista').querySelector('[data-p]')); clicar(it);
  clicar(await esperar(() => $('det').querySelector('[data-a="conferir"]')));
  chk(await esperar(() => /Em análise técnica/.test($('det').textContent)), 'atendente envia à análise técnica');
  chk(!$('det').querySelector('[data-a="apto"]'), 'atendente não vê o botão de parecer');
  chk(!erros.length, 'sem erros ' + erros.join(' | '));
  return { lista };
};
