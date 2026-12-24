'use strict';

const semMovimento = matchMedia('(prefers-reduced-motion: reduce)');
const escuro = matchMedia('(prefers-color-scheme: dark)');
const MINIMO = 235; // primeira coordenada do jogo que aparece no mapa
const CAMPOS = 530; // campos por lado
const T = JSON.parse(document.getElementById('textos').textContent);
const RAIZ = document.querySelector('.mundo').dataset.raiz;
const TRIBOS = [, , , 'LOBOS', 'CORVO', 'FALCÃO', 'MURO', 'FERRO', 'URSO'];
const CORES = [null, null, null, '#d9a033', '#3f86c6', '#c9453b', '#8a68c4', '#2a9d8f', '#cf7433'];
const noite = () => (document.documentElement.dataset.tema || (escuro.matches ? 'noite' : 'dia')) === 'noite';

/* ---- O mundo: um byte por campo, com o tipo em baixo e o tamanho da aldeia em cima ---- */
const mapa = new Uint8Array(CAMPOS * CAMPOS);
let casas = new Uint32Array(0); // os campos que têm aldeia
const moldura = document.querySelector('.mundo');
const tela = document.getElementById('mapa');
const pincel = tela.getContext('2d', { alpha: false });
const territorio = new Image();
let largo = 1, alto = 1;

/** Um mapa de estado-maior: território, grelha de continentes e um quadrado por aldeia. */
function pintar(g, l, a, cx, cy, campo) {
  const escura = noite();
  const ox = l / 2 - (cx - MINIMO) * campo, oy = a / 2 - (cy - MINIMO) * campo;
  g.fillStyle = escura ? '#151a1f' : '#dde3e0';
  g.fillRect(0, 0, l, a);
  if (territorio.complete && territorio.naturalWidth) {
    g.globalAlpha = escura ? .26 : .34; g.drawImage(territorio, ox, oy, CAMPOS * campo, CAMPOS * campo); g.globalAlpha = 1;
  }
  const x0 = Math.max(0, Math.floor(-ox / campo) - 1), x1 = Math.min(CAMPOS - 1, Math.ceil((l - ox) / campo) + 1);
  const y0 = Math.max(0, Math.floor(-oy / campo) - 1), y1 = Math.min(CAMPOS - 1, Math.ceil((a - oy) / campo) + 1);
  const cores = [, escura ? '#39434c' : '#b3bdba', escura ? '#77838d' : '#7c8886', ...CORES.slice(3)];
  let tipo = 0;
  for (const i of casas) { // já vêm por tipo, para trocar poucas vezes de cor
    const x = i % CAMPOS, y = (i - x) / CAMPOS;
    if (x < x0 || x > x1 || y < y0 || y > y1) continue;
    const v = mapa[i], t = v & 15;
    if (t !== tipo) { tipo = t; g.fillStyle = cores[t]; }
    const lado = Math.max(1, campo * (t === 1 ? .5 : [.62, .76, .9][v >> 4]));
    g.fillRect(ox + (x + .5) * campo - lado / 2, oy + (y + .5) * campo - lado / 2, lado, lado);
  }
  const ppp = l / largo;
  g.lineWidth = 1;
  g.strokeStyle = escura ? 'rgba(220,230,236,.17)' : 'rgba(28,35,41,.2)';
  g.fillStyle = escura ? 'rgba(233,237,239,.72)' : 'rgba(28,35,41,.72)';
  g.font = `600 ${12 * ppp}px Archivo, sans-serif`;
  g.beginPath();
  for (let c = 200; c < MINIMO + CAMPOS; c += 100) {
    const x = Math.round(ox + (c - MINIMO) * campo) + .5, y = Math.round(oy + (c - MINIMO) * campo) + .5;
    g.moveTo(x, 0); g.lineTo(x, a); g.moveTo(0, y); g.lineTo(l, y);
    for (let d = 200; d < MINIMO + CAMPOS; d += 100) g.fillText(`K${d / 100}${c / 100}`, x + 6 * ppp, oy + (d - MINIMO) * campo + 17 * ppp);
  }
  g.stroke();
}

/* ---- A vista ---- */
const INICIO = [505, 505, 1.35];
let vista = null; // { cx, cy, campo } com campo em píxeis CSS
let explorando = false;
const menorCampo = () => Math.max(largo, alto) / CAMPOS;

function limitar({ cx, cy, campo }) {
  campo = Math.min(40, Math.max(menorCampo(), campo));
  const dentro = (c, lado) => Math.min(MINIMO + CAMPOS - lado / 2 / campo, Math.max(MINIMO + lado / 2 / campo, c));
  return { cx: dentro(cx, largo), cy: dentro(cy, alto), campo };
}

const alvo = () => limitar(explorando && vista ? vista : { cx: INICIO[0], cy: INICIO[1], campo: menorCampo() * INICIO[2] });

function mostrar(v) {
  vista = v;
  const ppp = Math.min(devicePixelRatio || 1, 2);
  const l = Math.round(largo * ppp), a = Math.round(alto * ppp);
  if (tela.width !== l || tela.height !== a) { tela.width = l; tela.height = a; }
  pintar(pincel, l, a, v.cx, v.cy, v.campo * ppp);
}

function redesenhar() {
  largo = moldura.clientWidth || 1; alto = moldura.clientHeight || 1;
  mostrar(alvo());
}
redesenhar();
territorio.onload = redesenhar;
territorio.src = `${RAIZ}img/territorio.webp`;
fetch(`${RAIZ}img/mundo.bin.gz`)
  .then((r) => { if (!r.ok) throw new Error(r.status); return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); })
  .then((b) => {
    mapa.set(new Uint8Array(b));
    const c = [];
    mapa.forEach((v, i) => { const t = v & 15; if (t && t < 9) c.push(i); });
    casas = Uint32Array.from(c.sort((x, y) => (mapa[x] & 15) - (mapa[y] & 15)));
    redesenhar();
    encher();
    marchar();
  })
  .catch(() => { /* fica só o território */ });
new ResizeObserver(redesenhar).observe(moldura);
document.fonts?.ready.then(redesenhar);
escuro.addEventListener('change', redesenhar);

/* ---- Vida: conquistas que mudam o mapa e aparecem na lista de avisos ---- */
const vida = document.getElementById('vida');
const traco = vida.getContext('2d');
const lista = document.querySelector('.avisos-mapa ol');
const relogioAvisos = new Intl.DateTimeFormat(document.documentElement.lang, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const ataques = [], ondas = [];
let escolhida = -1, ultimaVida = 0, proximoAtaque = 0, aVista = true;
new IntersectionObserver((e) => { aVista = e[0].isIntersecting; }).observe(moldura);

function avisar(tribo, x, y, antiga, quando) {
  const li = document.createElement('li'), texto = document.createElement('span'), hora = document.createElement('time');
  li.style.setProperty('--c', CORES[tribo]);
  texto.textContent = T.tomou.replace('{0}', TRIBOS[tribo]).replace('{1}', `${x + MINIMO}|${y + MINIMO}`).replace('{2}', TRIBOS[antiga]);
  hora.textContent = relogioAvisos.format(quando);
  li.append(texto, hora);
  lista.prepend(li);
  while (lista.children.length > 3) lista.lastChild.remove();
}

/** Uma aldeia de tribo e outra, perto, de uma tribo inimiga. */
function sortear() {
  const meioX = largo / 2 / vista.campo, meioY = alto / 2 / vista.campo;
  for (let n = 0; n < 300; n++) {
    const i = casas[Math.floor(Math.random() * casas.length)], x = i % CAMPOS, y = Math.floor(i / CAMPOS), tribo = mapa[i] & 15;
    if (tribo < 3 || Math.abs(x + MINIMO - vista.cx) > meioX || Math.abs(y + MINIMO - vista.cy) > meioY) continue;
    for (let k = 0; k < 60; k++) {
      const tx = x + Math.round((Math.random() - .5) * 60), ty = y + Math.round((Math.random() - .5) * 60);
      const j = ty * CAMPOS + tx, d = Math.hypot(tx - x, ty - y), t = mapa[j] & 15;
      if (tx < 0 || ty < 0 || tx >= CAMPOS || ty >= CAMPOS || t < 3 || t > 8 || t === tribo || d < 7) continue;
      return { x, y, tx, ty, j, tribo, d };
    }
  }
  return null;
}

/** A lista começa com três avisos, para não estar vazia nem depender do movimento. */
function encher() {
  for (let n = 3; n > 0; n--) {
    let s = null;
    for (let k = 0; k < 20 && !s; k++) s = sortear();
    if (s) avisar(s.tribo, s.tx, s.ty, mapa[s.j] & 15, Date.now() - n * 7 * 60_000);
  }
}

function marchar(agora = performance.now()) {
  if (semMovimento.matches && !explorando) return;
  requestAnimationFrame(marchar);
  if (agora - ultimaVida < 30 || !casas.length || !aVista && !explorando) return;
  ultimaVida = agora;
  const ppp = Math.min(devicePixelRatio || 1, 2);
  if (vida.width !== tela.width || vida.height !== tela.height) { vida.width = tela.width; vida.height = tela.height; }
  traco.setTransform(1, 0, 0, 1, 0, 0);
  traco.clearRect(0, 0, vida.width, vida.height);
  traco.setTransform(ppp, 0, 0, ppp, 0, 0);
  const ecra = (x, y) => [largo / 2 + (x + .5 + MINIMO - vista.cx) * vista.campo, alto / 2 + (y + .5 + MINIMO - vista.cy) * vista.campo];
  if (!semMovimento.matches && agora > proximoAtaque && ataques.length < 5) {
    const s = sortear();
    if (s) ataques.push({ ...s, inicio: agora, duracao: 3000 + s.d * 120 });
    proximoAtaque = agora + 1400 + Math.random() * 1400;
  }
  let mudou = false;
  for (let n = ataques.length - 1; n >= 0; n--) {
    const q = ataques[n], p = (agora - q.inicio) / q.duracao;
    if (p >= 1) {
      const antiga = mapa[q.j] & 15;
      ataques.splice(n, 1);
      ondas.push({ x: q.tx, y: q.ty, cor: CORES[q.tribo], inicio: agora });
      if (antiga !== q.tribo) { mapa[q.j] = (mapa[q.j] & 48) | q.tribo; mudou = true; avisar(q.tribo, q.tx, q.ty, antiga, Date.now()); }
      continue;
    }
    const [ax, ay] = ecra(q.x, q.y), [bx, by] = ecra(q.tx, q.ty), x = ax + (bx - ax) * p, y = ay + (by - ay) * p;
    traco.lineCap = 'round'; traco.strokeStyle = noite() ? 'rgba(233,237,239,.4)' : 'rgba(28,35,41,.4)'; traco.lineWidth = 1.25;
    traco.beginPath(); traco.moveTo(ax, ay); traco.lineTo(bx, by); traco.stroke();
    traco.strokeStyle = CORES[q.tribo]; traco.lineWidth = 2.5;
    traco.beginPath(); traco.moveTo(ax, ay); traco.lineTo(x, y); traco.stroke();
    traco.fillStyle = noite() ? '#fff' : '#1c2329'; traco.beginPath(); traco.arc(x, y, 3, 0, 7); traco.fill();
  }
  for (let n = ondas.length - 1; n >= 0; n--) {
    const o = ondas[n], p = (agora - o.inicio) / 900;
    if (p >= 1) { ondas.splice(n, 1); continue; }
    const [x, y] = ecra(o.x, o.y);
    traco.globalAlpha = 1 - p; traco.strokeStyle = o.cor; traco.lineWidth = 2;
    traco.beginPath(); traco.arc(x, y, 4 + 18 * p, 0, 7); traco.stroke(); traco.globalAlpha = 1;
  }
  if (explorando && escolhida >= 0) {
    const [x, y] = ecra(escolhida % CAMPOS, Math.floor(escolhida / CAMPOS)), r = Math.max(7, vista.campo * .75);
    traco.strokeStyle = noite() ? '#fff' : '#1c2329'; traco.lineWidth = 2.5; traco.strokeRect(x - r, y - r, 2 * r, 2 * r);
  }
  if (mudou) mostrar(vista);
}

/** O que está num campo, por palavras. */
function descrever(i) {
  const t = mapa[i] & 15, sitio = `${i % CAMPOS + MINIMO}|${Math.floor(i / CAMPOS) + MINIMO}`;
  return t < 1 || t > 8 ? sitio : `${sitio}  ${TRIBOS[t] || (t === 1 ? T.barbara : T.outra)}`;
}

/* ---- Explorar: o mapa passa para a frente e obedece ao rato, ao toque e ao teclado ---- */
{
  const mundo = moldura;
  const leme = document.querySelector('.leme');
  const abrir = document.querySelector('.explorar');
  const placa = document.getElementById('aldeia');
  const resto = document.querySelectorAll('.topo, .frase, .avisos-mapa, main > section:not(.abertura), footer');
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
    vista = null;
    largo = mundo.clientWidth; alto = mundo.clientHeight;
    if (sim) {
      mostrar(limitar({ cx: INICIO[0], cy: INICIO[1], campo: Math.max(menorCampo() * 2, 5) }));
      leme.querySelector('.fechar').focus();
      if (semMovimento.matches) marchar();
    } else { redesenhar(); abrir.focus({ preventScroll: true }); }
  };
  abrir.addEventListener('click', () => ligar(true));
  leme.querySelector('.fechar').addEventListener('click', () => ligar(false));

  const aproximar = (vezes, x = largo / 2, y = alto / 2) => {
    
    const campo = Math.min(40, Math.max(menorCampo(), vista.campo * vezes));
    const dx = x - largo / 2, dy = y - alto / 2;
    mostrar(limitar({ cx: vista.cx + dx / vista.campo - dx / campo, cy: vista.cy + dy / vista.campo - dy / campo, campo }));
  };
  leme.querySelectorAll('[data-zoom]').forEach((b) => b.addEventListener('click', () => aproximar(Number(b.dataset.zoom))));
  mundo.addEventListener('wheel', (e) => { if (explorando) { e.preventDefault(); aproximar(Math.exp(-e.deltaY / 500), e.clientX, e.clientY); } }, { passive: false });
  mundo.addEventListener('pointerdown', (e) => {
    if (!explorando) return;
    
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
    const px = vista.cx + (e.clientX - largo / 2) / vista.campo - MINIMO, py = vista.cy + (e.clientY - alto / 2) / vista.campo - MINIMO;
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
