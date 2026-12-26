// Gera o PDF da carteira (frente e verso em tamanho real, numa folha A4) e a imagem da carteira digital.
import { frente, verso, digital, situacao } from './comum.js';

const carregados = {};
function script(src) {
  if (!carregados[src]) carregados[src] = new Promise((ok, erro) => {
    const s = document.createElement('script');
    s.src = src; s.onload = ok; s.onerror = () => erro(new Error('Não foi possível carregar ' + src));
    document.head.appendChild(s);
  });
  return carregados[src];
}
async function libs() {
  await Promise.all([script('js/vendor/html2canvas.min.js'), script('js/vendor/jspdf.umd.min.js')]);
  return { h2c: window.html2canvas, JsPDF: window.jspdf.jsPDF };
}

// Monta as faces fora da tela, numa largura fixa, para a captura sair nítida e igual em qualquer aparelho.
function palco(html, largura) {
  const d = document.createElement('div');
  d.setAttribute('aria-hidden', 'true');
  d.style.cssText = `position:fixed;left:-10000px;top:0;width:${largura}px;background:#fff;padding:0;z-index:-1`;
  d.innerHTML = html;
  document.body.appendChild(d);
  return d;
}
async function imagensProntas(el) {
  await Promise.all([...el.querySelectorAll('img')].map(i => i.complete ? null : new Promise(r => { i.onload = i.onerror = r; })));
  if (document.fonts && document.fonts.ready) await document.fonts.ready;
}
// JPEG em ~380 dpi: nítido na impressão e com o PDF abaixo de 1 MB.
async function capturar(h2c, el) {
  const c = await h2c(el, { scale: 2, backgroundColor: '#ffffff', useCORS: true, logging: false });
  return c.toDataURL('image/jpeg', 0.9);
}

export async function gerarPdf(p, dirigente) {
  const { h2c, JsPDF } = await libs();
  const d = palco(frente(p) + verso(p, dirigente), 640);
  try {
    d.querySelectorAll('.cw').forEach(c => { c.style.width = '640px'; c.style.maxWidth = 'none'; c.style.marginBottom = '24px'; });
    d.querySelectorAll('.card').forEach(c => { c.style.boxShadow = 'none'; });
    await imagensProntas(d);
    const [f, v] = d.querySelectorAll('.card');
    const imgF = await capturar(h2c, f), imgV = await capturar(h2c, v);
    const pdf = new JsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: true });
    const W = 85.6, H = 54, x = (210 - W) / 2, y1 = 42, y2 = y1 + H + 16;
    pdf.setFont('helvetica', 'bold'); pdf.setFontSize(14); pdf.setTextColor(17, 72, 143);
    pdf.text('CIPTEA · Secretaria Municipal de Saúde de Rafael Fernandes/RN', 105, 18, { align: 'center' });
    pdf.setFont('helvetica', 'normal'); pdf.setFontSize(10); pdf.setTextColor(60, 70, 90);
    pdf.text(`Carteira ${p.carteira.numero} · ${p.pessoa.nome}`, 105, 25, { align: 'center' });
    pdf.text('Imprima em tamanho real (100%), sem ajustar à página. Recorte nas linhas, cole frente e verso e plastifique.', 105, 31, { align: 'center', maxWidth: 180 });
    const corte = (yy) => {
      pdf.setDrawColor(150); pdf.setLineWidth(0.2); pdf.setLineDashPattern([1.5, 1.5], 0);
      pdf.rect(x - 0.5, yy - 0.5, W + 1, H + 1);
      pdf.setLineDashPattern([], 0);
    };
    pdf.addImage(imgF, 'JPEG', x, y1, W, H); corte(y1);
    pdf.addImage(imgV, 'JPEG', x, y2, W, H); corte(y2);
    pdf.setFontSize(8); pdf.setTextColor(110);
    pdf.text('Frente', x, y1 - 2); pdf.text('Verso', x, y2 - 2);
    if (situacao(p) === 'cancelada') {
      pdf.setTextColor(200, 30, 30); pdf.setFont('helvetica', 'bold'); pdf.setFontSize(40);
      pdf.text('CANCELADA', 105, y2 + H + 24, { align: 'center' });
      pdf.setFontSize(10); pdf.setFont('helvetica', 'normal');
      pdf.text('Esta carteira foi cancelada e não tem validade. O QR Code mostra a situação atual.', 105, y2 + H + 32, { align: 'center' });
    }
    pdf.setFontSize(8); pdf.setTextColor(110);
    pdf.text('Gerado pelo sistema CIPTEA Rafael Fernandes. A autenticidade é conferida pelo QR Code.', 105, 287, { align: 'center' });
    return pdf;
  } finally { d.remove(); }
}

export async function baixarPdf(p, dirigente) {
  const pdf = await gerarPdf(p, dirigente);
  pdf.save(`CIPTEA-${p.carteira.numero}.pdf`);
}

export async function gerarImagemDigital(p) {
  const { h2c } = await libs();
  const d = palco(digital(p), 380);
  try {
    const ph = d.querySelector('.phone');
    ph.style.display = 'block';
    await imagensProntas(d);
    const alvo = d.querySelector('.pass') || ph;
    const c = await h2c(alvo, { scale: 2, backgroundColor: '#ffffff', useCORS: true, logging: false });
    return c.toDataURL('image/png');
  } finally { d.remove(); }
}

export async function baixarImagemDigital(p) {
  const url = await gerarImagemDigital(p);
  const a = document.createElement('a');
  a.href = url; a.download = `CIPTEA-${p.carteira.numero}-digital.png`;
  document.body.appendChild(a); a.click(); a.remove();
}
