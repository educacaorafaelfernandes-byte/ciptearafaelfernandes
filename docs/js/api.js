// Camada de dados da CIPTEA. Recebe as funções do Firebase (F), o banco (db) e a autenticação (auth),
// para funcionar igual no navegador e nos testes.

export const ORGAO = 'Secretaria Municipal de Saúde de Rafael Fernandes/RN';
const B32 = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const pad = (n, k) => String(n).padStart(k, '0');

export function aleatorio(bits) {
  const bytes = new Uint8Array(Math.ceil(bits / 8));
  crypto.getRandomValues(bytes);
  let s = '';
  bytes.forEach(b => { s += b.toString(2).padStart(8, '0'); });
  let o = '';
  for (let i = 0; i < bits; i += 5) o += B32[parseInt(s.slice(i, i + 5).padEnd(5, '0'), 2)];
  return o;
}
export const gerarToken = () => aleatorio(130);
export const gerarProtocolo = () => hoje().slice(0, 4) + '-' + aleatorio(30);
export function hoje() { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1, 2) + '-' + pad(d.getDate(), 2); }
export const mais5 = s => (Number(s.slice(0, 4)) + 5) + s.slice(4);
export function abrevia(n) {
  const p = String(n || '').trim().split(/\s+/);
  if (p.length <= 2) return p.join(' ');
  const meio = p.slice(1, -1).filter(x => !/^(de|da|do|dos|das|e)$/i.test(x)).map(x => x[0].toUpperCase() + '.');
  return [p[0], ...meio, p[p.length - 1]].join(' ');
}

export function criarApi(F, db, auth) {
  const ref = (...c) => F.doc(db, ...c);
  let cachePerfil = null;

  async function meuUsuario() {
    const u = auth.currentUser;
    if (!u) return null;
    const s = await F.getDoc(ref('usuarios', u.uid));
    cachePerfil = s.exists() ? s.data() : null;
    return cachePerfil;
  }
  const ehServidor = () => !!cachePerfil && ['atendente', 'analista', 'dirigente', 'encarregado'].includes(cachePerfil.perfil);

  function novoLog(batch, pid, protocolo, acao) {
    const u = auth.currentUser;
    const r = F.doc(F.collection(db, 'auditoria'));
    batch.set(r, {
      pedido: pid, protocolo, uid: u.uid,
      nome: ehServidor() ? cachePerfil.nome : (u.email || 'Família'),
      perfil: ehServidor() ? cachePerfil.perfil : 'familia',
      acao: String(acao).slice(0, 400), t: F.serverTimestamp()
    });
    return r.id;
  }

  async function registrarServidor(nome) {
    const u = auth.currentUser;
    await F.setDoc(ref('usuarios', u.uid), { nome, email: u.email, perfil: 'pendente', criadoEm: F.serverTimestamp() });
    return meuUsuario();
  }

  async function criarPedido({ pessoa, resp, foto, origem }) {
    const u = auth.currentUser;
    const r = F.doc(F.collection(db, 'pedidos'));
    const protocolo = gerarProtocolo();
    const b = F.writeBatch(db);
    const lid = novoLog(b, r.id, protocolo, origem === 'balcao' ? 'Pedido iniciado no balcão' : 'Pedido iniciado pela família');
    b.set(r, {
      protocolo, dono: origem === 'balcao' ? null : u.uid, origem, criadoPor: u.uid, status: 'rascunho',
      criadoEm: F.serverTimestamp(), atualizadoEm: F.serverTimestamp(),
      pessoa, resp: resp || null, foto: foto || '', docs: {}, pendencia: '', parecer: '', motivo: '', carteira: null, ultimoLog: lid
    });
    await b.commit();
    return { pid: r.id, protocolo };
  }

  // conteudo: data URL (string). Guardado em partes para caber no limite de 1 MB por documento.
  async function enviarArquivo(pid, tipo, nome, mime, conteudo) {
    const PARTE = 850000;
    const partes = Math.max(1, Math.ceil(conteudo.length / PARTE));
    if (partes > 9) throw new Error('Arquivo grande demais. Envie um arquivo de até 6 MB.');
    const a = F.doc(F.collection(db, 'pedidos', pid, 'arquivos'));
    await F.setDoc(a, { tipo, nome: String(nome).slice(0, 160), mime: String(mime || '').slice(0, 80), tamanho: conteudo.length, partes, criadoEm: F.serverTimestamp(), uid: auth.currentUser.uid });
    for (let i = 0; i < partes; i++) await F.setDoc(F.doc(db, 'pedidos', pid, 'arquivos', a.id, 'partes', String(i)), { d: conteudo.slice(i * PARTE, (i + 1) * PARTE) });
    return a.id;
  }

  async function concluirEnvio(pid, dados) {
    const s = await F.getDoc(ref('pedidos', pid));
    const p = s.data();
    const b = F.writeBatch(db);
    const correcao = p.status === 'pendencia';
    const lid = novoLog(b, pid, p.protocolo, correcao ? 'Pendência corrigida e pedido reenviado' : 'Pedido enviado para triagem');
    b.update(ref('pedidos', pid), { ...dados, status: 'triagem', pendencia: '', atualizadoEm: F.serverTimestamp(), ultimoLog: lid });
    await b.commit();
  }

  async function obterPedido(pid) { const s = await F.getDoc(ref('pedidos', pid)); return s.exists() ? { id: s.id, ...s.data() } : null; }
  async function listarMeus() {
    const q = F.query(F.collection(db, 'pedidos'), F.where('dono', '==', auth.currentUser.uid));
    const r = await F.getDocs(q);
    return r.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (b.criadoEm?.seconds || 0) - (a.criadoEm?.seconds || 0));
  }
  async function listarTodos() {
    const q = F.query(F.collection(db, 'pedidos'), F.orderBy('criadoEm', 'desc'), F.limit(500));
    const r = await F.getDocs(q);
    return r.docs.map(d => ({ id: d.id, ...d.data() }));
  }
  async function listarArquivos(pid) {
    const r = await F.getDocs(F.collection(db, 'pedidos', pid, 'arquivos'));
    return r.docs.map(d => ({ id: d.id, ...d.data() }));
  }
  async function lerArquivo(pid, arq) {
    let txt = '';
    for (let i = 0; i < arq.partes; i++) {
      const s = await F.getDoc(F.doc(db, 'pedidos', pid, 'arquivos', arq.id, 'partes', String(i)));
      txt += s.data().d;
    }
    if (arq.tipo === 'laudo' && ehServidor()) await registrar(pid, 'Laudo visualizado');
    return txt;
  }
  // Registro avulso de auditoria (por exemplo, a abertura do laudo). Não altera o pedido.
  async function registrar(pid, acao) {
    const p = await obterPedido(pid);
    const b = F.writeBatch(db);
    novoLog(b, pid, p.protocolo, acao);
    await b.commit();
  }
  async function auditoria(pid) {
    const q = pid ? F.query(F.collection(db, 'auditoria'), F.where('pedido', '==', pid))
      : F.query(F.collection(db, 'auditoria'), F.orderBy('t', 'desc'), F.limit(400));
    const r = await F.getDocs(q);
    return r.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (b.t?.seconds || 0) - (a.t?.seconds || 0));
  }

  const ACOES = {
    conferir: { de: 'triagem', para: 'analise', texto: () => 'Documentos conferidos, enviado à análise técnica' },
    devolver: { de: 'triagem', para: 'pendencia', campo: 'pendencia', texto: t => 'Devolvido com pendência: ' + t },
    apto: { de: 'analise', para: 'aprovacao', campo: 'parecer', texto: () => 'Parecer técnico: laudo apto' },
    inapto: { de: 'analise', para: 'indeferido', campo: 'parecer', texto: () => 'Parecer técnico: laudo não apto' }
  };
  async function transicao(pid, acao, texto) {
    const a = ACOES[acao];
    const p = await obterPedido(pid);
    if (p.status !== a.de) throw new Error('O pedido mudou de etapa. Atualize a tela.');
    const b = F.writeBatch(db);
    const lid = novoLog(b, pid, p.protocolo, a.texto(texto));
    const upd = { status: a.para, atualizadoEm: F.serverTimestamp(), ultimoLog: lid };
    if (a.campo) upd[a.campo] = texto;
    b.update(ref('pedidos', pid), upd);
    await b.commit();
  }

  async function emitir(pid) {
    return F.runTransaction(db, async tx => {
      const pr = ref('pedidos', pid);
      const p = (await tx.get(pr)).data();
      if (p.status !== 'aprovacao') throw new Error('O pedido não está aguardando aprovação.');
      const emissao = hoje(), ano = emissao.slice(0, 4);
      const cr = ref('contadores', 'carteiras-' + ano);
      const cs = await tx.get(cr);
      const n = cs.exists() ? cs.data().n + 1 : 1;
      const numero = `RN-RFE-${ano}-${pad(n, 5)}`;
      const token = gerarToken();
      const carteira = { numero, emissao, validade: mais5(emissao), token };
      tx.set(cr, { n });
      tx.set(ref('verificacoes', token), { nome: abrevia(p.pessoa.nome), numero, validade: carteira.validade, situacao: 'valida', foto: p.foto, emissor: ORGAO, atualizadoEm: F.serverTimestamp() });
      const lr = F.doc(F.collection(db, 'auditoria'));
      tx.set(lr, { pedido: pid, protocolo: p.protocolo, uid: auth.currentUser.uid, nome: cachePerfil.nome, perfil: cachePerfil.perfil, acao: 'Carteira emitida ' + numero, t: F.serverTimestamp() });
      tx.update(pr, { status: 'emitida', carteira, atualizadoEm: F.serverTimestamp(), ultimoLog: lr.id });
      return carteira;
    });
  }

  async function renovar(pid) {
    const p = await obterPedido(pid);
    if (p.status !== 'emitida') throw new Error('Só uma carteira emitida pode ser renovada.');
    const emissao = hoje(), token = gerarToken();
    const carteira = { numero: p.carteira.numero, emissao, validade: mais5(emissao), token };
    const b = F.writeBatch(db);
    b.update(ref('verificacoes', p.carteira.token), { situacao: 'substituida', atualizadoEm: F.serverTimestamp() });
    b.set(ref('verificacoes', token), { nome: abrevia(p.pessoa.nome), numero: carteira.numero, validade: carteira.validade, situacao: 'valida', foto: p.foto, emissor: ORGAO, atualizadoEm: F.serverTimestamp() });
    const lid = novoLog(b, pid, p.protocolo, 'Carteira renovada com o mesmo número; QR anterior invalidado');
    b.update(ref('pedidos', pid), { carteira, atualizadoEm: F.serverTimestamp(), ultimoLog: lid });
    await b.commit();
    return carteira;
  }

  async function cancelar(pid, motivo) {
    const p = await obterPedido(pid);
    const b = F.writeBatch(db);
    b.update(ref('verificacoes', p.carteira.token), { situacao: 'cancelada', atualizadoEm: F.serverTimestamp() });
    const lid = novoLog(b, pid, p.protocolo, 'Carteira cancelada: ' + motivo);
    b.update(ref('pedidos', pid), { status: 'cancelada', motivo, atualizadoEm: F.serverTimestamp(), ultimoLog: lid });
    await b.commit();
  }

  async function verificar(token) {
    const s = await F.getDoc(ref('verificacoes', token));
    return s.exists() ? s.data() : null;
  }
  async function listarEquipe() {
    const r = await F.getDocs(F.collection(db, 'usuarios'));
    return r.docs.map(d => ({ uid: d.id, ...d.data() }));
  }
  async function definirPerfil(uid, perfil) { await F.updateDoc(ref('usuarios', uid), { perfil }); }

  return { meuUsuario, ehServidor, perfilAtual: () => cachePerfil, registrarServidor, criarPedido, enviarArquivo, concluirEnvio, obterPedido, listarMeus, listarTodos, listarArquivos, lerArquivo, registrar, auditoria, transicao, emitir, renovar, cancelar, verificar, listarEquipe, definirPerfil };
}
