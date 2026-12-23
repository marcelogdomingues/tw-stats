'use strict';

const semMovimento = matchMedia('(prefers-reduced-motion: reduce)');
const mapa = document.getElementById('mapa');
const LADO = 1000; // o mapa mede 1000px antes de ampliado
const MINIMO = 235; // campos do jogo mostrados na imagem
const CAMPOS = 530;

/* ---- Câmara: cada secção olha para uma zona do mundo ---- */
let vista = { x: 0, y: 0, k: 1 };
let atual = document.querySelector('[data-camara]');

function apontar(seccao) {
  atual = seccao;
  const alvo = semMovimento.matches ? document.querySelector('[data-camara]') : seccao;
  const [cx, cy, zoom] = alvo.dataset.camara.split(',').map(Number);
  const l = innerWidth, a = innerHeight;
  const k = Math.max(l, a) / LADO * zoom;
  const limitar = (v, tela) => Math.min(0, Math.max(tela - LADO * k, v));
  vista = {
    x: limitar(l / 2 - (cx - MINIMO) / CAMPOS * LADO * k, l),
    y: limitar(a / 2 - (cy - MINIMO) / CAMPOS * LADO * k, a),
    k,
  };
  mapa.style.transform = `translate(${vista.x}px, ${vista.y}px) scale(${vista.k})`;
}

apontar(atual);
requestAnimationFrame(() => requestAnimationFrame(() => mapa.parentElement.classList.add('viva')));
addEventListener('resize', () => apontar(atual));
const observador = new IntersectionObserver((entradas) => {
  for (const e of entradas) if (e.isIntersecting) apontar(e.target);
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
  const T = 210, R = T / 2, ppp = Math.min(devicePixelRatio || 1, 2);
  lente.width = lente.height = T * ppp;
  const ctx = lente.getContext('2d');
  let pedido = 0, rato = null;

  const desenhar = () => {
    pedido = 0;
    const { x, y } = rato;
    const escala = mapa.naturalWidth / LADO;
    const ix = (x - vista.x) / vista.k * escala, iy = (y - vista.y) / vista.k * escala;
    ctx.setTransform(ppp, 0, 0, ppp, 0, 0);
    ctx.clearRect(0, 0, T, T);
    // Anéis de fora para dentro: ampliação forte no centro e curva junto ao aro.
    for (let r = R; r > 0; r -= r > R * 0.7 ? 1.5 : R) {
      const t = Math.max(0, (r / R - 0.7) / 0.3);
      const amplia = 3.2 - 2.5 * t * t;
      const meia = R / (vista.k * amplia) * escala;
      ctx.save();
      ctx.beginPath(); ctx.arc(R, R, r, 0, 7); ctx.clip();
      ctx.drawImage(mapa, ix - meia, iy - meia, meia * 2, meia * 2, 0, 0, T, T);
      ctx.restore();
    }
    const brilho = ctx.createLinearGradient(0, 0, T, T);
    brilho.addColorStop(0, 'rgba(255,255,255,.95)'); brilho.addColorStop(.4, 'rgba(255,255,255,.12)');
    brilho.addColorStop(.7, 'rgba(255,255,255,.12)'); brilho.addColorStop(1, 'rgba(255,255,255,.6)');
    ctx.strokeStyle = brilho; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(R, R, R - 1.5, 0, 7); ctx.stroke();
    const campo = (v) => Math.floor(MINIMO + v / mapa.naturalWidth * CAMPOS);
    ctx.font = '700 17px "Alegreya Sans", sans-serif'; ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(11,37,23,.85)';
    ctx.beginPath(); ctx.roundRect(R - 42, T - 50, 84, 27, 14); ctx.fill();
    ctx.fillStyle = '#f7efd8'; ctx.fillText(`${campo(ix)}|${campo(iy)}`, R, T - 31);
    lente.style.transform = `translate(${x - R}px, ${y - R}px)`;
  };

  const esconder = () => lente.classList.remove('visivel');
  addEventListener('pointermove', (e) => {
    const livre = atual === abertura && scrollY < innerHeight * 0.5 && mapa.complete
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
