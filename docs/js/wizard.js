// Formulário do pedido em 5 etapas, usado pela família (online) e pelo balcão da Secretaria.
import { $, esc, br, idade, hoje, lerArquivo, lerFoto, aviso, erroAmigavel } from './comum.js';

const FORM = ['p-nome', 'p-nasc', 'p-local', 'p-mae', 'p-pai', 'p-rg', 'p-cpf', 'p-sangue', 'p-tel', 'p-end', 'r-nome', 'r-par', 'r-doc', 'r-tel', 'r-email'];
const ROT = { 'p-nome': 'nome completo', 'p-nasc': 'data de nascimento', 'p-mae': 'nome da mãe', 'p-rg': 'RG ou certidão', 'p-cpf': 'CPF', 'p-tel': 'telefone', 'p-end': 'endereço', 'r-nome': 'nome do responsável', 'r-doc': 'documento do responsável', 'r-tel': 'telefone do responsável' };
const DOCS = [['laudo', 'Laudo ou relatório médico', 'Com o código da CID, nome, CRM e assinatura do médico'], ['docpessoa', 'Documento da pessoa com TEA', 'RG ou certidão de nascimento, e CPF'], ['docresp', 'Documento do responsável', 'RG ou CNH de quem acompanha'], ['residencia', 'Comprovante de residência', 'Conta de água ou luz recente, ou declaração de residência']];
const PASSOS = ['Antes de começar', 'Pessoa com TEA', 'Responsável', 'Foto e documentos', 'Revisão e envio'];
const AJUDA = [
  '<h3>Para que serve a carteira</h3><p>Ela identifica a pessoa com TEA de forma rápida em filas, consultas, escolas e outros serviços, e ajuda a garantir o atendimento prioritário sem precisar mostrar o laudo em cada lugar.</p><p>Na hora de conferir, basta apontar a câmera para o QR Code.</p>',
  '<h3>Por que pedimos esses dados</h3><p>A Lei nº 12.764/2012 define o que a carteira precisa conter: dados pessoais e de filiação, documentos, tipo sanguíneo, endereço e telefone.</p><p>CPF e endereço ficam só no verso impresso e no cadastro da Secretaria. Eles nunca aparecem na verificação pelo QR.</p>',
  '<h3>Responsável ou cuidador</h3><p>O nome e o telefone de quem acompanha aparecem no verso da carteira, para que alguém possa ser chamado numa crise ou emergência.</p><p>Para crianças e adolescentes, o responsável é obrigatório.</p>',
  '<h3>Sobre o laudo</h3><p>O relatório médico precisa trazer o código da CID, o nome e o CRM do médico e a assinatura. Sem esses dados a equipe devolve o pedido para correção.</p><p>O laudo não aparece na carteira nem no QR. Só o analista técnico e o dirigente da Secretaria abrem esse arquivo, e cada abertura fica registrada.</p>',
  '<h3>Depois do envio</h3><p>Você recebe um número de protocolo. Se a equipe encontrar alguma pendência, ela aparece aqui em Meus pedidos com a explicação do que corrigir.</p><p>Com a carteira emitida, ela fica disponível para salvar no celular e para imprimir.</p>'
];

const HTML = `
<div class="wiz">
 <div class="box">
  <ol class="stepper" data-w="stepper"></ol>
  <div class="pstep" data-s="0">
   <h2>Antes de começar</h2>
   <p class="lead">A CIPTEA é o documento que identifica a pessoa com TEA e garante prioridade no atendimento. O pedido é gratuito e leva uns 10 minutos se os documentos já estiverem fotografados ou escaneados.</p>
   <div class="cards">
    <div class="ic"><h3>Quem pode pedir</h3><p>A própria pessoa com TEA, se for maior de idade, ou o responsável legal ou cuidador. É preciso morar em Rafael Fernandes.</p></div>
    <div class="ic"><h3>O que ter em mãos</h3><ul><li>Laudo ou relatório médico com o CID, nome, CRM e assinatura do médico</li><li>RG ou certidão de nascimento e CPF</li><li>Documento do responsável</li><li>Comprovante de residência</li><li>Foto recente de frente, com fundo claro</li></ul></div>
    <div class="ic"><h3>O que a carteira garante</h3><p>Atenção integral, atendimento prioritário e acesso a serviços públicos e privados, em especial de saúde, educação e assistência social.</p><p class="law">Lei nº 12.764/2012, art. 3º-A, incluído pela Lei nº 13.977/2020 (Lei Romeo Mion). Pela mesma lei, art. 1º, § 2º, a pessoa com TEA é considerada pessoa com deficiência para todos os efeitos legais.</p></div>
   </div>
   <h3 style="font-size:19px;margin-top:8px">Como o pedido anda</h3>
   <ol class="tl">
    <li><div><b>Você envia o pedido</b><span>Recebe um número de protocolo para acompanhar.</span></div></li>
    <li><div><b>Triagem dos documentos</b><span>A equipe confere se tudo está legível. Se faltar algo, você é avisado e corrige sem perder o que já enviou.</span></div></li>
    <li><div><b>Análise técnica do laudo</b><span>Um profissional de saúde da Secretaria confere o CID e a identificação do médico.</span></div></li>
    <li><div><b>Aprovação e emissão</b><span>A carteira sai em versão digital para o celular e em versão para imprimir. Vale 5 anos e a renovação mantém o mesmo número.</span></div></li>
   </ol>
  </div>
  <div class="pstep" data-s="1">
   <h2>Pessoa com TEA</h2>
   <p class="lead">Preencha como está nos documentos. Esses dados vão impressos no verso da carteira, como pede a lei.</p>
   <div class="grid">
    <label class="f">Nome completo <span class="req">*</span><input id="p-nome" autocomplete="off" maxlength="160"></label>
    <label class="f">Data de nascimento <span class="req">*</span><input id="p-nasc" type="date"></label>
    <label class="f">Local de nascimento<input id="p-local" placeholder="Cidade/UF" maxlength="120"></label>
    <label class="f">Nome da mãe <span class="req">*</span><input id="p-mae" maxlength="160"></label>
    <label class="f">Nome do pai<input id="p-pai" maxlength="160"><span class="h">Deixe em branco se não constar no documento.</span></label>
    <label class="f">RG ou certidão de nascimento <span class="req">*</span><input id="p-rg" maxlength="80"></label>
    <label class="f">CPF <span class="req">*</span><input id="p-cpf" inputmode="numeric" placeholder="000.000.000-00" maxlength="20"></label>
    <label class="f">Tipo sanguíneo<select id="p-sangue"><option>Não informado</option><option>A+</option><option>A-</option><option>B+</option><option>B-</option><option>AB+</option><option>AB-</option><option>O+</option><option>O-</option></select><span class="h">Ajuda num atendimento de urgência. Se não souber, deixe como não informado.</span></label>
    <label class="f">Telefone <span class="req">*</span><input id="p-tel" inputmode="tel" placeholder="(84) 00000-0000" maxlength="30"></label>
   </div>
   <label class="f" style="margin-top:16px">Endereço completo <span class="req">*</span><input id="p-end" placeholder="Rua, número, bairro, cidade/UF" maxlength="300"></label>
   <p class="note" style="margin-top:12px"><span style="color:var(--bad)">*</span> Campos obrigatórios.</p>
  </div>
  <div class="pstep" data-s="2">
   <h2>Responsável legal ou cuidador</h2>
   <p class="lead">Quem acompanha a pessoa com TEA no dia a dia. Os contatos aparecem no verso da carteira para alguém poder ligar numa emergência.</p>
   <div class="choice">
    <label><input type="radio" name="rtipo" id="rt-resp" value="resp"><span><b>Tenho um responsável ou cuidador</b><small>Obrigatório para crianças e adolescentes.</small></span></label>
    <label><input type="radio" name="rtipo" id="rt-prop" value="prop"><span><b>A própria pessoa pede</b><small>Para maiores de 18 anos sem responsável legal.</small></span></label>
   </div>
   <div data-w="respf"><div class="grid">
    <label class="f">Nome completo <span class="req">*</span><input id="r-nome" maxlength="160"></label>
    <label class="f">Parentesco ou vínculo<input id="r-par" placeholder="Mãe, pai, avó, cuidador" maxlength="60"></label>
    <label class="f">Documento de identificação <span class="req">*</span><input id="r-doc" maxlength="80"></label>
    <label class="f">Telefone <span class="req">*</span><input id="r-tel" inputmode="tel" maxlength="30"></label>
    <label class="f">E-mail<input id="r-email" type="email" maxlength="160"></label>
   </div></div>
   <div data-w="respmsg"></div>
  </div>
  <div class="pstep" data-s="3">
   <h2>Foto e documentos</h2>
   <p class="lead">Pode ser foto tirada no celular, desde que dê para ler. Arquivos em PDF ou imagem, até 6 MB cada.</p>
   <div class="fotobox">
    <div class="ph" data-w="fotoprev"></div>
    <div><b>Foto para a carteira</b>
     <ul class="rules"><li>De frente, com o rosto inteiro aparecendo</li><li>Fundo branco ou claro</li><li>Sem boné, óculos escuros ou filtro</li><li>Tirada nos últimos 6 meses</li></ul>
     <div class="row" style="margin-top:12px"><span class="btn pri up">Escolher foto<input data-w="foto" type="file" accept="image/*" aria-label="Escolher foto"></span></div>
     <p class="note" data-w="fotomsg">O sistema recorta a foto no formato 3x4 e avisa se o fundo parecer escuro.</p>
    </div>
   </div>
   <h3 style="font-size:19px;margin:22px 0 4px">Documentos</h3>
   <div class="docs" data-w="doclist"></div>
  </div>
  <div class="pstep" data-s="4">
   <h2>Revise e envie</h2>
   <p class="lead">Confira os dados. Depois de enviar, você só altera algo se a equipe pedir uma correção.</p>
   <div class="rev" data-w="rev"></div>
   <div class="ic" style="margin-top:18px">
    <h3>Como os dados são tratados</h3>
    <p>A Secretaria Municipal de Saúde usa estes dados só para emitir e renovar a carteira, como prevê a Lei nº 12.764/2012. O laudo fica numa área restrita, aberta apenas pela equipe técnica, e cada acesso fica registrado. Quem lê o QR Code vê só a foto, o nome abreviado, o número e a validade.</p>
    <p class="law">Base legal: Lei nº 13.709/2018 (LGPD), art. 11, II, b. Você pode pedir acesso ou correção dos seus dados ao encarregado de dados da Secretaria.</p>
   </div>
   <label style="display:flex;gap:12px;align-items:flex-start;font-size:15px;margin-top:16px"><input data-w="ciente" type="checkbox" style="width:22px;height:22px;margin-top:2px;flex:none"><span>Li como os dados são tratados e confirmo que as informações estão corretas.</span></label>
   <div data-w="prog" class="prog hidden"><i></i></div>
  </div>
  <div data-w="res"></div>
  <div class="nav2">
   <button class="btn" type="button" data-w="prev">Voltar</button>
   <button class="btn pri" type="button" data-w="next">Começar pedido</button>
  </div>
 </div>
 <aside class="aside">
  <div class="box" data-w="ajuda"></div>
  <div class="box"><h3>Gratuita e válida por 5 anos</h3><p>O pedido, a emissão e a segunda via não custam nada. A carteira vale 5 anos e é renovada com o mesmo número.</p><p class="law">Lei nº 9.265/1996, art. 1º, VII, e Lei nº 12.764/2012, art. 3º-A, § 3º.</p></div>
 </aside>
</div>`;

// opcoes: { api, modo: 'online'|'balcao', pedido (para continuar ou corrigir), aoConcluir(protocolo, pid) }
export function montarWizard(raiz, opcoes) {
  const { api, modo } = opcoes;
  raiz.innerHTML = HTML;
  const W = k => raiz.querySelector(`[data-w="${k}"]`);
  const chave = 'ciptea-rascunho-' + modo;
  const existente = opcoes.pedido || null;
  let passo = existente ? 1 : 0;
  let d;
  if (existente) {
    const pe = existente.pessoa, r = existente.resp;
    d = { 'p-nome': pe.nome, 'p-nasc': pe.nasc, 'p-local': pe.local, 'p-mae': pe.mae, 'p-pai': pe.pai, 'p-rg': pe.rg, 'p-cpf': pe.cpf, 'p-sangue': pe.sangue, 'p-tel': pe.tel, 'p-end': pe.end,
      'r-nome': r?.nome || '', 'r-par': r?.par || '', 'r-doc': r?.doc || '', 'r-tel': r?.tel || '', 'r-email': r?.email || '', rtipo: r ? 'resp' : 'prop', foto: existente.foto, ciente: false, arquivos: {} };
    Object.entries(existente.docs || {}).forEach(([t, v]) => { d.arquivos[t] = { nome: v.nome, aid: v.aid }; });
  } else {
    try { d = JSON.parse(localStorage.getItem(chave) || 'null'); } catch (e) { d = null; }
    d = d || { rtipo: 'resp', 'p-sangue': 'Não informado', foto: '', ciente: false };
    d.arquivos = {};
  }
  const guardar = () => { if (existente) return; try { const { arquivos, foto, ...resto } = d; localStorage.setItem(chave, JSON.stringify(resto)); } catch (e) {} };
  const precisaResp = () => d.rtipo !== 'prop';
  const docsVisiveis = () => DOCS.filter(([t]) => t !== 'docresp' || precisaResp());

  function validar(n) {
    const f = [];
    const req = ids => ids.forEach(i => { if (!String(d[i] || '').trim()) f.push(i); });
    if (n === 1) {
      req(['p-nome', 'p-nasc', 'p-mae', 'p-rg', 'p-cpf', 'p-tel', 'p-end']);
      if (!f.length && String(d['p-cpf']).replace(/\D/g, '').length !== 11) return { campos: ['p-cpf'], txt: 'O CPF precisa ter 11 números.' };
      if (!f.length && d['p-nasc'] > hoje()) return { campos: ['p-nasc'], txt: 'A data de nascimento não pode estar no futuro.' };
      if (!f.length && String(d['p-nome']).trim().split(/\s+/).length < 2) return { campos: ['p-nome'], txt: 'Escreva o nome completo, com sobrenome.' };
    }
    if (n === 2) { if (precisaResp()) req(['r-nome', 'r-doc', 'r-tel']); else if (idade(d['p-nasc']) < 18) return { campos: [], txt: 'Para menores de 18 anos é preciso informar o responsável legal.' }; }
    if (n === 3) { const falta = []; if (!d.foto) falta.push('foto'); docsVisiveis().forEach(([t, nome]) => { if (!d.arquivos[t]) falta.push(nome.toLowerCase()); }); if (falta.length) return { campos: [], txt: 'Falta anexar: ' + falta.join(', ') + '.' }; }
    if (n === 4 && !d.ciente) return { campos: [], txt: 'Marque a confirmação de que leu como os dados são tratados.' };
    if (f.length) return { campos: f, txt: 'Preencha: ' + f.map(i => ROT[i]).join(', ') + '.' };
    return null;
  }

  function docRows() {
    return docsVisiveis().map(([t, nome, h]) => { const a = d.arquivos[t]; return `<div class="doc"><div class="dn"><b>${esc(nome)}</b><small>${esc(h)}</small></div><div class="row">${a ? `<span class="pill ok">Anexado: ${esc(a.nome)}</span>` : '<span class="pill warn">Pendente</span>'}<span class="btn up">${a ? 'Trocar' : 'Anexar'}<input data-doc="${t}" type="file" accept="application/pdf,image/*" aria-label="Anexar ${esc(nome)}"></span></div></div>`; }).join('');
  }
  function revisao() {
    const L = (a, b) => `<dt>${esc(a)}</dt><dd>${esc(b || 'Não informado')}</dd>`;
    const E = n => `<button class="btn" type="button" data-goto="${n}" style="min-height:36px;padding:6px 12px;font-size:14px">Editar</button>`;
    return `<div class="ic"><div class="row" style="justify-content:space-between;margin-bottom:8px"><h3 style="margin:0">Pessoa com TEA</h3>${E(1)}</div><dl>${L('Nome', d['p-nome'])}${L('Nascimento', br(d['p-nasc']) + (d['p-local'] ? ', ' + d['p-local'] : ''))}${L('Filiação', [d['p-mae'], d['p-pai']].filter(Boolean).join(' e '))}${L('Documento', d['p-rg'])}${L('CPF', d['p-cpf'])}${L('Tipo sanguíneo', d['p-sangue'])}${L('Telefone', d['p-tel'])}${L('Endereço', d['p-end'])}</dl></div>
 <div class="ic"><div class="row" style="justify-content:space-between;margin-bottom:8px"><h3 style="margin:0">Responsável</h3>${E(2)}</div>${precisaResp() ? `<dl>${L('Nome', d['r-nome'] + (d['r-par'] ? ' (' + d['r-par'] + ')' : ''))}${L('Documento', d['r-doc'])}${L('Telefone', d['r-tel'])}${L('E-mail', d['r-email'])}</dl>` : '<p>A própria pessoa faz o pedido.</p>'}</div>
 <div class="ic"><div class="row" style="justify-content:space-between;margin-bottom:8px"><h3 style="margin:0">Foto e documentos</h3>${E(3)}</div><div class="row" style="align-items:flex-start;flex-wrap:nowrap"><div class="ph" style="width:70px;flex:none;border-radius:10px">${d.foto ? `<img alt="Foto" src="${esc(d.foto)}">` : ''}</div><ul style="margin:0;padding-left:18px;font-size:15px">${docsVisiveis().map(([t, n]) => `<li>${esc(n)}: ${esc(d.arquivos[t]?.nome || 'pendente')}</li>`).join('')}</ul></div></div>`;
  }

  function render() {
    W('stepper').innerHTML = PASSOS.map((l, i) => `<li class="${i < passo ? 'done' : ''}${i === passo ? ' cur' : ''}"><b>Etapa ${i + 1}</b><span>${l}</span></li>`).join('');
    raiz.querySelectorAll('.pstep').forEach(x => x.classList.toggle('hidden', Number(x.dataset.s) !== passo));
    FORM.forEach(i => { const e = $(i); if (e) e.value = d[i] ?? (i === 'p-sangue' ? 'Não informado' : ''); });
    $('rt-resp').checked = precisaResp(); $('rt-prop').checked = !precisaResp();
    W('respf').classList.toggle('hidden', !precisaResp());
    W('respmsg').innerHTML = !precisaResp() && d['p-nasc'] && idade(d['p-nasc']) < 18 ? '<div class="msg bad">Pela data de nascimento, esta pessoa tem menos de 18 anos. Informe o responsável legal.</div>' : '';
    W('ciente').checked = !!d.ciente;
    W('fotoprev').innerHTML = d.foto ? `<img alt="Foto da carteira" src="${esc(d.foto)}">` : '';
    W('doclist').innerHTML = docRows();
    if (passo === 4) W('rev').innerHTML = revisao();
    W('prev').classList.toggle('hidden', passo === 0 || (existente && passo === 1));
    const nx = W('next'); nx.textContent = ['Começar pedido', 'Continuar', 'Continuar', 'Continuar', existente && existente.status === 'pendencia' ? 'Reenviar pedido' : 'Enviar pedido'][passo]; nx.className = 'btn ' + (passo === 4 ? 'green' : 'pri');
    W('ajuda').innerHTML = AJUDA[passo];
    raiz.querySelectorAll('[aria-invalid]').forEach(e => e.removeAttribute('aria-invalid'));
  }
  function ir(n) { passo = Math.max(0, Math.min(4, n)); W('res').innerHTML = ''; render(); const b = raiz.querySelector('.box'); if (b && b.getBoundingClientRect().top < 0) b.scrollIntoView({ block: 'start' }); }

  let enviando = false;
  async function enviar() {
    if (enviando) return; enviando = true;
    const nx = W('next'); nx.disabled = true; const prog = W('prog'); prog.classList.remove('hidden'); const barra = prog.querySelector('i');
    const msg = t => { W('res').innerHTML = `<div class="msg">${esc(t)}</div>`; };
    try {
      const pessoa = { nome: d['p-nome'].trim(), nasc: d['p-nasc'], local: (d['p-local'] || '').trim(), mae: d['p-mae'].trim(), pai: (d['p-pai'] || '').trim(), rg: d['p-rg'].trim(), cpf: d['p-cpf'].trim(), sangue: d['p-sangue'] || 'Não informado', tel: d['p-tel'].trim(), end: d['p-end'].trim() };
      const resp = precisaResp() ? { nome: d['r-nome'].trim(), par: (d['r-par'] || '').trim(), doc: d['r-doc'].trim(), tel: d['r-tel'].trim(), email: (d['r-email'] || '').trim() } : null;
      let pid = existente?.id, protocolo = existente?.protocolo;
      if (!pid) { msg('Criando o pedido...'); ({ pid, protocolo } = await api.criarPedido({ pessoa, resp, foto: d.foto, origem: modo })); }
      const tipos = docsVisiveis().map(x => x[0]);
      const docs = {};
      let i = 0;
      for (const t of tipos) {
        const a = d.arquivos[t];
        if (a.aid && !a.data) { docs[t] = { aid: a.aid, nome: a.nome }; continue; }
        msg(`Enviando ${a.nome}...`);
        const aid = await api.enviarArquivo(pid, t, a.nome, a.mime, a.data);
        docs[t] = { aid, nome: a.nome }; a.aid = aid; delete a.data;
        barra.style.width = Math.round(++i / tipos.length * 90) + '%';
      }
      msg('Concluindo o envio...');
      await api.concluirEnvio(pid, { pessoa, resp, foto: d.foto, docs });
      barra.style.width = '100%';
      try { localStorage.removeItem(chave); } catch (e) {}
      opcoes.aoConcluir && opcoes.aoConcluir(protocolo, pid);
    } catch (e) {
      W('res').innerHTML = `<div class="msg bad">${esc(erroAmigavel(e))} O que já foi enviado fica guardado e você pode tentar de novo.</div>`;
    } finally { enviando = false; nx.disabled = false; }
  }
  function avancar() {
    const er = validar(passo);
    if (er) { W('res').innerHTML = `<div class="msg bad">${esc(er.txt)}</div>`; er.campos.forEach(i => $(i)?.setAttribute('aria-invalid', 'true')); const p = $(er.campos[0]); if (p) p.focus(); return; }
    if (passo < 4) return ir(passo + 1);
    enviar();
  }

  raiz.addEventListener('click', e => {
    if (e.target.closest('[data-w="next"]')) return avancar();
    if (e.target.closest('[data-w="prev"]')) return ir(passo - 1);
    const g = e.target.closest('[data-goto]'); if (g) return ir(Number(g.dataset.goto));
  });
  raiz.addEventListener('input', e => { if (FORM.includes(e.target.id)) { d[e.target.id] = e.target.value; guardar(); } });
  raiz.addEventListener('change', async e => {
    const t = e.target;
    if (FORM.includes(t.id)) { d[t.id] = t.value; guardar(); }
    if (t.name === 'rtipo') { d.rtipo = t.value; guardar(); render(); }
    if (t.dataset.w === 'ciente') d.ciente = t.checked;
    if (t.dataset.w === 'foto' && t.files[0]) {
      try { const r = await lerFoto(t.files[0]); d.foto = r.url; render(); W('fotomsg').textContent = r.brilho < 150 ? 'O fundo da foto parece escuro. Prefira uma foto de frente com fundo branco ou claro.' : 'Foto recortada no formato 3x4. Confira se o rosto está centralizado.'; }
      catch (er) { W('fotomsg').textContent = erroAmigavel(er); }
    }
    if (t.dataset.doc && t.files[0]) {
      const f = t.files[0];
      if (f.size > 15 * 1024 * 1024) { W('res').innerHTML = '<div class="msg bad">Este arquivo é grande demais. Envie um PDF ou foto de até 6 MB.</div>'; return; }
      try {
        const data = await lerArquivo(f);
        if (data.length > 7000000) { W('res').innerHTML = '<div class="msg bad">Este arquivo passa de 6 MB. Tente escanear com menos resolução ou tirar uma foto.</div>'; return; }
        d.arquivos[t.dataset.doc] = { nome: f.name.slice(0, 150), mime: f.type || 'application/octet-stream', data };
        W('res').innerHTML = ''; render();
      } catch (er) { aviso(erroAmigavel(er)); }
    }
  });
  render();
}
