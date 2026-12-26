// Funções compartilhadas pelas páginas: formatação, carteira, QR Code e imagens.
import { abrevia, hoje } from './api.js';
export { abrevia, hoje };

export const $ = i => document.getElementById(i);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const br = s => { if (!s) return ''; const [y, m, d] = String(s).split('-'); return d + '/' + m + '/' + y; };
export const quando = ts => { if (!ts || !ts.toDate) return ''; const d = ts.toDate(); const p = n => String(n).padStart(2, '0'); return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`; };
export const idade = s => { if (!s) return ''; const [y, m, d] = s.split('-').map(Number); const t = new Date(); let a = t.getFullYear() - y; if (t.getMonth() + 1 < m || (t.getMonth() + 1 === m && t.getDate() < d)) a--; return a; };

export const ST = {
  rascunho: ['Envio não concluído', 'warn'], triagem: ['Em triagem', 'info'], pendencia: ['Pendência para corrigir', 'warn'],
  analise: ['Em análise técnica', 'info'], aprovacao: ['Aguardando aprovação', 'warn'], emitida: ['Emitida', 'ok'],
  indeferido: ['Indeferido', 'bad'], cancelada: ['Cancelada', 'bad']
};
export const pill = st => `<span class="pill ${(ST[st] || ['', ''])[1]}">${esc((ST[st] || [st])[0])}</span>`;
export const situacao = p => !p.carteira ? null : p.status === 'cancelada' ? 'cancelada' : p.carteira.validade < hoje() ? 'vencida' : 'valida';
export const SIT = { valida: ['Válida', 'ok'], vencida: ['Vencida', 'warn'], cancelada: ['Cancelada', 'bad'] };

// Endereço oficial: o QR sempre aponta para ele, mesmo que a carteira seja aberta no endereço antigo.
export const ENDERECO_OFICIAL = 'https://ciptearafaelfernandes.web.app/';
export function urlVerificar(token) {
  const local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const base = new URL('verificar.html', local ? location.href : ENDERECO_OFICIAL);
  base.search = '';
  base.searchParams.set('c', token);
  return base.toString();
}
export function qrSvg(token) {
  try { const q = window.qrcode(0, 'M'); q.addData(urlVerificar(token)); q.make(); return q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); } catch (e) { return ''; }
}

const brasao = () => '<div class="brasao"><img alt="Brasão de Rafael Fernandes" src="img/brasao.png"></div>';
export const DIRIGENTE_PADRAO = 'Dirigente da Secretaria Municipal de Saúde';

export function frente(p) {
  const c = p.carteira, pe = p.pessoa;
  return `<div class="cw"><div class="card" aria-label="Frente da carteira">${situacao(p) === 'cancelada' ? '<div class="carimbo">CANCELADA</div>' : ''}
 <div class="hd">${brasao()}<div class="org"><b>Prefeitura Municipal de Rafael Fernandes · RN</b><span>Secretaria Municipal de Saúde · SUS</span></div><div class="tt"><b>CIPTEA</b><span>Pessoa com TEA</span></div></div><div class="st"></div>
 <div class="bd"><div class="ph"><img alt="Foto" src="${esc(p.foto)}"></div>
  <div><div class="fl nm"><small>Nome</small><b>${esc(pe.nome)}</b></div>
   <div class="fl"><small>Nº da carteira</small><b>${esc(c.numero)}</b></div>
   <div class="fl"><small>Validade</small><b>${esc(br(c.validade))}</b></div></div>
  <a class="qr" href="${esc(urlVerificar(c.token))}" target="_blank" rel="noopener" title="Abrir a verificação">${qrSvg(c.token)}<small>Aponte a câmera para conferir</small></a></div>
 <div class="ft"><span>Carteira de Identificação da Pessoa com Transtorno do Espectro Autista</span><span class="lgs"><img class="sms" alt="Secretaria Municipal de Saúde" src="img/sms.jpg"><img class="susi" alt="Sistema Único de Saúde" src="img/sus.png"></span></div>
 </div></div>`;
}
export function verso(p, dirigente) {
  const c = p.carteira, pe = p.pessoa, r = p.resp;
  const F = (l, v, k) => `<div class="fl ${k || ''}"><small>${l}</small><b>${esc(v || 'Não informado')}</b></div>`;
  return `<div class="cw"><div class="card back" aria-label="Verso da carteira">${situacao(p) === 'cancelada' ? '<div class="carimbo">CANCELADA</div>' : ''}
 <div class="hd2"><span>Dados de identificação</span><b>${esc(c.numero)}</b></div>
 <div class="gr">${F('Filiação', [pe.mae, pe.pai].filter(Boolean).join(' e '), 's2')}${F('Tipo sanguíneo', pe.sangue)}
 ${F('Nascimento', br(pe.nasc) + (pe.local ? ', ' + pe.local : ''))}${F('RG ou certidão', pe.rg)}${F('CPF', pe.cpf)}
 ${F('Endereço', pe.end, 's2')}${F('Telefone', pe.tel)}
 <div class="sep">Responsável legal ou cuidador</div>
 ${r ? F('Nome', r.nome + (r.par ? ' (' + r.par + ')' : ''), 's2') + F('Documento', r.doc) + F('Telefone', r.tel) + F('E-mail', r.email, 's2') : F('Responsável', 'Não se aplica', 's3')}
 </div>
 <div class="sg"><div class="lg">Expedida pela Secretaria Municipal de Saúde de Rafael Fernandes/RN em ${esc(br(c.emissao))}. Lei nº 12.764/2012, art. 3º-A. Gratuita, renovada a cada 5 anos com o mesmo número.</div><div class="ln">${esc(dirigente || DIRIGENTE_PADRAO)}<br>Dirigente responsável</div></div><div class="st"></div>
 </div></div>`;
}
export function digital(p) {
  const c = p.carteira, pe = p.pessoa, s = situacao(p);
  return `<div class="phone" aria-label="Carteira digital"><div class="scr"><div class="pass">
 <div class="ph2">${brasao()}<div><b>CIPTEA · Rafael Fernandes/RN</b><span>Secretaria Municipal de Saúde</span></div></div><div class="st"></div>
 <div class="pb"><div class="ph"><img alt="Foto" src="${esc(p.foto)}"></div><h3>${esc(pe.nome)}</h3><div class="num">${esc(c.numero)} · válida até ${esc(br(c.validade))}</div>
 <span class="pill ${SIT[s][1]}">${SIT[s][0]}</span>
 <a class="qr" href="${esc(urlVerificar(c.token))}" target="_blank" rel="noopener">${qrSvg(c.token)}<small>Mostre este código para conferência</small></a></div>
 <div class="pf"><img alt="Secretaria Municipal de Saúde" src="img/sms.jpg"><img alt="Sistema Único de Saúde" src="img/sus.png"></div></div></div></div>`;
}

// Lê um arquivo como data URL. Imagens grandes são reduzidas para caber no limite.
export function lerArquivo(file) {
  return new Promise((res, rej) => {
    const fr = new FileReader();
    fr.onerror = () => rej(new Error('Não consegui ler o arquivo.'));
    fr.onload = () => {
      if (!/^image\//.test(file.type) || file.type === 'image/svg+xml') return res(fr.result);
      const im = new Image();
      im.onload = () => {
        const k = Math.min(1, 1800 / Math.max(im.width, im.height));
        const c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        res(c.toDataURL('image/jpeg', 0.82));
      };
      im.onerror = () => res(fr.result);
      im.src = fr.result;
    };
    fr.readAsDataURL(file);
  });
}
// Foto 3x4 recortada no centro. Devolve a data URL e o brilho médio das laterais de cima.
export function lerFoto(file) {
  return new Promise((res, rej) => {
    const fr = new FileReader();
    fr.onerror = () => rej(new Error('Não consegui ler a foto.'));
    fr.onload = () => {
      const im = new Image();
      im.onerror = () => rej(new Error('Este arquivo não parece ser uma foto.'));
      im.onload = () => {
        const W = 360, H = 480, c = document.createElement('canvas'); c.width = W; c.height = H;
        const x = c.getContext('2d'); const r = Math.max(W / im.width, H / im.height), sw = W / r, sh = H / r;
        x.drawImage(im, (im.width - sw) / 2, (im.height - sh) / 2, sw, sh, 0, 0, W, H);
        const px = x.getImageData(0, 0, W, Math.round(H * .25)).data; let s = 0, n = 0;
        for (let i = 0; i < px.length; i += 16) { const cx = (i / 4) % W; if (cx < W * .18 || cx > W * .82) { s += .299 * px[i] + .587 * px[i + 1] + .114 * px[i + 2]; n++; } }
        res({ url: c.toDataURL('image/jpeg', 0.85), brilho: n ? s / n : 255 });
      };
      im.src = fr.result;
    };
    fr.readAsDataURL(file);
  });
}
export function dataUrlParaBlob(u) {
  const [cab, dados] = u.split(','); const mime = (cab.match(/data:([^;]+)/) || [])[1] || 'application/octet-stream';
  const bin = atob(dados); const a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
  return new Blob([a], { type: mime });
}
let tt;
export function aviso(t) { let e = $('toast'); if (!e) { e = document.createElement('div'); e.id = 'toast'; e.className = 'toast'; e.setAttribute('role', 'status'); document.body.appendChild(e); } e.textContent = t; e.hidden = false; clearTimeout(tt); tt = setTimeout(() => { e.hidden = true; }, 5000); }
export function erroAmigavel(e) {
  const m = String(e && (e.code || e.message) || e);
  if (/permission/i.test(m)) return 'Você não tem permissão para esta ação. Confira se entrou com a conta certa.';
  if (/auth\/invalid-credential|wrong-password|user-not-found|invalid-login/i.test(m)) return 'E-mail ou senha não conferem.';
  if (/email-already-in-use/.test(m)) return 'Já existe uma conta com este e-mail. Use a opção Entrar.';
  if (/weak-password/.test(m)) return 'A senha precisa ter pelo menos 6 caracteres.';
  if (/invalid-email/.test(m)) return 'Este e-mail não parece válido.';
  if (/too-many-requests/.test(m)) return 'Muitas tentativas seguidas. Espere alguns minutos e tente de novo.';
  if (/network|unavailable|offline/i.test(m)) return 'Sem conexão com a internet. Tente de novo em instantes.';
  return e && e.message ? e.message : 'Algo deu errado. Tente de novo.';
}
