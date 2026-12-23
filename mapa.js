'use strict';

const semMovimento = matchMedia('(prefers-reduced-motion: reduce)');
const escuro = matchMedia('(prefers-color-scheme: dark)');
const MINIMO = 235; // primeira coordenada do jogo que aparece no mapa
const CAMPOS = 530; // campos por lado
const T = JSON.parse(document.getElementById('textos').textContent);
const RAIZ = document.querySelector('.mundo').dataset.raiz;
const TRIBOS = [, , , 'LOBOS', 'CORVO', 'FALCÃO', 'MURO', 'FERRO', 'URSO'];
const CORES = [null, '#7d7853', '#f6eed6', '#ffc72e', '#3f95ff', '#ee4a3c', '#a06bff', '#1fc9b6', '#ff8a2b'];
const FLORESTA = 9, MONTE = 11;
const noite = () => (document.documentElement.dataset.tema || (escuro.matches ? 'noite' : 'dia')) === 'noite';

/* ---- O mundo: um byte por campo, com o tipo em baixo e o tamanho da aldeia em cima ---- */
const mapa = new Uint8Array(CAMPOS * CAMPOS);
let casas = new Uint32Array(0); // os campos que têm aldeia
const tela = document.getElementById('mapa');
const pincel = tela.getContext('2d', { alpha: false });
const terra = new Image(), territorio = new Image();

/* ---- Carimbos: cada desenho é feito uma vez por tamanho e depois repetido ---- */
const carimbos = new Map();
const FOLGA = .5; // espaço à volta do campo, para copas, torres e luz

function carimbo(tipo, tam, px, escura) {
  const lado = px < 7 ? Math.max(1, Math.round(px * 2) / 2) : Math.ceil(px / 4) * 4;
  const chave = `${tipo} ${tam} ${lado} ${escura}`;
  let c = carimbos.get(chave);
  if (c) return c;
  if (carimbos.size > 600) carimbos.clear();
  c = document.createElement('canvas');
  c.width = c.height = Math.ceil(lado * (1 + 2 * FOLGA));
  const g = c.getContext('2d');
  g.scale(lado, lado);
  g.translate(FOLGA, FOLGA);
  if (tipo === FLORESTA) arvores(g, tam, escura);
  else if (tipo === MONTE) monte(g, tam, escura);
  else aldeia(g, tipo, tam, lado, escura);
  carimbos.set(chave, c);
  return c;
}

const forma = (g, cor, ...p) => {
  g.fillStyle = cor; g.beginPath();
  for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
  g.fill();
};
const sombra = (g, x, y, rx, ry) => { g.fillStyle = 'rgba(14,24,10,.32)'; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); };

function arvores(g, v, escura) {
  const [clara, funda] = escura ? ['#1d3a3f', '#142b33'] : [['#5d9a4a', '#437c3a'], ['#4f8c45', '#386d34'], ['#6fa650', '#4f8a40']][v];
  const pinheiro = (x, y, h) => {
    sombra(g, x + .06, y, h * .3, h * .1);
    for (const [topo, base, w] of [[-1, -.42, .22], [-.72, -.1, .31]]) {
      forma(g, clara, x, y + topo * h, x + w * h, y + base * h, x - w * h, y + base * h);
      forma(g, funda, x, y + topo * h, x + w * h, y + base * h, x, y + base * h);
    }
  };
  const copa = (x, y, r) => {
    sombra(g, x + .06, y + r, r, r * .35);
    g.fillStyle = funda; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    g.fillStyle = clara; g.beginPath(); g.arc(x - r * .2, y - r * .22, r * .72, 0, 7); g.fill();
  };
  if (v === 0) { pinheiro(.28, .62, .62); pinheiro(.7, .92, .74); }
  if (v === 1) { pinheiro(.72, .56, .56); pinheiro(.3, .9, .8); }
  if (v === 2) { copa(.32, .38, .25); copa(.7, .66, .29); }
}

function monte(g, v, escura) {
  const [luz, som] = escura ? ['#3b4263', '#272c48'] : ['#c3b48c', '#93815f'];
  const pico = (x, y, w, h) => {
    sombra(g, x + .05, y, w * .56, .07);
    forma(g, luz, x - w / 2, y, x, y - h, x + w / 2, y);
    forma(g, som, x, y - h, x + w / 2, y, x + w * .06, y, x - w * .05, y - h * .45);
    if (v) forma(g, escura ? '#8b95c4' : '#f7f4ea', x, y - h, x + w * .15, y - h * .7, x + w * .03, y - h * .76, x - w * .06, y - h * .66, x - w * .15, y - h * .7);
  };
  pico(.68, .72, .7, .6); pico(.36, .92, .86, v === 2 ? 1 : .8);
}

function aldeia(g, tipo, tam, lado, escura) {
  const cor = CORES[tipo], barbara = tipo === 1;
  if (escura && !barbara) { // luz nas janelas
    const r = .62 + tam * .16, l = g.createRadialGradient(.5, .55, .05, .5, .55, r);
    l.addColorStop(0, cor + 'b0'); l.addColorStop(.45, cor + '3c'); l.addColorStop(1, cor + '00');
    g.fillStyle = l; g.fillRect(-FOLGA, -FOLGA, 1 + 2 * FOLGA, 1 + 2 * FOLGA);
  }
  if (lado < 9) {
    const r = barbara ? .3 : [.36, .46, .58][tam];
    if (barbara) g.globalAlpha = escura ? .35 : .6;
    else { g.fillStyle = escura ? 'rgba(4,8,26,.7)' : 'rgba(38,40,18,.6)'; g.beginPath(); g.roundRect(.5 - r - .13, .5 - r - .1, 2 * r + .26, 2 * r + .3, .2); g.fill(); }
    g.fillStyle = barbara && escura ? '#59608a' : cor;
    g.beginPath(); g.roundRect(.5 - r, .5 - r, 2 * r, 2 * r, r * .4); g.fill();
    if (escura && !barbara) { g.fillStyle = 'rgba(255,248,220,.75)'; g.fillRect(.5 - r * .35, .5 - r * .35, r * .7, r * .7); }
    return;
  }
  const parede = escura ? (barbara ? '#2b3052' : '#4a4f78') : barbara ? '#b9ab84' : '#fff6df';
  const janela = escura && !barbara ? '#ffdf80' : 'rgba(58,38,18,.8)';
  const casa = (x, y, w, h) => {
    g.fillStyle = parede; g.fillRect(x, y - h * .55, w, h * .55);
    g.fillStyle = 'rgba(30,20,10,.16)'; g.fillRect(x + w * .6, y - h * .55, w * .4, h * .55);
    g.fillStyle = janela; g.fillRect(x + w * .4, y - h * .33, w * .2, h * .33);
    forma(g, cor, x - w * .13, y - h * .5, x + w / 2, y - h, x + w * 1.13, y - h * .5);
    forma(g, 'rgba(0,0,0,.2)', x + w / 2, y - h, x + w * 1.13, y - h * .5, x + w / 2, y - h * .5);
  };
  const torre = (x, y, w, h) => {
    g.fillStyle = parede; g.fillRect(x, y - h, w, h);
    g.fillStyle = 'rgba(30,20,10,.18)'; g.fillRect(x + w * .6, y - h, w * .4, h);
    g.fillStyle = janela; g.fillRect(x + w * .38, y - h * .62, w * .26, h * .2);
    forma(g, cor, x - w * .18, y - h * .96, x + w / 2, y - h * 1.5, x + w * 1.18, y - h * .96);
  };
  if (barbara) g.globalAlpha = .85;
  sombra(g, .54, .9, .46 + tam * .1, .12);
  if (tam === 0) casa(.2, .9, .6, .76);
  if (tam === 1) { casa(.46, .72, .5, .62); casa(.04, .95, .56, .72); }
  if (tam === 2) {
    torre(-.02, .84, .24, .62); torre(.8, .84, .24, .62);
    casa(.26, .82, .5, .92);
    g.fillStyle = parede; g.fillRect(-.06, .7, 1.14, .27);
    for (let i = 0; i < 6; i++) g.fillRect(-.06 + i * .2, .62, .13, .1);
    g.fillStyle = 'rgba(30,20,10,.14)'; g.fillRect(-.06, .86, 1.14, .11);
    g.fillStyle = janela; g.beginPath(); g.roundRect(.41, .76, .2, .21, [.1, .1, 0, 0]); g.fill();
  }
}

/** Desenha o mundo com o ponto (cx, cy) no centro; campo é o lado de cada campo em píxeis do ecrã. */
function pintar(g, l, a, cx, cy, campo) {
  const escura = noite();
  const ox = l / 2 - (cx - MINIMO) * campo, oy = a / 2 - (cy - MINIMO) * campo;
  const pinta = (tipo, tam, x, y, escala) => {
    const px = campo * escala, s = carimbo(tipo, tam, px, escura), d = px * (1 + 2 * FOLGA);
    g.drawImage(s, ox + (x + .5) * campo - d / 2, oy + (y + .5) * campo - d / 2, d, d);
  };
  g.fillStyle = escura ? '#121a36' : '#8cad58';
  g.fillRect(0, 0, l, a);
  const tudo = [ox, oy, CAMPOS * campo, CAMPOS * campo];
  if (terra.complete && terra.naturalWidth) g.drawImage(terra, ...tudo);
  if (escura) {
    g.globalCompositeOperation = 'multiply';
    g.fillStyle = '#4a5a9c'; g.fillRect(0, 0, l, a);
    g.globalCompositeOperation = 'source-over';
  }
  if (territorio.complete && territorio.naturalWidth) {
    g.globalAlpha = escura ? .3 : .5; g.drawImage(territorio, ...tudo); g.globalAlpha = 1;
  }

  g.lineWidth = 1;
  g.strokeStyle = escura ? 'rgba(190,205,255,.14)' : 'rgba(40,52,16,.22)';
  g.fillStyle = escura ? 'rgba(200,212,255,.4)' : 'rgba(40,52,16,.5)';
  g.font = `600 ${Math.round(Math.min(26, campo * 5))}px "Grenze Gotisch", serif`;
  g.beginPath();
  for (let c = 200; c < MINIMO + CAMPOS; c += 100) { // continentes
    const x = Math.round(ox + (c - MINIMO) * campo) + .5, y = Math.round(oy + (c - MINIMO) * campo) + .5;
    g.moveTo(x, 0); g.lineTo(x, a); g.moveTo(0, y); g.lineTo(l, y);
    for (let d = 200; d < MINIMO + CAMPOS; d += 100) g.fillText(`K${d / 100}${c / 100}`, x + 6, oy + (d - MINIMO) * campo + 24);
  }
  g.stroke();

  const x0 = Math.max(0, Math.floor(-ox / campo) - 1), x1 = Math.min(CAMPOS - 1, Math.ceil((l - ox) / campo) + 1);
  const y0 = Math.max(0, Math.floor(-oy / campo) - 1), y1 = Math.min(CAMPOS - 1, Math.ceil((a - oy) / campo) + 1);
  if (campo >= 9) { // de perto, campo a campo, de cima para baixo
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const v = mapa[y * CAMPOS + x], tipo = v & 15;
      if (!tipo || tipo === 10) continue;
      const natureza = tipo === FLORESTA || tipo === MONTE;
      pinta(tipo, natureza ? (x * 7 + y * 13 + (x * y) % 5) % 3 : v >> 4, x, y, natureza ? 1.12 : tipo === 1 ? .85 : 1.1);
    }
  } else {
    for (const i of casas) {
      const x = i % CAMPOS, y = (i - x) / CAMPOS;
      if (x >= x0 && x <= x1 && y >= y0 && y <= y1) pinta(mapa[i] & 15, mapa[i] >> 4, x, y, 1.05);
    }
  }
}

/* ---- Câmara: cada secção olha para uma zona do mundo ---- */
let vista = null; // { cx, cy, campo } com campo em píxeis CSS
let atual = document.querySelector('[data-camara]');
let explorando = false;
let animacao = 0;
const menorCampo = () => Math.max(innerWidth, innerHeight) / CAMPOS;

function limitar({ cx, cy, campo }) {
  campo = Math.min(64, Math.max(menorCampo(), campo));
  const dentro = (c, lado) => Math.min(MINIMO + CAMPOS - lado / 2 / campo, Math.max(MINIMO + lado / 2 / campo, c));
  return { cx: dentro(cx, innerWidth), cy: dentro(cy, innerHeight), campo };
}

function alvo() {
  if (explorando) return limitar(vista);
  const s = semMovimento.matches ? document.querySelector('[data-camara]') : atual;
  const [cx, cy, zoom] = s.dataset.camara.split(',').map(Number);
  // Num telemóvel, a mesma aproximação daria meia dúzia de campos por ecrã.
  return limitar({ cx, cy, campo: menorCampo() * (innerWidth < 800 ? 1 + (zoom - 1) * .7 : zoom) });
}

function mostrar(v) {
  vista = v;
  const ppp = Math.min(devicePixelRatio || 1, 2);
  const l = Math.round(innerWidth * ppp), a = Math.round(innerHeight * ppp);
  if (tela.width !== l || tela.height !== a) { tela.width = l; tela.height = a; }
  pintar(pincel, l, a, v.cx, v.cy, v.campo * ppp);
}

function viajar(para = alvo(), duracao = 1400) {
  cancelAnimationFrame(animacao);
  const de = vista;
  if (!de || semMovimento.matches || !casas.length) return mostrar(para);
  const inicio = performance.now();
  const passo = (agora) => {
    const t = Math.min(1, Math.max(0, (agora - inicio) / duracao));
    const e = t < .5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2;
    const meio = (x, y) => x + (y - x) * e;
    mostrar({ cx: meio(de.cx, para.cx), cy: meio(de.cy, para.cy), campo: de.campo * (para.campo / de.campo) ** e });
    animacao = t < 1 ? requestAnimationFrame(passo) : 0;
  };
  animacao = requestAnimationFrame(passo);
}

const redesenhar = () => { cancelAnimationFrame(animacao); animacao = 0; mostrar(alvo()); };
redesenhar();
terra.onload = territorio.onload = redesenhar;
terra.src = `${RAIZ}img/terra.webp`;
territorio.src = `${RAIZ}img/territorio.webp`;
fetch(`${RAIZ}img/mundo.bin.gz`)
  .then((r) => { if (!r.ok) throw new Error(r.status); return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); })
  .then((b) => {
    mapa.set(new Uint8Array(b));
    const c = [];
    mapa.forEach((v, i) => { const t = v & 15; if (t && t < 9) c.push(i); });
    // Primeiro as bárbaras, para as tribos ficarem por cima quando se vê de longe.
    casas = Uint32Array.from(c.filter((i) => (mapa[i] & 15) === 1).concat(c.filter((i) => (mapa[i] & 15) !== 1)));
    redesenhar();
    marchar();
  })
  .catch(() => { /* fica só o terreno */ });
document.fonts?.load('600 20px "Grenze Gotisch"').then(redesenhar, () => {});
addEventListener('resize', redesenhar);
escuro.addEventListener('change', redesenhar);
const observador = new IntersectionObserver((entradas) => {
  for (const e of entradas) if (e.isIntersecting && e.target !== atual) { atual = e.target; if (!explorando) viajar(); }
}, { rootMargin: '-50% 0px -50% 0px' });
document.querySelectorAll('[data-camara]').forEach((s) => observador.observe(s));

/* ---- Vida: ataques que atravessam o mapa e mudam aldeias de dono. Só na abertura e a explorar. ---- */
const vida = document.getElementById('vida');
const traco = vida.getContext('2d');
const noticia = document.querySelector('.noticia');
const ataques = [], ondas = [];
let escolhida = -1, ultimaVida = 0, proximoAtaque = 0;
const naAbertura = () => explorando || (atual.classList.contains('abertura') && scrollY < innerHeight);

function novoAtaque(agora) {
  const meioX = innerWidth / 2 / vista.campo, meioY = innerHeight / 2 / vista.campo;
  for (let n = 0; n < 200; n++) {
    const i = casas[Math.floor(Math.random() * casas.length)], x = i % CAMPOS, y = Math.floor(i / CAMPOS), tribo = mapa[i] & 15;
    if (tribo < 3 || Math.abs(x + MINIMO - vista.cx) > meioX || Math.abs(y + MINIMO - vista.cy) > meioY) continue;
    for (let k = 0; k < 60; k++) {
      const tx = x + Math.round((Math.random() - .5) * 60), ty = y + Math.round((Math.random() - .5) * 60);
      const j = ty * CAMPOS + tx, d = Math.hypot(tx - x, ty - y), t = mapa[j] & 15;
      if (tx < 0 || ty < 0 || tx >= CAMPOS || ty >= CAMPOS || t < 3 || t > 8 || t === tribo || d < 7) continue;
      ataques.push({ x, y, tx, ty, j, tribo, inicio: agora, duracao: 2600 + d * 130, curva: (Math.random() < .5 ? -1 : 1) * d * .16 });
      return;
    }
  }
}

function marchar(agora = performance.now()) {
  if (semMovimento.matches && !explorando) return;
  requestAnimationFrame(marchar);
  if (agora - ultimaVida < 30 || !casas.length) return;
  ultimaVida = agora;
  if (!naAbertura() || animacao) {
    if (vida.dataset.suja) { traco.clearRect(0, 0, vida.width, vida.height); delete vida.dataset.suja; }
    return;
  }
  const ppp = Math.min(devicePixelRatio || 1, 2);
  if (vida.width !== tela.width || vida.height !== tela.height) { vida.width = tela.width; vida.height = tela.height; }
  traco.setTransform(1, 0, 0, 1, 0, 0);
  traco.clearRect(0, 0, vida.width, vida.height);
  traco.setTransform(ppp, 0, 0, ppp, 0, 0);
  vida.dataset.suja = 1;
  const ecra = (x, y) => [innerWidth / 2 + (x + .5 + MINIMO - vista.cx) * vista.campo, innerHeight / 2 + (y + .5 + MINIMO - vista.cy) * vista.campo];
  if (!semMovimento.matches && agora > proximoAtaque && ataques.length < 9) { novoAtaque(agora); proximoAtaque = agora + 500 + Math.random() * 900; }
  let mudou = false;
  for (let n = ataques.length - 1; n >= 0; n--) {
    const q = ataques[n], p = (agora - q.inicio) / q.duracao;
    if (p >= 1) {
      const antiga = mapa[q.j] & 15;
      ataques.splice(n, 1);
      ondas.push({ x: q.tx, y: q.ty, cor: CORES[q.tribo], inicio: agora });
      if (antiga !== q.tribo) {
        mapa[q.j] = (mapa[q.j] & 48) | q.tribo; mudou = true;
        const sitio = `${q.tx + MINIMO}|${q.ty + MINIMO}`;
        noticia.textContent = T.tomou.replace('{0}', TRIBOS[q.tribo]).replace('{1}', sitio).replace('{2}', TRIBOS[antiga]);
      }
      continue;
    }
    const [ax, ay] = ecra(q.x, q.y), [bx, by] = ecra(q.tx, q.ty), d = Math.hypot(bx - ax, by - ay) || 1;
    const mx = (ax + bx) / 2 - (by - ay) / d * q.curva * vista.campo, my = (ay + by) / 2 + (bx - ax) / d * q.curva * vista.campo;
    traco.beginPath(); traco.moveTo(ax, ay); traco.quadraticCurveTo(mx, my, bx, by);
    traco.lineCap = 'round';
    traco.setLineDash([]); traco.strokeStyle = noite() ? 'rgba(4,8,26,.5)' : 'rgba(30,34,12,.35)'; traco.lineWidth = 4.5; traco.stroke();
    traco.setLineDash([7, 7]); traco.lineDashOffset = -agora / 40;
    traco.strokeStyle = CORES[q.tribo]; traco.lineWidth = 2.2; traco.stroke();
    traco.setLineDash([]);
    const u = 1 - p, x = u * u * ax + 2 * u * p * mx + p * p * bx, y = u * u * ay + 2 * u * p * my + p * p * by;
    traco.beginPath(); traco.arc(x, y, 5, 0, 7); traco.fillStyle = '#fff8e2'; traco.fill();
    traco.lineWidth = 3; traco.strokeStyle = CORES[q.tribo]; traco.stroke();
  }
  for (let n = ondas.length - 1; n >= 0; n--) {
    const o = ondas[n], p = (agora - o.inicio) / 1100;
    if (p >= 1) { ondas.splice(n, 1); continue; }
    const [x, y] = ecra(o.x, o.y);
    traco.globalAlpha = 1 - p; traco.strokeStyle = o.cor; traco.lineWidth = 3;
    traco.beginPath(); traco.arc(x, y, 6 + 26 * p, 0, 7); traco.stroke(); traco.globalAlpha = 1;
  }
  if (explorando && escolhida >= 0) {
    const [x, y] = ecra(escolhida % CAMPOS, Math.floor(escolhida / CAMPOS));
    traco.strokeStyle = '#fff8e2'; traco.lineWidth = 3;
    traco.beginPath(); traco.arc(x, y, Math.max(9, vista.campo * .85), 0, 7); traco.stroke();
  }
  if (mudou && !animacao) mostrar(vista);
}

/** O que está num campo, por palavras. */
function descrever(i) {
  const t = mapa[i] & 15, sitio = `${i % CAMPOS + MINIMO}|${Math.floor(i / CAMPOS) + MINIMO}`;
  return t < 1 || t > 8 ? sitio : `${sitio}  ${TRIBOS[t] || (t === 1 ? T.barbara : T.outra)}`;
}

/* ---- Explorar: o mapa passa para a frente e obedece ao rato, ao toque e ao teclado ---- */
{
  const mundo = document.querySelector('.mundo');
  const leme = document.querySelector('.leme');
  const abrir = document.querySelector('.explorar');
  const placa = document.getElementById('aldeia');
  const resto = document.querySelectorAll('.topo, main, footer');
  const dica = placa.textContent;
  const dedos = new Map();
  let arrastou = 0;
  abrir.hidden = false;

  const ligar = (sim) => {
    explorando = sim;
    document.documentElement.classList.toggle('a-explorar', sim);
    resto.forEach((e) => { e.inert = sim; });
    leme.hidden = !sim;
    escolhida = -1; placa.textContent = dica;
    if (sim) {
      viajar(limitar({ ...vista, campo: Math.max(vista.campo * 2.2, 11) }), 900);
      leme.querySelector('.fechar').focus();
      if (semMovimento.matches) marchar();
    } else { viajar(); abrir.focus({ preventScroll: true }); }
  };
  abrir.addEventListener('click', () => ligar(true));
  leme.querySelector('.fechar').addEventListener('click', () => ligar(false));

  const aproximar = (vezes, x = innerWidth / 2, y = innerHeight / 2) => {
    cancelAnimationFrame(animacao); animacao = 0;
    const campo = Math.min(64, Math.max(menorCampo(), vista.campo * vezes));
    const dx = x - innerWidth / 2, dy = y - innerHeight / 2;
    mostrar(limitar({ cx: vista.cx + dx / vista.campo - dx / campo, cy: vista.cy + dy / vista.campo - dy / campo, campo }));
  };
  leme.querySelectorAll('[data-zoom]').forEach((b) => b.addEventListener('click', () => aproximar(Number(b.dataset.zoom))));
  mundo.addEventListener('wheel', (e) => { if (explorando) { e.preventDefault(); aproximar(Math.exp(-e.deltaY / 500), e.clientX, e.clientY); } }, { passive: false });
  mundo.addEventListener('pointerdown', (e) => {
    if (!explorando) return;
    cancelAnimationFrame(animacao); animacao = 0;
    mundo.setPointerCapture(e.pointerId); dedos.set(e.pointerId, e); if (dedos.size === 1) arrastou = 0;
  });
  mundo.addEventListener('pointermove', (e) => {
    const antes = dedos.get(e.pointerId);
    if (!antes) return;
    const outro = [...dedos.values()].find((d) => d.pointerId !== e.pointerId);
    if (outro) {
      const d = (p) => Math.hypot(p.clientX - outro.clientX, p.clientY - outro.clientY) || 1;
      aproximar(d(e) / d(antes), (e.clientX + outro.clientX) / 2, (e.clientY + outro.clientY) / 2); arrastou = 99;
    } else {
      const dx = e.clientX - antes.clientX, dy = e.clientY - antes.clientY;
      arrastou += Math.abs(dx) + Math.abs(dy);
      mostrar(limitar({ cx: vista.cx - dx / vista.campo, cy: vista.cy - dy / vista.campo, campo: vista.campo }));
    }
    dedos.set(e.pointerId, e);
  });
  mundo.addEventListener('pointercancel', (e) => dedos.delete(e.pointerId));
  mundo.addEventListener('pointerup', (e) => {
    if (!dedos.delete(e.pointerId) || arrastou > 8) return;
    const px = vista.cx + (e.clientX - innerWidth / 2) / vista.campo - MINIMO, py = vista.cy + (e.clientY - innerHeight / 2) / vista.campo - MINIMO;
    let melhor = -1, perto = Math.max(1.2, 12 / vista.campo); // de longe, a aldeia mais próxima do dedo
    const r = Math.ceil(perto);
    for (let y = Math.max(0, Math.floor(py) - r); y <= Math.min(CAMPOS - 1, py + r); y++) for (let x = Math.max(0, Math.floor(px) - r); x <= Math.min(CAMPOS - 1, px + r); x++) {
      const t = mapa[y * CAMPOS + x] & 15, d = Math.hypot(x + .5 - px, y + .5 - py);
      if (t && t < 9 && d < perto) { perto = d; melhor = y * CAMPOS + x; }
    }
    escolhida = melhor;
    placa.textContent = melhor < 0 ? dica : descrever(melhor);
  });
  addEventListener('keydown', (e) => {
    if (!explorando) return;
    const passo = 90 / vista.campo, anda = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (e.key === 'Escape') ligar(false);
    else if (e.key === '+' || e.key === '=') aproximar(1.4);
    else if (e.key === '-') aproximar(1 / 1.4);
    else if (anda) { e.preventDefault(); mostrar(limitar({ cx: vista.cx + anda[0] * passo, cy: vista.cy + anda[1] * passo, campo: vista.campo })); }
  });
}

/* ---- Lente sobre o mapa, na abertura ---- */
if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
  const lente = document.getElementById('lente');
  const abertura = document.querySelector('.abertura');
  const TAM = 250, R = TAM / 2, AMPLIA = 6, BORDA = 1.5;
  const ppp = Math.min(devicePixelRatio || 1, 2);
  lente.width = lente.height = TAM * ppp;
  const ctx = lente.getContext('2d');
  const fonte = document.createElement('canvas'); // o que a lente vê, já ampliado
  fonte.width = fonte.height = Math.ceil(TAM * AMPLIA / BORDA * ppp);
  const vidro = fonte.getContext('2d', { alpha: false });
  let pedido = 0, rato = null;

  const desenhar = () => {
    pedido = 0;
    const { x, y } = rato;
    const cx = vista.cx + (x - innerWidth / 2) / vista.campo, cy = vista.cy + (y - innerHeight / 2) / vista.campo;
    pintar(vidro, fonte.width, fonte.height, cx, cy, vista.campo * AMPLIA * ppp);
    ctx.setTransform(ppp, 0, 0, ppp, 0, 0);
    ctx.clearRect(0, 0, TAM, TAM);
    // Anéis de fora para dentro: ampliação forte no centro e curva junto ao aro.
    for (let r = R; r > 0; r -= r > R * 0.74 ? 1 : R) {
      const t = Math.max(0, (r / R - 0.74) / 0.26);
      const lado = TAM * AMPLIA / (AMPLIA - (AMPLIA - BORDA) * t * t) * ppp, canto = (fonte.width - lado) / 2;
      ctx.save();
      ctx.beginPath(); ctx.arc(R, R, r, 0, 7); ctx.clip();
      ctx.drawImage(fonte, canto, canto, lado, lado, 0, 0, TAM, TAM);
      ctx.restore();
    }
    const brilho = ctx.createLinearGradient(0, 0, TAM, TAM);
    brilho.addColorStop(0, 'rgba(255,255,255,.95)'); brilho.addColorStop(.4, 'rgba(255,255,255,.2)');
    brilho.addColorStop(.7, 'rgba(255,255,255,.2)'); brilho.addColorStop(1, 'rgba(255,255,255,.7)');
    ctx.strokeStyle = brilho; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(R, R, R - 1.5, 0, 7); ctx.stroke();
    const texto = descrever(Math.min(CAMPOS - 1, Math.floor(cy) - MINIMO) * CAMPOS + Math.min(CAMPOS - 1, Math.floor(cx) - MINIMO));
    ctx.font = '700 16px "Alegreya Sans", sans-serif'; ctx.textAlign = 'center';
    const w = Math.min(TAM - 50, ctx.measureText(texto).width + 24);
    ctx.fillStyle = 'rgba(20,24,40,.86)';
    ctx.beginPath(); ctx.roundRect(R - w / 2, TAM - 58, w, 27, 14); ctx.fill();
    ctx.fillStyle = '#fbf3dc'; ctx.fillText(texto, R, TAM - 39, w - 16);
    lente.style.transform = `translate(${x - R}px, ${y - R}px)`;
  };

  const esconder = () => lente.classList.remove('visivel');
  addEventListener('pointermove', (e) => {
    const livre = !explorando && atual === abertura && scrollY < innerHeight * 0.5 && casas.length
      && !e.target.closest?.('.frase, .vidro, footer');
    if (!livre) return esconder();
    rato = { x: e.clientX, y: e.clientY };
    lente.classList.add('visivel');
    pedido ||= requestAnimationFrame(desenhar);
  });
  addEventListener('scroll', esconder, { passive: true });
  document.documentElement.addEventListener('pointerleave', esconder);
}
