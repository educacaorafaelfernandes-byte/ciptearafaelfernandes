import { api, configurado } from './firebase-init.js';
import { $, esc, br, hoje, erroAmigavel } from './comum.js';

const COR = { valida: '#1f6b2a', vencida: '#a86a00', cancelada: '#b3261e', substituida: '#a86a00', nada: '#5d7378' };
const cab = '<div class="vh"><div class="brasao"><img alt="Brasão de Rafael Fernandes" src="img/brasao.png"></div><div><b>Verificação de autenticidade</b><span>CIPTEA · Secretaria Municipal de Saúde de Rafael Fernandes/RN</span></div></div><div class="stripe" style="height:4px"></div>';
async function verificar(cod) {
  const t = String(cod || '').toUpperCase().replace(/[^0-9A-Z]/g, '');
  if (!t) return;
  $('vcod').value = t;
  const V = $('ver'); V.innerHTML = cab + '<p class="carregando" style="padding:20px">Consultando...</p>';
  let v = null;
  try { v = t.length === 26 ? await api.verificar(t) : null; } catch (e) { V.innerHTML = cab + `<div class="vf">${esc(erroAmigavel(e))}</div>`; return; }
  let st, sit, corpo = '';
  if (!v) { sit = 'nada'; st = 'Carteira não encontrada'; corpo = '<p style="padding:0 20px 20px;margin:0">Este código não corresponde a nenhuma carteira emitida por Rafael Fernandes. Pode ser um documento falso ou um código digitado errado.</p>'; }
  else {
    sit = v.situacao === 'valida' && v.validade < hoje() ? 'vencida' : v.situacao;
    st = { valida: 'Carteira válida', vencida: 'Carteira vencida', cancelada: 'Carteira cancelada', substituida: 'QR substituído' }[sit] || 'Situação desconhecida';
    corpo = sit === 'substituida' ? `<p style="padding:0 20px 20px;margin:0">A carteira ${esc(v.numero)} foi renovada e este QR deixou de valer. Peça para ver a carteira atual.</p>`
      : `<div class="vb"><div class="ph"><img alt="Foto" src="${esc(v.foto)}"></div><dl><dt>Nome</dt><dd>${esc(v.nome)}</dd><dt>Número</dt><dd>${esc(v.numero)}</dd><dt>Validade</dt><dd>${esc(br(v.validade))}</dd><dt>Órgão emissor</dt><dd>${esc(v.emissor)}</dd></dl></div>`;
  }
  const ic = { valida: '✓', vencida: '!', cancelada: '×', substituida: '!', nada: '?' }[sit] || '?';
  V.innerHTML = cab + `<div class="vs" style="color:${COR[sit] || COR.nada}"><i style="background:${COR[sit] || COR.nada}">${ic}</i>${esc(st)}</div>${corpo}<div class="vf">Compare a foto com a pessoa. Esta página não mostra diagnóstico, laudo, CPF nem endereço.</div>`;
}
if (!configurado) $('naoconf').classList.remove('hidden');
else {
  $('vgo').onclick = () => verificar($('vcod').value);
  $('vcod').addEventListener('keydown', e => { if (e.key === 'Enter') verificar($('vcod').value); });
  const c = new URLSearchParams(location.search).get('c');
  if (c) verificar(c);
}
