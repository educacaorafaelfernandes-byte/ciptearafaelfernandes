import { esperar, placar } from './h.mjs';
export default async ({ w, $, erros }) => {
  const { chk, lista } = placar();
  const ok = await esperar(() => /Carteira válida|não encontrada/.test($('ver').textContent));
  const t = $('ver').textContent;
  chk(/Carteira válida/.test(t), 'verificação pública mostra válida, sem login');
  chk(/Sofia V\. Freitas/.test(t) && !/000\.666/.test(t) && !/F84/.test(t) && !/Rua Projetada/.test(t), 'mostra nome abreviado, sem CPF, CID ou endereço');
  chk(!erros.length, 'sem erros ' + erros.join(' | '));
  return { lista };
};
