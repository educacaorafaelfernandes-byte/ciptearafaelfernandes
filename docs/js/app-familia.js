import { api, configurado } from './firebase-init.js';
import { iniciarAuth } from './auth-ui.js';
import { montarWizard } from './wizard.js';
import { baixarPdf, baixarImagemDigital } from './pdf.js';
import { $, esc, br, quando, pill, frente, verso, digital, erroAmigavel, aviso } from './comum.js';

const VIEWS = ['pedir', 'meus'];
let logado = false, cache = [];

function view() {
  let v = location.hash.replace('#', ''); if (!VIEWS.includes(v)) v = 'pedir';
  VIEWS.forEach(x => $('v-' + x).classList.toggle('hidden', !logado || x !== v));
  document.querySelectorAll('#tabs a[data-v]').forEach(a => { if (a.dataset.v === v) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  if (logado && v === 'meus') carregarMeus();
}

function novoPedido(pedido) {
  $('fim').classList.add('hidden'); $('wizard').classList.remove('hidden');
  montarWizard($('wizard'), {
    api, modo: 'online', pedido,
    aoConcluir: (protocolo) => {
      $('wizard').classList.add('hidden');
      $('fim').classList.remove('hidden');
      $('fim').innerHTML = `<div class="pill ok">Recebido</div><div class="big">Pedido enviado</div><p>Protocolo <b>${esc(protocolo)}</b>. Acompanhe o andamento em Meus pedidos.</p>
        <ol class="tl" style="max-width:460px;margin:18px auto;text-align:left"><li><div><b>Triagem dos documentos</b><span>A equipe confere se tudo está legível.</span></div></li><li><div><b>Análise técnica do laudo</b><span>Um profissional de saúde confere CID e identificação do médico.</span></div></li><li><div><b>Aprovação e emissão</b><span>A carteira aparece em Meus pedidos para salvar e imprimir.</span></div></li></ol>
        <div class="row" style="justify-content:center"><a class="btn pri" href="#meus">Ver meus pedidos</a><button class="btn" type="button" id="outro">Fazer outro pedido</button></div>`;
      $('outro').onclick = () => novoPedido();
      scrollTo(0, 0);
    }
  });
}

async function carregarMeus() {
  const M = $('meus');
  M.innerHTML = '<p class="carregando">Carregando...</p>';
  try { cache = await api.listarMeus(); } catch (e) { M.innerHTML = `<div class="msg bad">${esc(erroAmigavel(e))}</div>`; return; }
  if (!cache.length) { M.innerHTML = '<div class="box"><p>Você ainda não fez nenhum pedido.</p><a class="btn pri" href="#pedir">Pedir a carteira</a></div>'; return; }
  M.innerHTML = cache.map(p => {
    let extra = '';
    if (p.status === 'pendencia') extra = `<div class="msg bad">A equipe pediu uma correção: ${esc(p.pendencia)}</div><div class="row" style="margin-top:10px"><button class="btn pri" type="button" data-corrigir="${p.id}">Corrigir e reenviar</button></div>`;
    if (p.status === 'rascunho') extra = `<p class="note">O envio não foi concluído.</p><div class="row"><button class="btn pri" type="button" data-corrigir="${p.id}">Continuar o envio</button></div>`;
    if (p.status === 'indeferido') extra = `<div class="msg bad">Parecer da equipe técnica: ${esc(p.parecer)}</div>`;
    if (p.status === 'cancelada') extra = `<div class="msg bad">Carteira cancelada: ${esc(p.motivo)}</div>`;
    if (p.status === 'emitida') extra = `<div class="row" style="margin-top:10px"><button class="btn pri" type="button" data-ver="${p.id}">Ver a carteira</button></div><div id="cart-${p.id}"></div>`;
    return `<div class="box"><div class="minha"><img alt="" src="${esc(p.foto)}"><div><div class="row" style="justify-content:space-between"><h3 style="font-size:20px">${esc(p.pessoa.nome)}</h3>${pill(p.status)}</div><p class="note">Protocolo ${esc(p.protocolo)} · enviado em ${esc(quando(p.criadoEm))}${p.carteira ? ' · carteira ' + esc(p.carteira.numero) + ', válida até ' + esc(br(p.carteira.validade)) : ''}</p>${extra}</div></div></div>`;
  }).join('');
}

document.addEventListener('click', e => {
  const c = e.target.closest('[data-corrigir]');
  if (c) { const p = cache.find(x => x.id === c.dataset.corrigir); location.hash = 'pedir'; novoPedido(p); return; }
  const v = e.target.closest('[data-ver]');
  if (v) {
    const p = cache.find(x => x.id === v.dataset.ver), alvo = $('cart-' + p.id);
    if (alvo.innerHTML) { alvo.innerHTML = ''; return; }
    alvo.innerHTML = `<div class="stage" style="margin-top:16px"><div class="faces">${frente(p)}${verso(p)}</div><div>${digital(p)}</div></div><div class="row no-print" style="margin-top:14px"><button class="btn pri" type="button" data-pdf="${p.id}">Baixar PDF para imprimir</button><button class="btn" type="button" data-png="${p.id}">Baixar carteira digital</button><button class="btn" type="button" data-imprimir="${p.id}">Imprimir</button></div><p class="note no-print">O PDF traz frente e verso em tamanho real numa folha A4: imprima em 100%, recorte, cole e plastifique. A carteira digital é uma imagem para guardar no celular e mostrar quando pedirem.</p>`;
    return;
  }
  const bx = e.target.closest('[data-pdf],[data-png]');
  if (bx) {
    const id = bx.dataset.pdf || bx.dataset.png, p = cache.find(x => x.id === id), txt = bx.textContent;
    bx.disabled = true; bx.textContent = 'Gerando...';
    (bx.dataset.pdf ? baixarPdf(p) : baixarImagemDigital(p))
      .catch(er => { aviso('Não foi possível gerar o arquivo. ' + erroAmigavel(er)); })
      .finally(() => { bx.disabled = false; bx.textContent = txt; });
    return;
  }
  const im = e.target.closest('[data-imprimir]');
  if (im) {
    document.querySelectorAll('.imprimir-este').forEach(x => x.classList.remove('imprimir-este'));
    const box = $('cart-' + im.dataset.imprimir).closest('.box'); if (box) box.classList.add('imprimir-este');
    document.body.classList.add('so-um'); window.print(); document.body.classList.remove('so-um');
  }
});

addEventListener('hashchange', view);
iniciarAuth({
  pedirNome: true,
  aoEntrar: () => { logado = true; if (!$('wizard').innerHTML) novoPedido(); view(); },
  aoSair: () => { logado = false; view(); }
});
if (!configurado) view();
