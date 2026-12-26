import { api, auth, configurado } from './firebase-init.js';
import { iniciarAuth } from './auth-ui.js';
import { montarWizard } from './wizard.js';
import { baixarPdf, baixarImagemDigital } from './pdf.js';
import { $, esc, br, quando, idade, pill, ST, situacao, SIT, frente, verso, digital, aviso, erroAmigavel, dataUrlParaBlob } from './comum.js';

const NOMES = { atendente: 'Atendente', analista: 'Analista técnico', dirigente: 'Dirigente', encarregado: 'Encarregado de dados', pendente: 'Aguardando liberação', inativo: 'Inativo', familia: 'Família' };
const PERM = { balcao: ['atendente', 'dirigente'], equipe: ['dirigente'], auditoria: ['dirigente', 'encarregado'] };
const VIEWS = ['pedidos', 'carteira', 'balcao', 'equipe', 'auditoria'];
let eu = null, lista = [], sel = '', filtro = 'ativos', busca = '', cartao = null, modo = 'print', dirigente = '';

const pode = v => !PERM[v] || PERM[v].includes(eu?.perfil);

function view() {
  let v = location.hash.replace('#', ''); if (!VIEWS.includes(v) || !pode(v)) v = 'pedidos';
  if (v === 'carteira' && !cartao) v = 'pedidos';
  VIEWS.forEach(x => $('v-' + x).classList.toggle('hidden', !eu || x !== v));
  document.querySelectorAll('#tabs a[data-v]').forEach(a => { a.classList.toggle('hidden', !eu || !pode(a.dataset.perm || a.dataset.v)); if (a.dataset.v === v) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  $('tabs').classList.toggle('hidden', !eu);
  if (!eu) return;
  if (v === 'pedidos') renderLista();
  if (v === 'carteira') renderCarteira();
  if (v === 'balcao' && !$('wizard').innerHTML) novoBalcao();
  if (v === 'equipe') renderEquipe();
  if (v === 'auditoria') renderAuditoria();
}

async function carregar() {
  try { lista = await api.listarTodos(); } catch (e) { $('lista').innerHTML = `<div class="msg bad">${esc(erroAmigavel(e))}</div>`; return; }
  renderLista();
}
const ativos = p => !['emitida', 'cancelada', 'indeferido', 'rascunho'].includes(p.status);
function filtrados() {
  const b = busca.trim().toLowerCase();
  return lista.filter(p => (filtro === 'todos' || (filtro === 'ativos' ? ativos(p) : p.status === filtro)) && (!b || p.pessoa.nome.toLowerCase().includes(b) || p.protocolo.toLowerCase().includes(b)));
}
function renderLista() {
  const n = k => lista.filter(p => p.status === k).length;
  const chips = [['ativos', 'Em andamento', lista.filter(ativos).length], ...['triagem', 'pendencia', 'analise', 'aprovacao', 'emitida', 'indeferido', 'cancelada', 'rascunho'].map(k => [k, ST[k][0], n(k)]), ['todos', 'Todos', lista.length]];
  $('chips').innerHTML = chips.map(([k, l, q]) => `<button type="button" data-f="${k}" aria-pressed="${filtro === k}">${esc(l)}<b>${q}</b></button>`).join('');
  const L = filtrados();
  $('lista').innerHTML = L.length ? L.map(p => `<button type="button" class="item" data-p="${p.id}" aria-current="${p.id === sel}"><img alt="" src="${esc(p.foto)}"><span><b>${esc(p.pessoa.nome)}</b><small>Protocolo ${esc(p.protocolo)} · ${esc(quando(p.criadoEm))}${p.origem === 'balcao' ? ' · balcão' : ''}</small></span>${pill(p.status)}</button>`).join('') : '<p class="note">Nenhum pedido com esse filtro.</p>';
  if (sel) detalhe();
}

const T = (id, txt, cls) => `<button class="btn ${cls || ''}" type="button" data-a="${id}">${txt}</button>`;
const motivo = l => `<label class="f" style="margin-bottom:10px">${l}<textarea id="motivo" rows="3" maxlength="600"></textarea></label>`;
function acoes(p) {
  const r = eu.perfil, s = p.status, dir = r === 'dirigente';
  if (r === 'encarregado') return '<p class="note">Este perfil consulta a trilha de auditoria e atende pedidos dos titulares. Não altera pedidos.</p>';
  if ((r === 'atendente' || dir) && s === 'triagem') return motivo('O que a família precisa corrigir (só se for devolver)') + `<div class="row">${T('conferir', 'Documentos conferidos, enviar à análise', 'pri')}${T('devolver', 'Devolver com pendência')}</div>`;
  if ((r === 'analista' || dir) && s === 'analise') return motivo('Parecer técnico') + `<div class="row">${T('apto', 'Laudo apto', 'pri')}${T('inapto', 'Laudo não apto', 'danger')}</div>`;
  if (dir && s === 'aprovacao') return `<p>Ao aprovar, o sistema gera o número da carteira, a validade de 5 anos e o código de verificação do QR.</p><div class="row">${T('emitir', 'Aprovar e emitir carteira', 'gold')}</div>`;
  if (dir && s === 'emitida') return motivo('Motivo, se for cancelar') + `<div class="row">${T('ver', 'Ver carteira', 'pri')}${T('renovar', 'Renovar ou 2ª via (mesmo número)')}${T('cancelar', 'Cancelar carteira', 'danger')}</div>`;
  if (s === 'emitida' || (s === 'cancelada' && p.carteira)) return `<div class="row">${T('ver', s === 'cancelada' ? 'Ver carteira cancelada' : 'Ver carteira', 'pri')}</div>`;
  if (s === 'pendencia') return '<p class="note">Aguardando a família corrigir.</p>';
  const quem = { triagem: 'o atendente', analise: 'o analista técnico', aprovacao: 'o dirigente' }[s];
  return `<p class="note">Nenhuma ação para o seu perfil nesta etapa.${quem ? ' Quem age agora é ' + quem + '.' : ''}</p>`;
}
const ETAPAS = [['triagem', 'Triagem'], ['analise', 'Análise técnica'], ['aprovacao', 'Aprovação'], ['emitida', 'Emitida']];
const TIPOS = { laudo: 'Laudo médico', docpessoa: 'Documento da pessoa', docresp: 'Documento do responsável', residencia: 'Comprovante de residência' };

async function detalhe() {
  const p = lista.find(x => x.id === sel), D = $('det');
  if (!p) { D.innerHTML = '<p class="note">Selecione um pedido.</p>'; return; }
  const pe = p.pessoa, idx = ETAPAS.findIndex(e => e[0] === p.status);
  const veLaudo = ['analista', 'dirigente'].includes(eu.perfil);
  D.innerHTML = `<div class="row" style="justify-content:space-between"><h2>${esc(pe.nome)}</h2>${pill(p.status)}</div>
 <p class="note">Protocolo ${esc(p.protocolo)} · ${esc(quando(p.criadoEm))} · ${esc(idade(pe.nasc))} anos · ${p.origem === 'balcao' ? 'feito no balcão' : 'feito pela família'}</p>
 <div class="steps">${ETAPAS.map((e, i) => `<span class="${idx >= 0 && i <= idx ? 'on' : ''} ${i === idx ? 'cur' : ''}">${e[1]}</span>`).join('')}</div>
 ${p.pendencia ? `<div class="msg bad">Pendência: ${esc(p.pendencia)}</div>` : ''}${p.motivo ? `<div class="msg bad">Cancelada: ${esc(p.motivo)}</div>` : ''}
 ${p.carteira ? `<div class="msg ok">Carteira ${esc(p.carteira.numero)}, válida até ${esc(br(p.carteira.validade))}</div>` : ''}
 <div class="row" style="align-items:flex-start;margin-top:12px;flex-wrap:nowrap"><div class="ph" style="width:90px;flex:none;border-radius:12px"><img alt="Foto" src="${esc(p.foto)}"></div>
 <dl class="kv" style="margin:0"><dt>Nascimento</dt><dd>${esc(br(pe.nasc))}${pe.local ? ', ' + esc(pe.local) : ''}</dd><dt>Filiação</dt><dd>${esc([pe.mae, pe.pai].filter(Boolean).join(' e '))}</dd><dt>Documento</dt><dd>${esc(pe.rg)}</dd><dt>CPF</dt><dd>${esc(pe.cpf)}</dd><dt>Tipo sanguíneo</dt><dd>${esc(pe.sangue)}</dd><dt>Telefone</dt><dd>${esc(pe.tel)}</dd><dt>Endereço</dt><dd>${esc(pe.end)}</dd><dt>Responsável</dt><dd>${esc(p.resp ? `${p.resp.nome} (${p.resp.par || 'responsável'}), ${p.resp.doc}, ${p.resp.tel}${p.resp.email ? ', ' + p.resp.email : ''}` : 'A própria pessoa')}</dd></dl></div>
 <h3 style="font-size:18px;margin:16px 0 6px">Documentos</h3><div class="docs" id="docs"><p class="carregando">Carregando documentos...</p></div><div id="docview"></div>
 ${p.parecer ? `<p style="margin-top:10px"><b>Parecer técnico:</b> ${esc(p.parecer)}</p>` : ''}
 <div class="act"><h3>O que fazer agora</h3>${acoes(p)}<div id="amsg"></div></div>
 <div class="act"><h3>Trilha de auditoria deste pedido</h3><ul class="log" id="plog"><li><span class="note">Carregando...</span></li></ul></div>`;
  try {
    const arqs = await api.listarArquivos(p.id);
    $('docs').innerHTML = arqs.length ? arqs.sort((a, b) => (a.criadoEm?.seconds || 0) - (b.criadoEm?.seconds || 0)).map(a => {
      const atual = p.docs?.[a.tipo]?.aid === a.id;
      const pode = a.tipo !== 'laudo' || veLaudo;
      return `<div class="doc"><div class="dn"><b>${esc(TIPOS[a.tipo] || a.tipo)}</b><small>${esc(a.nome)}${atual ? '' : ' · versão anterior'}</small></div>${pode ? `<button class="btn" type="button" data-arq="${a.id}">Abrir</button>` : '<span class="lock">Acesso restrito ao analista e ao dirigente</span>'}</div>`;
    }).join('') : '<p class="note">Nenhum documento anexado.</p>';
    detalhe.arqs = arqs;
  } catch (e) { $('docs').innerHTML = `<div class="msg bad">${esc(erroAmigavel(e))}</div>`; }
  try {
    const log = await api.auditoria(p.id);
    $('plog').innerHTML = log.map(l => `<li><time>${esc(quando(l.t))}</time><span>${esc(l.nome)} (${esc(NOMES[l.perfil] || l.perfil)}): ${esc(l.acao)}</span></li>`).join('') || '<li>Sem registros.</li>';
  } catch (e) { $('plog').innerHTML = `<li>${esc(erroAmigavel(e))}</li>`; }
}

async function abrirArquivo(aid) {
  const p = lista.find(x => x.id === sel), a = (detalhe.arqs || []).find(x => x.id === aid);
  const V = $('docview'); V.innerHTML = '<p class="carregando">Abrindo...</p>';
  try {
    const url = await api.lerArquivo(p.id, a);
    if (/^data:image\//.test(url)) V.innerHTML = `<div class="docview"><img alt="${esc(a.nome)}" src="${esc(url)}"></div>`;
    else { const b = URL.createObjectURL(dataUrlParaBlob(url)); V.innerHTML = `<div class="docview"><p>${esc(a.nome)}</p><a class="btn pri" href="${b}" target="_blank" rel="noopener">Abrir o PDF numa nova aba</a></div>`; }
    if (a.tipo === 'laudo') aviso('A abertura do laudo foi registrada na auditoria.');
  } catch (e) { V.innerHTML = `<div class="msg bad">${esc(erroAmigavel(e))}</div>`; }
}

async function agir(a) {
  const p = lista.find(x => x.id === sel); if (!p) return;
  const mt = ($('motivo')?.value || '').trim();
  const msg = (t, ok) => { $('amsg').innerHTML = `<div class="msg ${ok ? 'ok' : 'bad'}">${esc(t)}</div>`; };
  if (a === 'ver') { cartao = p; location.hash = 'carteira'; return; }
  if (a === 'devolver' && mt.length < 5) return msg('Escreva o que a família precisa corrigir.');
  if ((a === 'inapto' || a === 'apto') && mt.length < 3) return msg('Escreva o parecer técnico.');
  if (a === 'cancelar' && mt.length < 3) return msg('Escreva o motivo do cancelamento.');
  if (a === 'cancelar' && !confirm('Cancelar esta carteira? O QR passa a mostrar a carteira como cancelada.')) return;
  document.querySelectorAll('[data-a]').forEach(b => { b.disabled = true; });
  try {
    if (['conferir', 'devolver', 'apto', 'inapto'].includes(a)) await api.transicao(p.id, a, mt);
    if (a === 'emitir') { const c = await api.emitir(p.id); aviso('Carteira emitida: ' + c.numero); }
    if (a === 'renovar') { await api.renovar(p.id); aviso('Carteira renovada com o mesmo número. O QR anterior deixou de valer.'); }
    if (a === 'cancelar') await api.cancelar(p.id, mt);
    lista = await api.listarTodos(); renderLista();
  } catch (e) { msg(erroAmigavel(e)); document.querySelectorAll('[data-a]').forEach(b => { b.disabled = false; }); }
}

function renderCarteira() {
  const p = cartao;
  $('m-print').setAttribute('aria-pressed', modo === 'print'); $('m-dig').setAttribute('aria-pressed', modo !== 'print');
  $('faces').innerHTML = modo === 'print' ? frente(p) + verso(p, dirigente) : digital(p);
  const s = situacao(p);
  $('side').innerHTML = `<h2>${esc(p.pessoa.nome)}</h2><span class="pill ${SIT[s][1]}">${SIT[s][0]}</span>
 <dl class="kv"><dt>Número</dt><dd>${esc(p.carteira.numero)}</dd><dt>Emissão</dt><dd>${esc(br(p.carteira.emissao))}</dd><dt>Validade</dt><dd>${esc(br(p.carteira.validade))}</dd><dt>Protocolo</dt><dd>${esc(p.protocolo)}</dd></dl>
 <label class="f">Nome do dirigente no verso<input id="dirnome" value="${esc(dirigente)}" maxlength="120" placeholder="Nome e cargo"></label>
 <div class="acoes-cart"><button class="btn pri" type="button" id="pdf">Baixar PDF para imprimir</button><button class="btn" type="button" id="png">Baixar carteira digital</button><button class="btn" type="button" id="imp">Imprimir</button><a class="btn" href="#pedidos">Voltar aos pedidos</a></div>
 <p class="note">O PDF traz frente e verso em tamanho real (85,6 x 54 mm) numa folha A4. Imprima em 100%, recorte, cole e plastifique. A carteira digital é uma imagem para a família guardar no celular.</p>${s === 'cancelada' ? '<div class="msg bad" style="margin-top:12px">Esta carteira está cancelada. O PDF sai marcado como CANCELADA.</div>' : ''}`;
}

async function baixarArquivo(b) {
  const txt = b.textContent; b.disabled = true; b.textContent = 'Gerando...';
  try { if (b.id === 'pdf') await baixarPdf(cartao, dirigente); else await baixarImagemDigital(cartao); }
  catch (e) { aviso('Não foi possível gerar o arquivo: ' + erroAmigavel(e)); }
  finally { b.disabled = false; b.textContent = txt; }
}

function novoBalcao() {
  $('fim').classList.add('hidden'); $('wizard').classList.remove('hidden');
  montarWizard($('wizard'), { api, modo: 'balcao', aoConcluir: async (protocolo, pid) => {
    $('wizard').classList.add('hidden'); $('fim').classList.remove('hidden');
    $('fim').innerHTML = `<div class="pill ok">Registrado</div><div class="big">Pedido do balcão enviado</div><p>Protocolo <b>${esc(protocolo)}</b>. Entregue este número para a família acompanhar.</p><div class="row" style="justify-content:center"><button class="btn pri" type="button" id="irped">Ver o pedido</button><button class="btn" type="button" id="outro">Outro pedido</button></div>`;
    $('outro').onclick = () => novoBalcao();
    $('irped').onclick = async () => { sel = pid; lista = await api.listarTodos(); location.hash = 'pedidos'; renderLista(); };
  } });
}

async function renderEquipe() {
  const E = $('equipe'); E.innerHTML = '<p class="carregando">Carregando...</p>';
  try {
    const us = (await api.listarEquipe()).sort((a, b) => (a.perfil === 'pendente' ? -1 : 0) - (b.perfil === 'pendente' ? -1 : 0) || a.nome.localeCompare(b.nome));
    E.innerHTML = `<table><thead><tr><th>Nome</th><th>E-mail</th><th>Perfil</th></tr></thead><tbody>${us.map(u => `<tr><td>${esc(u.nome)}</td><td>${esc(u.email)}</td><td>${u.uid === auth.currentUser.uid ? esc(NOMES[u.perfil]) + ' (você)' : `<select data-uid="${esc(u.uid)}" aria-label="Perfil de ${esc(u.nome)}">${['pendente', 'atendente', 'analista', 'dirigente', 'encarregado', 'inativo'].map(k => `<option value="${k}"${u.perfil === k ? ' selected' : ''}>${NOMES[k]}</option>`).join('')}</select>`}</td></tr>`).join('')}</tbody></table>`;
  } catch (e) { E.innerHTML = `<div class="msg bad">${esc(erroAmigavel(e))}</div>`; }
}
async function renderAuditoria() {
  const A = $('audit'); A.innerHTML = '<p class="carregando">Carregando...</p>';
  try {
    const L = await api.auditoria();
    A.innerHTML = `<table><thead><tr><th>Quando</th><th>Protocolo</th><th>Quem</th><th>Ação</th></tr></thead><tbody>${L.map(l => `<tr><td style="white-space:nowrap">${esc(quando(l.t))}</td><td>${esc(l.protocolo)}</td><td>${esc(l.nome)} (${esc(NOMES[l.perfil] || l.perfil)})</td><td>${esc(l.acao)}</td></tr>`).join('')}</tbody></table>`;
  } catch (e) { A.innerHTML = `<div class="msg bad">${esc(erroAmigavel(e))}</div>`; }
}

document.addEventListener('click', e => {
  const it = e.target.closest('[data-p]'); if (it) { sel = it.dataset.p; renderLista(); if (innerWidth < 900) $('det').scrollIntoView({ block: 'start' }); return; }
  const f = e.target.closest('[data-f]'); if (f) { filtro = f.dataset.f; renderLista(); return; }
  const a = e.target.closest('[data-a]'); if (a) { agir(a.dataset.a); return; }
  const q = e.target.closest('[data-arq]'); if (q) { abrirArquivo(q.dataset.arq); return; }
  if (e.target.id === 'recarregar') { carregar(); return; }
  if (e.target.id === 'imp') { window.print(); return; }
  if (e.target.id === 'pdf' || e.target.id === 'png') { baixarArquivo(e.target); return; }
  if (e.target.id === 'm-print') { modo = 'print'; renderCarteira(); return; }
  if (e.target.id === 'm-dig') { modo = 'dig'; renderCarteira(); return; }
  if (e.target.id === 'e-rec') { entrar(auth.currentUser); return; }
});
document.addEventListener('input', e => {
  if (e.target.id === 'busca') { busca = e.target.value; renderLista(); }
  if (e.target.id === 'dirnome') { dirigente = e.target.value; try { localStorage.setItem('ciptea-dirigente', dirigente); } catch (x) {} $('faces').innerHTML = modo === 'print' ? frente(cartao) + verso(cartao, dirigente) : digital(cartao); }
});
document.addEventListener('change', async e => {
  const s = e.target.closest('select[data-uid]'); if (!s) return;
  try { await api.definirPerfil(s.dataset.uid, s.value); aviso('Perfil atualizado. A pessoa precisa sair e entrar de novo.'); } catch (x) { aviso(erroAmigavel(x)); renderEquipe(); }
});
try { dirigente = localStorage.getItem('ciptea-dirigente') || ''; } catch (e) {}

async function entrar(u) {
  let us = await api.meuUsuario();
  if (!us) us = await api.registrarServidor(u.displayName || u.email);
  if (!['atendente', 'analista', 'dirigente', 'encarregado'].includes(us.perfil)) { eu = null; $('espera').classList.remove('hidden'); view(); return; }
  $('espera').classList.add('hidden');
  eu = us; $('meuperfil').textContent = 'Seu perfil: ' + NOMES[eu.perfil];
  view(); carregar();
}
addEventListener('hashchange', view);
iniciarAuth({ pedirNome: true, aoEntrar: u => entrar(u).catch(e => aviso(erroAmigavel(e))), aoSair: () => { eu = null; $('espera').classList.add('hidden'); view(); } });
if (!configurado) view();
