'use strict';

const semMovimento = matchMedia('(prefers-reduced-motion: reduce)');
const MINIMO = 235; // primeira coordenada do jogo que aparece no mapa
const CAMPOS = 530; // campos por lado

/* ---- Mapa: cada aldeia é desenhada à resolução do ecrã, por isso nunca perde nitidez ---- */
const tela = document.getElementById('mapa');
const pincel = tela.getContext('2d', { alpha: false });
const terra = new Image();
const CORES = [null, '#5f8a66', '#e9dfbd', '#f4c542', '#58a6ff', '#eb5c50', '#b284ff', '#3ccdbe', '#ff9646'];
let aldeias = []; // por categoria: [x, y, x, y, …]

/** Uma aldeia vista de perto é uma casa; de longe, um ponto. */
function carimbo(cor, lado, barbara) {
  const c = document.createElement('canvas');
  const n = c.width = c.height = Math.max(1, Math.ceil(lado));
  const g = c.getContext('2d');
  const m = (n - lado) / 2;
  const p = (x, y) => [m + x * lado, m + y * lado];
  if (barbara) g.globalAlpha = lado < 7 ? 0.5 : 0.75;
  if (lado < 7) {
    g.fillStyle = cor;
    g.beginPath(); g.roundRect(...p(.12, .12), lado * .76, lado * .76, lado * .22); g.fill();
    return c;
  }
  g.fillStyle = 'rgba(4,18,10,.4)';
  g.beginPath(); g.ellipse(...p(.54, .86), lado * .4, lado * .1, 0, 0, 7); g.fill();
  g.fillStyle = barbara ? '#46684c' : '#fbf3dc';
  g.fillRect(...p(.22, .46), lado * .56, lado * .4);
  g.fillStyle = 'rgba(40,24,8,.75)';
  g.fillRect(...p(.43, .62), lado * .14, lado * .24);
  g.fillStyle = cor;
  g.beginPath(); g.moveTo(...p(.5, .1)); g.lineTo(...p(.92, .5)); g.lineTo(...p(.08, .5)); g.fill();
  g.fillStyle = 'rgba(0,0,0,.2)';
  g.beginPath(); g.moveTo(...p(.5, .1)); g.lineTo(...p(.92, .5)); g.lineTo(...p(.5, .5)); g.fill();
  return c;
}

/** Desenha o mundo com o ponto (cx, cy) no centro; campo é o lado de cada campo em píxeis. */
function pintar(g, l, a, cx, cy, campo) {
  const ox = l / 2 - (cx - MINIMO) * campo, oy = a / 2 - (cy - MINIMO) * campo;
  g.fillStyle = '#143824';
  g.fillRect(0, 0, l, a);
  if (terra.complete && terra.naturalWidth) g.drawImage(terra, ox, oy, CAMPOS * campo, CAMPOS * campo);
  g.lineWidth = 1;
  g.strokeStyle = 'rgba(247,239,216,.1)';
  g.beginPath();
  for (let c = 300; c < MINIMO + CAMPOS; c += 100) { // fronteiras dos continentes
    const x = Math.round(ox + (c - MINIMO) * campo) + .5, y = Math.round(oy + (c - MINIMO) * campo) + .5;
    g.moveTo(x, 0); g.lineTo(x, a); g.moveTo(0, y); g.lineTo(l, y);
  }
  g.stroke();
  aldeias.forEach((pontos, tipo) => {
    if (!tipo) return;
    const s = carimbo(CORES[tipo], campo * (tipo === 1 ? 1 : tipo === 2 ? 1.15 : 1.45), tipo === 1);
    const d = (campo - s.width) / 2;
    for (let i = 0; i < pontos.length; i += 2) {
      const x = ox + pontos[i] * campo + d, y = oy + pontos[i + 1] * campo + d;
      if (x > -campo && y > -campo && x < l && y < a) g.drawImage(s, x, y);
    }
  });
}

/* ---- Câmara: cada secção olha para uma zona do mundo ---- */
let vista = null; // { cx, cy, campo } com campo em píxeis CSS
let atual = document.querySelector('[data-camara]');
let animacao = 0;

function alvo() {
  const s = semMovimento.matches ? document.querySelector('[data-camara]') : atual;
  const [cx, cy, zoom] = s.dataset.camara.split(',').map(Number);
  const campo = Math.max(innerWidth, innerHeight) / CAMPOS * zoom;
  const limitar = (c, lado) => {
    const meio = lado / 2 / campo;
    return Math.min(MINIMO + CAMPOS - meio, Math.max(MINIMO + meio, c));
  };
  return { cx: limitar(cx, innerWidth), cy: limitar(cy, innerHeight), campo };
}

function mostrar(v) {
  vista = v;
  const ppp = Math.min(devicePixelRatio || 1, 2);
  const l = Math.round(innerWidth * ppp), a = Math.round(innerHeight * ppp);
  if (tela.width !== l || tela.height !== a) { tela.width = l; tela.height = a; }
  pintar(pincel, l, a, v.cx, v.cy, v.campo * ppp);
}

function viajar() {
  cancelAnimationFrame(animacao);
  const de = vista, para = alvo();
  if (!de || semMovimento.matches || !aldeias.length) return mostrar(para);
  const inicio = performance.now();
  const passo = (agora) => {
    const t = Math.min(1, Math.max(0, (agora - inicio) / 1400));
    const e = t < .5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2;
    const meio = (x, y) => x + (y - x) * e;
    mostrar({ cx: meio(de.cx, para.cx), cy: meio(de.cy, para.cy), campo: de.campo * (para.campo / de.campo) ** e });
    if (t < 1) animacao = requestAnimationFrame(passo);
  };
  animacao = requestAnimationFrame(passo);
}

const redesenhar = () => { cancelAnimationFrame(animacao); mostrar(alvo()); };
redesenhar();
terra.onload = redesenhar;
terra.src = 'img/terra.webp';
fetch('img/mundo.bin.gz')
  .then((r) => { if (!r.ok) throw new Error(r.status); return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); })
  .then((b) => {
    const novas = CORES.map(() => []);
    new Uint8Array(b).forEach((tipo, i) => { if (tipo) novas[tipo].push(i % CAMPOS, Math.floor(i / CAMPOS)); });
    aldeias = novas;
    redesenhar();
  })
  .catch(() => { /* fica só o terreno */ });
addEventListener('resize', redesenhar);
const observador = new IntersectionObserver((entradas) => {
  for (const e of entradas) if (e.isIntersecting && e.target !== atual) { atual = e.target; viajar(); }
}, { rootMargin: '-50% 0px -50% 0px' });
document.querySelectorAll('[data-camara]').forEach((s) => observador.observe(s));

/* ---- Refração nas margens do vidro. Só o Chromium aceita filtros SVG em backdrop-filter. ---- */
if (navigator.userAgentData && !matchMedia('(prefers-reduced-transparency: reduce)').matches) {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.getElementById('filtros');
  const MARGEM = 32; // largura da zona curva, em px
  const FORCA = 110;

  const desenharMapa = (l, a, raio) => {
    const c = document.createElement('canvas');
    c.width = l; c.height = a;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(l, a);
    const d = img.data;
    for (let y = 0, i = 0; y < a; y++) {
      for (let x = 0; x < l; x++, i += 4) {
        const px = x + 0.5 - l / 2, py = y + 0.5 - a / 2;
        const qx = Math.abs(px) - (l / 2 - raio), qy = Math.abs(py) - (a / 2 - raio);
        let nx = 0, ny = 0, dentro;
        if (qx > 0 && qy > 0) {
          const h = Math.hypot(qx, qy) || 1;
          dentro = raio - h; nx = qx / h; ny = qy / h;
        } else if (qx > qy) { dentro = raio - qx; nx = 1; } else { dentro = raio - qy; ny = 1; }
        const t = Math.min(1, Math.max(0, 1 - dentro / MARGEM));
        const m = t * t * 127;
        d[i] = 128 - Math.sign(px) * nx * m;
        d[i + 1] = 128 - Math.sign(py) * ny * m;
        d[i + 2] = 128; d[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return c.toDataURL();
  };

  const criar = (nome, atributos, pai) => {
    const e = document.createElementNS(NS, nome);
    for (const [k, v] of Object.entries(atributos)) e.setAttribute(k, v);
    pai.append(e);
    return e;
  };

  const atualizar = (el, n) => {
    const l = Math.round(el.offsetWidth), a = Math.round(el.offsetHeight);
    if (!l || !a || el.dataset.medida === `${l}x${a}`) return;
    el.dataset.medida = `${l}x${a}`;
    const raio = Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, l / 2, a / 2);
    document.getElementById(`vidro${n}`)?.remove();
    const f = criar('filter', { id: `vidro${n}`, x: 0, y: 0, width: l, height: a, filterUnits: 'userSpaceOnUse', primitiveUnits: 'userSpaceOnUse', 'color-interpolation-filters': 'sRGB' }, svg);
    criar('feImage', { href: desenharMapa(l, a, raio), x: 0, y: 0, width: l, height: a, result: 'mapa' }, f);
    criar('feGaussianBlur', { in: 'SourceGraphic', stdDeviation: 3.5, result: 'suave' }, f);
    criar('feDisplacementMap', { in: 'suave', in2: 'mapa', scale: FORCA, xChannelSelector: 'R', yChannelSelector: 'G' }, f);
    el.style.setProperty('--refracao', `url(#vidro${n})`);
  };

  const vidros = [...document.querySelectorAll('.vidro')];
  const medidor = new ResizeObserver((es) => es.forEach((e) => atualizar(e.target, vidros.indexOf(e.target))));
  vidros.forEach((v) => medidor.observe(v));
}

/* ---- Lente sobre o mapa, na abertura ---- */
if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
  const lente = document.getElementById('lente');
  const abertura = document.querySelector('.abertura');
  const T = 230, R = T / 2, AMPLIA = 5, BORDA = 1.4;
  const ppp = Math.min(devicePixelRatio || 1, 2);
  lente.width = lente.height = T * ppp;
  const ctx = lente.getContext('2d');
  const fonte = document.createElement('canvas'); // o que a lente vê, já ampliado
  fonte.width = fonte.height = Math.ceil(T * AMPLIA / BORDA * ppp);
  const vidro = fonte.getContext('2d', { alpha: false });
  let pedido = 0, rato = null;

  const desenhar = () => {
    pedido = 0;
    const { x, y } = rato;
    const cx = vista.cx + (x - innerWidth / 2) / vista.campo, cy = vista.cy + (y - innerHeight / 2) / vista.campo;
    pintar(vidro, fonte.width, fonte.height, cx, cy, vista.campo * AMPLIA * ppp);
    ctx.setTransform(ppp, 0, 0, ppp, 0, 0);
    ctx.clearRect(0, 0, T, T);
    // Anéis de fora para dentro: ampliação forte no centro e curva junto ao aro.
    for (let r = R; r > 0; r -= r > R * 0.72 ? 1 : R) {
      const t = Math.max(0, (r / R - 0.72) / 0.28);
      const amplia = AMPLIA - (AMPLIA - BORDA) * t * t;
      const lado = T * AMPLIA / amplia * ppp, canto = (fonte.width - lado) / 2;
      ctx.save();
      ctx.beginPath(); ctx.arc(R, R, r, 0, 7); ctx.clip();
      ctx.drawImage(fonte, canto, canto, lado, lado, 0, 0, T, T);
      ctx.restore();
    }
    const brilho = ctx.createLinearGradient(0, 0, T, T);
    brilho.addColorStop(0, 'rgba(255,255,255,.95)'); brilho.addColorStop(.4, 'rgba(255,255,255,.12)');
    brilho.addColorStop(.7, 'rgba(255,255,255,.12)'); brilho.addColorStop(1, 'rgba(255,255,255,.6)');
    ctx.strokeStyle = brilho; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(R, R, R - 1.5, 0, 7); ctx.stroke();
    ctx.font = '700 17px "Alegreya Sans", sans-serif'; ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(11,37,23,.85)';
    ctx.beginPath(); ctx.roundRect(R - 42, T - 50, 84, 27, 14); ctx.fill();
    ctx.fillStyle = '#f7efd8'; ctx.fillText(`${Math.floor(cx)}|${Math.floor(cy)}`, R, T - 31);
    lente.style.transform = `translate(${x - R}px, ${y - R}px)`;
  };

  const esconder = () => lente.classList.remove('visivel');
  addEventListener('pointermove', (e) => {
    const livre = atual === abertura && scrollY < innerHeight * 0.5 && aldeias.length
      && !e.target.closest?.('.frase, .vidro, footer');
    if (!livre) return esconder();
    rato = { x: e.clientX, y: e.clientY };
    lente.classList.add('visivel');
    pedido ||= requestAnimationFrame(desenhar);
  });
  addEventListener('scroll', esconder, { passive: true });
  document.documentElement.addEventListener('pointerleave', esconder);
}

/* ---- Separadores dos gráficos. Sem JavaScript, aparecem todos seguidos. ---- */
const lista = document.querySelector('[role=tablist]');
const separadores = [...lista.children];
const escolher = (s) => separadores.forEach((o) => {
  o.setAttribute('aria-selected', o === s);
  o.tabIndex = o === s ? 0 : -1;
  document.getElementById(o.getAttribute('aria-controls')).hidden = o !== s;
});
separadores.forEach((s, i) => {
  const painel = document.getElementById(s.getAttribute('aria-controls'));
  painel.setAttribute('role', 'tabpanel');
  painel.setAttribute('aria-labelledby', s.id);
  s.addEventListener('click', () => escolher(s));
  s.addEventListener('keydown', (e) => {
    const n = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: separadores.length - 1 }[e.key];
    if (n === undefined) return;
    e.preventDefault();
    const novo = separadores[(n + separadores.length) % separadores.length];
    escolher(novo); novo.focus();
  });
});
lista.hidden = false;
lista.parentElement.classList.add('com-separadores');
escolher(separadores[0]);
