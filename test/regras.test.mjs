// Testes das regras de segurança no emulador do Firestore.
// Rodar: firebase emulators:exec --only firestore --project demo-ciptea "node test/regras.test.mjs"
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import * as F from 'firebase/firestore';
import { readFileSync } from 'node:fs';
import { criarApi } from '../docs/js/api.js';

const env = await initializeTestEnvironment({ projectId: 'demo-ciptea', firestore: { rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8'), host: '127.0.0.1', port: 8080 } });
await env.clearFirestore();
let ok = 0, falhas = 0;
async function t(nome, fn) { try { await fn(); ok++; console.log('OK   ' + nome); } catch (e) { falhas++; console.log('FALHA ' + nome + ': ' + (e.message || e)); } }

function quem(uid, email, verificado = true) {
  const ctx = env.authenticatedContext(uid, { email, email_verified: verificado });
  const db = ctx.firestore();
  const api = criarApi(F, db, { currentUser: { uid, email } });
  return { db, api, uid };
}
const pessoa = { nome: 'Sofia Valentina Freitas', nasc: '2020-09-12', local: 'Pau dos Ferros/RN', mae: 'Juliana Freitas Costa', pai: '', rg: 'Certidão 000', cpf: '000.666.555-88', sangue: 'A+', tel: '(84) 90000-0808', end: 'Rua Projetada D, 30, Centro' };
const resp = { nome: 'Juliana Freitas Costa', par: 'Mãe', doc: 'RG 0.001', tel: '(84) 90000-0808', email: 'juliana@exemplo.com' };
const foto = 'data:image/jpeg;base64,' + 'A'.repeat(2000);

// servidores semeados sem regras
await env.withSecurityRulesDisabled(async c => {
  const db = c.firestore();
  const s = (uid, nome, perfil) => F.setDoc(F.doc(db, 'usuarios', uid), { nome, email: uid + '@exemplo.gov', perfil, criadoEm: F.Timestamp.now() });
  await s('ate', 'Marta Alves', 'atendente'); await s('ana', 'Lívia Rocha', 'analista');
  await s('dir', 'Carlos Medeiros', 'dirigente'); await s('enc', 'Renata Lopes', 'encarregado'); await s('pen', 'Novo Servidor', 'pendente');
});
const fam = quem('fam1', 'fam1@exemplo.com'), outra = quem('fam2', 'fam2@exemplo.com'), naover = quem('fam3', 'fam3@exemplo.com', false);
const ate = quem('ate', 'ate@exemplo.gov'), ana = quem('ana', 'ana@exemplo.gov'), dir = quem('dir', 'dir@exemplo.gov'), enc = quem('enc', 'enc@exemplo.gov'), pen = quem('pen', 'pen@exemplo.gov');
for (const x of [ate, ana, dir, enc, pen]) await x.api.meuUsuario();
const anon = env.unauthenticatedContext().firestore();

let pid, laudoId, cart1;
await t('família cria pedido em rascunho', async () => { ({ pid } = await fam.api.criarPedido({ pessoa, resp, foto, origem: 'online' })); });
await t('e-mail não confirmado não cria pedido', () => assertFails(naover.api.criarPedido({ pessoa, resp, foto, origem: 'online' })));
await t('família não cria pedido no nome de outra pessoa', async () => {
  const b = F.writeBatch(fam.db); const r = F.doc(F.collection(fam.db, 'pedidos')); const l = F.doc(F.collection(fam.db, 'auditoria'));
  b.set(l, { pedido: r.id, protocolo: '2026-AAAAAA', uid: 'fam1', nome: 'x', perfil: 'familia', acao: 'x', t: F.serverTimestamp() });
  b.set(r, { protocolo: '2026-AAAAAA', dono: 'fam2', origem: 'online', criadoPor: 'fam1', status: 'rascunho', criadoEm: F.serverTimestamp(), atualizadoEm: F.serverTimestamp(), pessoa, resp, foto, docs: {}, pendencia: '', parecer: '', motivo: '', carteira: null, ultimoLog: l.id });
  await assertFails(b.commit());
});
await t('família não cria pedido já em triagem', async () => {
  const b = F.writeBatch(fam.db); const r = F.doc(F.collection(fam.db, 'pedidos')); const l = F.doc(F.collection(fam.db, 'auditoria'));
  b.set(l, { pedido: r.id, protocolo: '2026-AAAAAB', uid: 'fam1', nome: 'x', perfil: 'familia', acao: 'x', t: F.serverTimestamp() });
  b.set(r, { protocolo: '2026-AAAAAB', dono: 'fam1', origem: 'online', criadoPor: 'fam1', status: 'triagem', criadoEm: F.serverTimestamp(), atualizadoEm: F.serverTimestamp(), pessoa, resp, foto, docs: {}, pendencia: '', parecer: '', motivo: '', carteira: null, ultimoLog: l.id });
  await assertFails(b.commit());
});
await t('pedido sem registro de auditoria é recusado', () => assertFails(F.setDoc(F.doc(fam.db, 'pedidos', 'semlog'), { protocolo: '2026-AAAAAC', dono: 'fam1', origem: 'online', criadoPor: 'fam1', status: 'rascunho', criadoEm: F.serverTimestamp(), atualizadoEm: F.serverTimestamp(), pessoa, resp, foto, docs: {}, pendencia: '', parecer: '', motivo: '', carteira: null, ultimoLog: 'naoexiste' })));
await t('família envia laudo em partes', async () => { laudoId = await fam.api.enviarArquivo(pid, 'laudo', 'laudo.pdf', 'application/pdf', 'data:application/pdf;base64,' + 'B'.repeat(1900000)); });
await t('família envia os outros documentos', async () => { await fam.api.enviarArquivo(pid, 'docpessoa', 'certidao.jpg', 'image/jpeg', 'data:image/jpeg;base64,CCC'); await fam.api.enviarArquivo(pid, 'residencia', 'conta.pdf', 'application/pdf', 'data:application/pdf;base64,DDD'); });
await t('outra família não envia arquivo no pedido', () => assertFails(outra.api.enviarArquivo(pid, 'laudo', 'x.pdf', 'application/pdf', 'data:x')));
await t('família conclui o envio', () => fam.api.concluirEnvio(pid, { docs: { laudo: { aid: laudoId, nome: 'laudo.pdf' } } }));
await t('família lê o próprio pedido', async () => { const p = await fam.api.obterPedido(pid); if (p.status !== 'triagem') throw new Error(p.status); });
await t('família lista os próprios pedidos', async () => { const l = await fam.api.listarMeus(); if (l.length !== 1) throw new Error(l.length); });
await t('outra família não lê o pedido', () => assertFails(F.getDoc(F.doc(outra.db, 'pedidos', pid))));
await t('visitante sem login não lê pedido', () => assertFails(F.getDoc(F.doc(anon, 'pedidos', pid))));
await t('servidor pendente não lê pedidos', () => assertFails(F.getDoc(F.doc(pen.db, 'pedidos', pid))));
await t('família não altera pedido em triagem', () => assertFails(fam.api.concluirEnvio(pid, { foto })));
await t('família não muda o status por conta própria', async () => {
  const b = F.writeBatch(fam.db); const l = F.doc(F.collection(fam.db, 'auditoria'));
  b.set(l, { pedido: pid, protocolo: 'x', uid: 'fam1', nome: 'x', perfil: 'familia', acao: 'x', t: F.serverTimestamp() });
  b.update(F.doc(fam.db, 'pedidos', pid), { status: 'aprovacao', atualizadoEm: F.serverTimestamp(), ultimoLog: l.id });
  await assertFails(b.commit());
});
await t('atendente não abre o laudo', async () => { const arqs = await ate.api.listarArquivos(pid); const l = arqs.find(a => a.tipo === 'laudo'); await assertFails(ate.api.lerArquivo(pid, l)); });
await t('atendente abre os outros documentos', async () => { const arqs = await ate.api.listarArquivos(pid); const d = arqs.find(a => a.tipo === 'docpessoa'); const txt = await ate.api.lerArquivo(pid, d); if (!txt.endsWith('CCC')) throw new Error('conteúdo'); });
await t('atendente devolve com pendência', () => ate.api.transicao(pid, 'devolver', 'Foto com fundo escuro'));
await t('família corrige a pendência', async () => { await fam.api.concluirEnvio(pid, { foto }); const p = await fam.api.obterPedido(pid); if (p.status !== 'triagem' || p.pendencia !== '') throw new Error(p.status); });
await t('atendente confere documentos', () => ate.api.transicao(pid, 'conferir'));
await t('atendente não dá parecer técnico', () => assertFails(ate.api.transicao(pid, 'apto', 'ok')));
await t('analista abre o laudo inteiro', async () => { const arqs = await ana.api.listarArquivos(pid); const l = arqs.find(a => a.tipo === 'laudo'); if (l.partes !== 3) throw new Error('partes ' + l.partes); const txt = await ana.api.lerArquivo(pid, l); if (txt.length !== 'data:application/pdf;base64,'.length + 1900000) throw new Error('tamanho ' + txt.length); });
await t('abertura do laudo fica na auditoria', async () => { const a = await enc.api.auditoria(pid); if (!a.some(x => x.acao === 'Laudo visualizado' && x.uid === 'ana')) throw new Error('sem registro'); });
await t('família abre o próprio laudo', async () => { const arqs = await fam.api.listarArquivos(pid); await fam.api.lerArquivo(pid, arqs.find(a => a.tipo === 'laudo')); });
await t('outra família não abre o laudo', () => assertFails(F.getDoc(F.doc(outra.db, 'pedidos', pid, 'arquivos', laudoId, 'partes', '0'))));
await t('analista dá parecer apto', () => ana.api.transicao(pid, 'apto', 'Laudo com CID F84.0, CRM e assinatura conferidos.'));
await t('analista não emite carteira', async () => { await assertFails(ana.api.emitir(pid)); });
await t('encarregado não emite', async () => { await enc.api.meuUsuario(); await assertFails(enc.api.emitir(pid)); });
await t('emissão com número inventado é recusada', async () => {
  const b = F.writeBatch(dir.db); const l = F.doc(F.collection(dir.db, 'auditoria')); const tok = 'A'.repeat(26);
  b.set(l, { pedido: pid, protocolo: 'x', uid: 'dir', nome: 'Carlos Medeiros', perfil: 'dirigente', acao: 'x', t: F.serverTimestamp() });
  b.set(F.doc(dir.db, 'verificacoes', tok), { nome: 'x', numero: 'RN-RFE-2026-00099', validade: '2031-01-01', situacao: 'valida', foto: '', emissor: 'x', atualizadoEm: F.serverTimestamp() });
  b.update(F.doc(dir.db, 'pedidos', pid), { status: 'emitida', carteira: { numero: 'RN-RFE-2026-00099', emissao: '2026-01-01', validade: '2031-01-01', token: tok }, atualizadoEm: F.serverTimestamp(), ultimoLog: l.id });
  await assertFails(b.commit());
});
await t('dirigente emite a carteira 00001', async () => { cart1 = await dir.api.emitir(pid); if (!/-00001$/.test(cart1.numero)) throw new Error(cart1.numero); });
await t('verificação pública sem login funciona', async () => { const v = (await F.getDoc(F.doc(anon, 'verificacoes', cart1.token))).data(); if (v.situacao !== 'valida' || v.nome !== 'Sofia V. Freitas' || 'cpf' in v) throw new Error(JSON.stringify(v).slice(0, 80)); });
await t('ninguém lista as verificações', () => assertFails(F.getDocs(F.collection(anon, 'verificacoes'))));
await t('atendente não cria verificação', () => assertFails(F.setDoc(F.doc(ate.db, 'verificacoes', 'B'.repeat(26)), { nome: 'x', numero: 'x', validade: 'x', situacao: 'valida', foto: '', emissor: 'x', atualizadoEm: F.serverTimestamp() })));
let pid2;
await t('segundo pedido no balcão até a emissão 00002', async () => {
  ({ pid: pid2 } = await ate.api.criarPedido({ pessoa: { ...pessoa, nome: 'Davi Lucas Rocha' }, resp, foto, origem: 'balcao' }));
  await ate.api.concluirEnvio(pid2, {}); await ate.api.transicao(pid2, 'conferir'); await ana.api.transicao(pid2, 'apto', 'Laudo apto');
  const c = await dir.api.emitir(pid2); if (!/-00002$/.test(c.numero)) throw new Error(c.numero);
});
await t('renovação mantém o número e invalida o QR antigo', async () => {
  const c = await dir.api.renovar(pid); if (c.numero !== cart1.numero || c.token === cart1.token) throw new Error('número ou código');
  const velho = (await F.getDoc(F.doc(anon, 'verificacoes', cart1.token))).data(); if (velho.situacao !== 'substituida') throw new Error(velho.situacao);
  cart1 = c;
});
await t('atendente não cancela', () => assertFails(ate.api.cancelar(pid, 'teste')));
await t('dirigente cancela e o QR mostra cancelada', async () => { await dir.api.cancelar(pid, 'Mudança de município'); const v = (await F.getDoc(F.doc(anon, 'verificacoes', cart1.token))).data(); if (v.situacao !== 'cancelada') throw new Error(v.situacao); });
await t('auditoria não pode ser editada', async () => { const a = await enc.api.auditoria(pid); await assertFails(F.updateDoc(F.doc(dir.db, 'auditoria', a[0].id), { acao: 'alterado' })); });
await t('auditoria não pode ser apagada', async () => { const a = await enc.api.auditoria(pid); await assertFails(F.deleteDoc(F.doc(dir.db, 'auditoria', a[0].id))); });
await t('família não lê a auditoria', () => assertFails(F.getDocs(F.collection(fam.db, 'auditoria'))));
await t('pedido não pode ser apagado', () => assertFails(F.deleteDoc(F.doc(dir.db, 'pedidos', pid))));
await t('novo servidor se cadastra como pendente', async () => { const n = quem('novo', 'novo@exemplo.gov'); await n.api.registrarServidor('Servidor Novo'); });
await t('novo servidor não se dá perfil sozinho', async () => { const n = quem('novo2', 'novo2@exemplo.gov'); await assertFails(F.setDoc(F.doc(n.db, 'usuarios', 'novo2'), { nome: 'x', email: 'novo2@exemplo.gov', perfil: 'dirigente', criadoEm: F.serverTimestamp() })); });
await t('dirigente libera o perfil do novo servidor', () => dir.api.definirPerfil('novo', 'atendente'));
await t('dirigente não muda o próprio perfil', () => assertFails(dir.api.definirPerfil('dir', 'encarregado')));
await t('atendente não libera perfis', () => assertFails(ate.api.definirPerfil('pen', 'dirigente')));
await t('encarregado vê a auditoria geral', async () => { const a = await enc.api.auditoria(); if (a.length < 10) throw new Error(a.length); });

console.log(`\n${ok} passaram, ${falhas} falharam`);
await env.cleanup();
process.exit(falhas ? 1 : 0);
