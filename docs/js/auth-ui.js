// Entrada, criação de conta, confirmação de e-mail e senha esquecida.
import { F, auth, configurado } from './firebase-init.js';
import { $, esc, erroAmigavel } from './comum.js';

export function iniciarAuth({ pedirNome, aoEntrar, aoSair }) {
  if (!configurado) { $('naoconf').classList.remove('hidden'); return; }
  let criar = false;
  const modo = c => {
    criar = c; $('a-t1').setAttribute('aria-pressed', !c); $('a-t2').setAttribute('aria-pressed', c);
    $('a-ok').textContent = c ? 'Criar conta' : 'Entrar'; $('a-nomel').classList.toggle('hidden', !(c && pedirNome));
    $('a-senha').autocomplete = c ? 'new-password' : 'current-password'; $('a-esq').classList.toggle('hidden', c); $('a-res').innerHTML = '';
  };
  const res = (id, t, ok) => { $(id).innerHTML = `<div class="msg ${ok ? 'ok' : 'bad'}">${esc(t)}</div>`; };
  $('a-t1').onclick = () => modo(false);
  $('a-t2').onclick = () => modo(true);
  $('a-senha').addEventListener('keydown', e => { if (e.key === 'Enter') $('a-ok').click(); });
  $('a-ok').onclick = async () => {
    const email = $('a-email').value.trim(), senha = $('a-senha').value, nome = $('a-nome').value.trim();
    if (!email || !senha) return res('a-res', 'Preencha e-mail e senha.');
    if (criar && pedirNome && nome.split(/\s+/).length < 2) return res('a-res', 'Escreva seu nome completo.');
    $('a-ok').disabled = true;
    try {
      if (criar) {
        const c = await F.createUserWithEmailAndPassword(auth, email, senha);
        if (nome) await F.updateProfile(c.user, { displayName: nome });
        await F.sendEmailVerification(c.user);
      } else await F.signInWithEmailAndPassword(auth, email, senha);
    } catch (e) { res('a-res', erroAmigavel(e)); }
    finally { $('a-ok').disabled = false; }
  };
  $('a-esq').onclick = async () => {
    const email = $('a-email').value.trim();
    if (!email) return res('a-res', 'Escreva o seu e-mail no campo acima e toque de novo em Esqueci a senha.');
    try { await F.sendPasswordResetEmail(auth, email); res('a-res', 'Se houver uma conta com este e-mail, enviamos um link para criar uma senha nova.', true); }
    catch (e) { res('a-res', erroAmigavel(e)); }
  };
  $('v-ja').onclick = async () => {
    await F.reload(auth.currentUser);
    await auth.currentUser.getIdToken(true);
    if (auth.currentUser.emailVerified) mostrar(auth.currentUser); else res('v-res', 'Ainda não aparece como confirmado. Abra o link do e-mail e tente de novo.');
  };
  $('v-reenv').onclick = async () => { try { await F.sendEmailVerification(auth.currentUser); res('v-res', 'Enviamos de novo.', true); } catch (e) { res('v-res', erroAmigavel(e)); } };
  $('sair').onclick = () => F.signOut(auth);

  function mostrar(u) {
    $('auth').classList.toggle('hidden', !!u);
    $('verif').classList.toggle('hidden', !u || u.emailVerified);
    $('user').classList.toggle('hidden', !u);
    $('useremail').textContent = u ? (u.displayName ? u.displayName + ' · ' : '') + u.email : '';
    if (u && u.emailVerified) aoEntrar(u); else aoSair && aoSair(u);
    if (u && !u.emailVerified) $('v-email').textContent = u.email;
  }
  F.onAuthStateChanged(auth, mostrar);
}
