'use strict';

const semMovimento = matchMedia('(prefers-reduced-motion: reduce)');
const T = JSON.parse(document.getElementById('textos').textContent);
const tela = document.getElementById('mapa');
const RAIZ = tela.dataset.raiz;
const noite = () => document.documentElement.dataset.tema !== 'dia';
const MINIMO = 235; // primeira coordenada do jogo que aparece no mapa
const CAMPOS = 530; // campos por lado
const MEIO = CAMPOS / 2;
const TRIBOS = [, , , 'LOBOS', 'CORVO', 'FALCÃO', 'MURO', 'FERRO', 'URSO'];
const CORES = [null, null, null, '#ffbe45', '#4da3ff', '#ff5a4d', '#a67bff', '#2fd6b5', '#ff8a3d'];
const DE_DIA = ['#000000', '#8fa0a8', '#52646e', '#a86f00', '#1566b8', '#bd2b20', '#6a3fc4', '#0b7f6a', '#b85210'];
const DE_NOITE = ['#000000', '#3f5666', '#8fa9ba', ...CORES.slice(3)];
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

/* ---- O mundo: um byte por campo, com o tipo em baixo e o tamanho da aldeia em cima.
        No espaço, o centro do mapa é (0, 0), x vai para leste, z para sul e y para cima. ---- */
const mapa = new Uint8Array(CAMPOS * CAMPOS);
let casas = new Uint32Array(0); // os campos que têm aldeia
const vertice = new Map();
const territorio = new Image();

/* ---- Desenho em WebGL ---- */
let gl = null, cena = null;
let largo = 1, alto = 1, detalhe = Math.min(devicePixelRatio || 1, 1.5);
const ABERTURA = Math.tan(.36); // metade do campo de visão

const CHAO = [`#version 300 es
in vec2 p; uniform mat4 vp; out vec2 m;
void main() { m = p; gl_Position = vp * vec4(p.x, 0., p.y, 1.); }`, `#version 300 es
precision highp float; in vec2 m; out vec4 cor;
uniform sampler2D territorio; uniform float onda, luz, dia; uniform vec2 olho;
float linha(float passo, float grossura) {
  vec2 g = abs(fract((m - 35.) / passo + .5) - .5) * passo, f = fwidth(m) * grossura;
  vec2 l = 1. - smoothstep(vec2(0.), f, g);
  return max(l.x, l.y);
}
void main() {
  float d = length(m), borda = smoothstep(300., 190., d), chegou = smoothstep(onda, onda - 40., d);
  vec4 t = texture(territorio, m / ${CAMPOS}. + .5);
  float crista = exp(-pow((d - onda) / 14., 2.));
  float perto = smoothstep(260., 40., distance(m, olho));
  float g = linha(100., 1.6) * .34 + linha(10., 1.2) * .1 * perto;
  vec3 tinta = mix(vec3(.55, .75, .9), vec3(.12, .2, .26), dia);
  vec4 c = t * mix(.3, .38, dia) * chegou + vec4(tinta, 1.) * (g * chegou + crista * .4);
  cor = c * borda * luz;
}`];

const PONTOS = [`#version 300 es
in vec2 p; in vec3 d; uniform mat4 vp; uniform float escala, onda, luz, dia, t; uniform vec3 cores[9];
out vec4 v; out float nitido;
void main() {
  float r = length(p), chegou = smoothstep(onda, onda - 26., r), crista = exp(-pow((r - onda) / 16., 2.));
  bool brava = d.x < 1.5;
  gl_Position = vp * vec4(p.x, crista * 16., p.y, 1.);
  float s = (brava ? .5 : .75 + d.y * .3) * escala / gl_Position.w;
  gl_PointSize = clamp(s * 2.7, 2., 90.);
  float brilho = .78 + .22 * sin(t * (.5 + d.z) + d.z * 40.);
  float a = min(1., s * s * .8 + .12) * (chegou * brilho + crista * 1.6) * (brava ? .55 : 1.) * smoothstep(300., 250., r) * luz;
  v = vec4(mix(cores[int(d.x)], vec3(1.), crista * .5 * (1. - dia)), a);
  nitido = smoothstep(2., 7., s);
}`, `#version 300 es
precision highp float; in vec4 v; in float nitido; out vec4 cor; uniform float dia;
void main() {
  float r = length(gl_PointCoord - .5) * 2.;
  float nucleo = mix(smoothstep(.62, .2, r), (1. - smoothstep(.27, .32, r)) * (.72 + .28 * smoothstep(.3, .0, r)), nitido);
  float halo = exp(-r * r * 4.5) * (1. - smoothstep(.75, 1., r)) * mix(.55, .18, dia);
  float a = min(1., nucleo + halo) * v.a;
  cor = vec4(v.rgb * a, a);
}`];

const FAISCAS = [`#version 300 es
in vec4 p; in vec4 c; uniform mat4 vp; uniform float escala; out vec4 v;
void main() { gl_Position = vp * vec4(p.xyz, 1.); gl_PointSize = clamp(p.w * escala / gl_Position.w, 1.5, 120.); v = c; }`, `#version 300 es
precision highp float; in vec4 v; out vec4 cor;
void main() { float r = length(gl_PointCoord - .5) * 2.; float a = (smoothstep(.4, .1, r) + exp(-r * r * 5.) * .5) * (1. - smoothstep(.8, 1., r)) * v.a; cor = vec4(v.rgb * a, a); }`];

function programa([vs, fs]) {
  const p = gl.createProgram();
  for (const [tipo, fonte] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(tipo);
    gl.shaderSource(s, fonte); gl.compileShader(s); gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'WebGL');
  const u = {};
  for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
    const nome = gl.getActiveUniform(p, i).name.replace('[0]', '');
    u[nome] = gl.getUniformLocation(p, nome);
  }
  return { p, u };
}

/** Um conjunto de vértices: [nome, quantos números, a partir de qual], todos no mesmo buffer. */
function forma(prog, passo, campos, dados, uso) {
  const va = gl.createVertexArray(), b = gl.createBuffer();
  gl.bindVertexArray(va); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, dados, uso);
  for (const [nome, n, desde] of campos) {
    const l = gl.getAttribLocation(prog.p, nome);
    gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, passo * 4, desde * 4);
  }
  return { va, b };
}

const MAX_FAISCAS = 4000;
const faiscas = new Float32Array(MAX_FAISCAS * 8);
let quantas = 0;

function montar() {
  const chao = programa(CHAO), pontos = programa(PONTOS), luzes = programa(FAISCAS);
  const m = 320;
  cena = {
    chao, pontos, luzes,
    fChao: forma(chao, 2, [['p', 2, 0]], new Float32Array([-m, -m, m, -m, -m, m, m, m]), gl.STATIC_DRAW),
    fLuzes: forma(luzes, 8, [['p', 4, 0], ['c', 4, 4]], faiscas, gl.DYNAMIC_DRAW),
    fPontos: null, textura: gl.createTexture(),
  };
  gl.bindTexture(gl.TEXTURE_2D, cena.textura);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.enable(gl.BLEND);
  porTerritorio(); porAldeias();
}

function porTerritorio() {
  if (!cena || !territorio.naturalWidth) return;
  gl.bindTexture(gl.TEXTURE_2D, cena.textura);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, territorio);
}

function porAldeias() {
  if (!cena || !casas.length) return;
  const d = new Float32Array(casas.length * 5);
  casas.forEach((i, n) => {
    d.set([i % CAMPOS + .5 - MEIO, Math.floor(i / CAMPOS) + .5 - MEIO, mapa[i] & 15, mapa[i] >> 4, (n * .618034) % 1], n * 5);
    vertice.set(i, n);
  });
  cena.fPontos = forma(cena.pontos, 5, [['p', 2, 0], ['d', 3, 2]], d, gl.DYNAMIC_DRAW);
}

function mudarDono(i, tribo) {
  mapa[i] = (mapa[i] & 48) | tribo;
  if (!cena?.fPontos) return;
  gl.bindBuffer(gl.ARRAY_BUFFER, cena.fPontos.b);
  gl.bufferSubData(gl.ARRAY_BUFFER, (vertice.get(i) * 5 + 2) * 4, new Float32Array([tribo]));
}

/* ---- A câmara: { x, z, longe, altura, volta }, com os ângulos em radianos ---- */
const camara = { x: 0, z: 0, longe: 900, altura: 1.25, volta: -.9, luz: 1 };
let vp = new Float32Array(16), eixos = null;

function olhar(c) {
  const ca = Math.cos(c.altura), sa = Math.sin(c.altura), cv = Math.cos(c.volta), sv = Math.sin(c.volta);
  const f = [-sv * ca, -sa, -cv * ca], r = [cv, 0, -sv], u = [-sv * sa, ca, -cv * sa];
  const o = [c.x - f[0] * c.longe, -f[1] * c.longe, c.z - f[2] * c.longe];
  eixos = { f, r, u, o };
  const e = 1 / ABERTURA, ax = e * alto / largo, perto = 2, fim = 4000, a = (fim + perto) / (perto - fim), b = 2 * fim * perto / (perto - fim);
  const esc = (v) => -(v[0] * o[0] + v[1] * o[1] + v[2] * o[2]), tr = esc(r), tu = esc(u), tf = -esc(f);
  vp.set([r[0] * ax, u[0] * e, -f[0] * a, f[0], r[1] * ax, u[1] * e, -f[1] * a, f[1], r[2] * ax, u[2] * e, -f[2] * a, f[2], tr * ax, tu * e, tf * a + b, -tf]);
}

/** Do ecrã para o chão. */
function noChao(px, py) {
  const nx = (px / largo * 2 - 1) * ABERTURA * largo / alto, ny = (1 - py / alto * 2) * ABERTURA, { f, r, u, o } = eixos;
  const d = f.map((v, i) => v + r[i] * nx + u[i] * ny), t = -o[1] / Math.min(d[1], -.02);
  return [o[0] + d[0] * t, o[2] + d[2] * t];
}

/** Do mundo para o ecrã, em píxeis CSS, ou null se estiver atrás de quem vê. */
function noEcra(x, y, z) {
  const w = vp[3] * x + vp[7] * y + vp[11] * z + vp[15];
  if (w < 4) return null;
  return [((vp[0] * x + vp[4] * y + vp[8] * z + vp[12]) / w + 1) * largo / 2, (1 - (vp[1] * x + vp[5] * y + vp[9] * z + vp[13]) / w) * alto / 2];
}

let onda = semMovimento.matches ? 999 : 0, inicioOnda = 0;

function desenhar(agora) {
  if (!cena) return;
  const l = Math.round(largo * detalhe), a = Math.round(alto * detalhe), dia = noite() ? 0 : 1;
  if (tela.width !== l || tela.height !== a) { tela.width = l; tela.height = a; }
  olhar(camara);
  gl.viewport(0, 0, l, a); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  gl.blendFunc(gl.ONE, dia ? gl.ONE_MINUS_SRC_ALPHA : gl.ONE);
  const escala = a / 2 / ABERTURA;
  const usar = ({ p, u }) => { gl.useProgram(p); gl.uniformMatrix4fv(u.vp, false, vp); gl.uniform1f(u.escala, escala); gl.uniform1f(u.onda, onda); gl.uniform1f(u.luz, camara.luz); gl.uniform1f(u.dia, dia); return u; };
  let u = usar(cena.chao);
  gl.uniform2f(u.olho, camara.x, camara.z);
  gl.bindVertexArray(cena.fChao.va); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  if (cena.fPontos) {
    u = usar(cena.pontos);
    gl.uniform1f(u.t, semMovimento.matches ? 0 : agora / 1000 % 10000);
    gl.uniform3fv(u.cores, (dia ? DE_DIA : DE_NOITE).flatMap(rgb));
    gl.bindVertexArray(cena.fPontos.va); gl.drawArrays(gl.POINTS, 0, casas.length);
  }
  if (quantas) {
    usar(cena.luzes);
    gl.bindVertexArray(cena.fLuzes.va); gl.bindBuffer(gl.ARRAY_BUFFER, cena.fLuzes.b);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, faiscas.subarray(0, quantas * 8)); gl.drawArrays(gl.POINTS, 0, quantas);
  }
  legendar();
}

/* ---- Por cima, a duas dimensões: os nomes dos continentes e a aldeia escolhida ---- */
const letras = document.getElementById('letras');
const caneta = letras.getContext('2d');
let explorando = false, escolhida = -1, letrasSujas = false;
/** Os ataques colados na página: { a, b, tribo, chegada, viagem }, em campos do mapa e milissegundos. */
let apontados = [], apontar = false;
function legendar() {
  const alvos = apontar && !explorando ? new Map(apontados.map((q) => [q.nome, q.b])) : new Map();
  if (!explorando && !alvos.size) { if (letrasSujas) { caneta.setTransform(1, 0, 0, 1, 0, 0); caneta.clearRect(0, 0, letras.width, letras.height); letrasSujas = false; } return; }
  const ppp = Math.min(devicePixelRatio || 1, 2);
  if (letras.width !== Math.round(largo * ppp) || letras.height !== Math.round(alto * ppp)) { letras.width = Math.round(largo * ppp); letras.height = Math.round(alto * ppp); }
  caneta.setTransform(ppp, 0, 0, ppp, 0, 0); caneta.clearRect(0, 0, largo, alto); letrasSujas = true;
  caneta.font = '600 13px Archivo, sans-serif'; caneta.fillStyle = noite() ? 'rgba(214,232,244,.7)' : 'rgba(18,34,44,.75)';
  for (const [nome, [x, z]] of alvos) {
    const p = noEcra(x, 0, z);
    if (!p) continue;
    caneta.strokeStyle = noite() ? '#ff8d93' : '#a3212a'; caneta.lineWidth = 2;
    caneta.beginPath(); caneta.arc(p[0], p[1], 13, 0, 7); caneta.stroke();
    caneta.font = '650 15px Archivo, sans-serif'; caneta.lineWidth = 5; caneta.lineJoin = 'round';
    caneta.strokeStyle = noite() ? 'rgba(8,22,32,.85)' : 'rgba(244,248,249,.9)'; caneta.strokeText(nome, p[0] + 20, p[1] + 5);
    caneta.fillStyle = noite() ? '#fff' : '#10212b'; caneta.fillText(nome, p[0] + 20, p[1] + 5);
  }
  if (!explorando) return;
  for (let x = 2; x < 8; x++) for (let y = 2; y < 8; y++) {
    const p = noEcra(x * 100 - 500, 0, y * 100 - 500);
    if (p) caneta.fillText(`K${y}${x}`, p[0] + 7, p[1] + 17);
  }
  if (escolhida >= 0) {
    const p = noEcra(escolhida % CAMPOS + .5 - MEIO, 0, Math.floor(escolhida / CAMPOS) + .5 - MEIO);
    if (p) { caneta.strokeStyle = noite() ? '#fff' : '#12222c'; caneta.lineWidth = 2; caneta.beginPath(); caneta.arc(p[0], p[1], Math.max(9, alto / 2 / ABERTURA / camara.longe), 0, 7); caneta.stroke(); }
  }
}

/* ---- Vida: ataques em arco que mudam aldeias de dono e entram na lista de avisos ---- */
const lista = document.querySelector('.avisos-mapa ol');
const relogioAvisos = new Intl.DateTimeFormat(document.documentElement.lang, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const ataques = [], clarões = [];
let proximoAtaque = 0;

function avisar(tribo, i, antiga, quando) {
  const li = document.createElement('li'), texto = document.createElement('span'), hora = document.createElement('time');
  li.style.setProperty('--c', CORES[tribo]);
  texto.textContent = T.tomou.replace('{0}', TRIBOS[tribo]).replace('{1}', `${i % CAMPOS + MINIMO}|${Math.floor(i / CAMPOS) + MINIMO}`).replace('{2}', TRIBOS[antiga]);
  hora.textContent = relogioAvisos.format(quando);
  li.append(texto, hora); lista.prepend(li);
  while (lista.children.length > 3) lista.lastChild.remove();
}

/** Uma aldeia de tribo e outra, de uma tribo inimiga, à distância de um arco bonito. */
function sortear() {
  for (let n = 0; n < 1500; n++) {
    const i = casas[Math.floor(Math.random() * casas.length)], tribo = mapa[i] & 15, x = i % CAMPOS, y = Math.floor(i / CAMPOS);
    if (tribo < 3 || Math.hypot(x - MEIO - camara.x, y - MEIO - camara.z) > 190) continue;
    for (let k = 0; k < 40; k++) {
      const tx = x + Math.round((Math.random() - .5) * 170), ty = y + Math.round((Math.random() - .5) * 170), j = ty * CAMPOS + tx;
      if (tx < 0 || ty < 0 || tx >= CAMPOS || ty >= CAMPOS) continue;
      const t = mapa[j] & 15, d = Math.hypot(tx - x, ty - y);
      if (t < 3 || t > 8 || t === tribo || d < 18) continue;
      return { a: [x + .5 - MEIO, y + .5 - MEIO], b: [tx + .5 - MEIO, ty + .5 - MEIO], j, tribo, d };
    }
  }
  return null;
}

function faisca(x, y, z, tam, c, a) {
  if (quantas < MAX_FAISCAS) faiscas.set([x, y, z, tam, c[0], c[1], c[2], a], quantas++ * 8);
}

function animarAtaques(agora) {
  quantas = 0;
  const cores = noite() ? DE_NOITE : DE_DIA, luz = Math.max(.35, camara.luz);
  if (!semMovimento.matches && onda > 330 && agora > proximoAtaque && ataques.length < 9) {
    const s = sortear();
    if (s) ataques.push({ ...s, inicio: agora, duracao: 1700 + s.d * 26 });
    proximoAtaque = agora + 450 + Math.random() * 900;
  }
  for (let n = ataques.length - 1; n >= 0; n--) {
    const q = ataques[n], p = (agora - q.inicio) / q.duracao, c = rgb(cores[q.tribo]), alt = 8 + q.d * .3;
    const em = (k) => [q.a[0] + (q.b[0] - q.a[0]) * k, 4 * alt * k * (1 - k), q.a[1] + (q.b[1] - q.a[1]) * k];
    if (p >= 1) {
      const antiga = mapa[q.j] & 15;
      ataques.splice(n, 1);
      clarões.push({ x: q.b[0], z: q.b[1], c, inicio: agora, r: 15 });
      if (antiga !== q.tribo) { mudarDono(q.j, q.tribo); avisar(q.tribo, q.j, antiga, Date.now()); dispatchEvent(new CustomEvent('conquista', { detail: { i: q.j, nova: q.tribo, antiga } })); }
      continue;
    }
    for (let k = 0; k < 130; k++) { // a cauda, mais fina e apagada para trás
      const t = p - k / 130 * .5;
      if (t < 0) break;
      const f = 1 - k / 130;
      faisca(...em(t), .5 + 1.1 * f, c, f * f * .8 * luz);
    }
    faisca(...em(p), 5, noite() ? [1, 1, 1] : c, luz);
  }
  // Os colados ficam no ar até à hora deles: o caminho todo, a cabeça onde o ataque vai e uma luz a correr por ele.
  if (apontar) for (const q of apontados) {
    const falta = q.chegada - Date.now(), c = rgb(cores[q.tribo] || cores[2]), d = Math.hypot(q.b[0] - q.a[0], q.b[1] - q.a[1]);
    if (falta <= 0) { if (!q.caiu && !semMovimento.matches) clarões.push({ x: q.b[0], z: q.b[1], c, inicio: agora, r: 22 }); q.caiu = true; continue; }
    const p = Math.max(.04, 1 - falta / q.viagem), pontos = Math.min(90, Math.round(d * 2)), corre = semMovimento.matches ? -1 : agora / 2600 % 1;
    const em = (k) => [q.a[0] + (q.b[0] - q.a[0]) * k, d * 1.1 * k * (1 - k), q.a[1] + (q.b[1] - q.a[1]) * k];
    for (let k = 0; k <= pontos; k++) {
      const t = k / pontos, luz = Math.exp(-(((t - corre) * 9) ** 2));
      faisca(...em(t), t < p ? .75 : .45, c, (t < p ? .75 : .2) + luz * .5);
    }
    faisca(...em(p), 3.4, noite() ? [1, 1, 1] : c, 1);
  }
  for (let n = clarões.length - 1; n >= 0; n--) {
    const o = clarões[n], p = (agora - o.inicio) / 1300;
    if (p >= 1) { clarões.splice(n, 1); continue; }
    const e = 1 - (1 - p) ** 3, a = (1 - p) ** 2 * luz, voltas = 90;
    for (let k = 0; k < voltas; k++) faisca(o.x + Math.cos(k / voltas * 6.2832) * o.r * e, .2, o.z + Math.sin(k / voltas * 6.2832) * o.r * e, 1.2, o.c, a);
    for (let k = 0; k < 30; k++) faisca(o.x, k * .9 * e, o.z, 1.6 * (1 - k / 34), o.c, a * (1 - k / 30));
  }
}

/** Uma onda de luz pelo mundo todo: na chegada e quando a simulação fica pronta. */
function celebrar() { if (!semMovimento.matches) { inicioOnda = performance.now(); onda = 0; } }

/* ---- Cada secção tem um ponto de vista; a câmara segue o scroll ---- */
const paragens = [...document.querySelectorAll('[data-camara]')].map((e) => {
  const [x, z, longe, altura, volta, luz] = e.dataset.camara.split(',').map(Number);
  return { e, x, z, longe, altura, volta, luz };
});
const CHAVES = ['x', 'z', 'longe', 'altura', 'volta', 'luz'];
let livre = null; // a vista de quem está a explorar
const rato = { x: 0, y: 0 };

function destino(agora) {
  if (livre) return livre;
  const meio = alto / 2, c = {};
  let a = paragens[0], b = a, t = 0;
  for (let n = 0; n < paragens.length - 1; n++) {
    const fim = paragens[n].e.getBoundingClientRect().bottom, zona = alto * .45; // a viagem faz-se na passagem de uma secção para a outra
    if (fim < meio + zona) { a = paragens[n]; b = paragens[n + 1]; t = Math.min(1, Math.max(0, (meio + zona - fim) / (2 * zona))); }
  }
  t = t * t * (3 - 2 * t);
  for (const k of CHAVES) c[k] = a[k] + (b[k] - a[k]) * t;
  c.longe *= Math.max(1, Math.min(1.5, .75 + alto / largo * .35)); // num telemóvel, ver de mais longe
  if (!semMovimento.matches) { c.volta += Math.sin(agora / 9000) * .1 - rato.x * .07; c.altura += rato.y * .04; }
  return c;
}

let ultimo = 0, lentos = 0, pedido = 0;
function passo(agora) {
  pedido = semMovimento.matches ? 0 : requestAnimationFrame(passo);
  const dt = Math.min(100, agora - ultimo);
  if (!semMovimento.matches && dt < 12) return; // chega de 60 por segundo
  ultimo = agora;
  // Se a placa gráfica não acompanha, menos píxeis em vez de aos soluços.
  if (dt > 30) { if (++lentos > 40 && detalhe > .6) { detalhe *= .8; lentos = 0; document.documentElement.classList.toggle('leve', detalhe < .75); } } else lentos = Math.max(0, lentos - .5);
  if (!semMovimento.matches && inicioOnda && onda < 999) { onda = (agora - inicioOnda) * .17; if (onda > 420) onda = 999; }
  const alvo = destino(agora), k = semMovimento.matches ? 1 : 1 - Math.exp(-dt / (livre ? 90 : 420));
  for (const c of CHAVES) camara[c] += (alvo[c] - camara[c]) * k;
  animarAtaques(agora);
  desenhar(agora);
}
const redesenhar = () => { if (!pedido) requestAnimationFrame(passo); };

function medir() { largo = tela.clientWidth || 1; alto = tela.clientHeight || 1; redesenhar(); }

try {
  gl = tela.getContext('webgl2', { alpha: true, antialias: false, powerPreference: 'high-performance' });
  if (gl) montar();
} catch (e) { console.warn(e); cena = null; }
document.documentElement.classList.toggle('sem-mapa', !cena);
tela.addEventListener('webglcontextlost', (e) => { e.preventDefault(); cena = null; });
tela.addEventListener('webglcontextrestored', () => { montar(); redesenhar(); });
territorio.onload = () => { porTerritorio(); redesenhar(); };
territorio.src = `${RAIZ}img/territorio.webp`;
fetch(`${RAIZ}img/mundo.bin.gz`)
  .then((r) => { if (!r.ok) throw new Error(r.status); return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); })
  .then((b) => {
    mapa.set(new Uint8Array(b));
    const c = [];
    mapa.forEach((v, i) => { const t = v & 15; if (t && t < 9) c.push(i); });
    casas = Uint32Array.from(c.sort((x, y) => (mapa[x] & 15) - (mapa[y] & 15)));
    porAldeias();
    camara.x = camara.z = 0;
    for (let n = 3; n > 0; n--) { const s = sortear(); if (s) avisar(s.tribo, s.j, mapa[s.j] & 15, Date.now() - n * 7 * 60_000); }
    celebrar(); redesenhar();
  })
  .catch(() => { /* fica só o território */ });
addEventListener('resize', medir);
addEventListener('scroll', redesenhar, { passive: true });
addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { rato.x = e.clientX / largo - .5; rato.y = e.clientY / alto - .5; } }, { passive: true });
semMovimento.addEventListener('change', () => { if (semMovimento.matches) { onda = 999; ataques.length = clarões.length = 0; } redesenhar(); });
medir();

/** O que está num campo, por palavras. */
function descrever(i) {
  const t = mapa[i] & 15, sitio = `${i % CAMPOS + MINIMO}|${Math.floor(i / CAMPOS) + MINIMO}`;
  return t < 1 || t > 8 ? sitio : `${sitio}  ${TRIBOS[t] || (t === 1 ? T.barbara : T.outra)}`;
}

/* ---- Explorar: a página sai da frente e o mapa obedece ao rato, ao toque e ao teclado ---- */
if (cena) {
  const leme = document.querySelector('.leme');
  const abrir = document.querySelector('.explorar');
  const placa = document.getElementById('aldeia');
  const resto = document.querySelectorAll('.topo, main, footer');
  const dica = placa.textContent;
  const dedos = new Map();
  let arrastou = 0;
  abrir.hidden = false;

  const andar = (dx, dz) => {
    livre.x = Math.max(-MEIO, Math.min(MEIO, livre.x + dx)); livre.z = Math.max(-MEIO, Math.min(MEIO, livre.z + dz)); redesenhar();
  };
  const aproximar = (vezes) => {
    livre.longe = Math.max(28, Math.min(650, livre.longe / vezes));
    livre.altura = 1.12 - .3 * (1 - Math.min(1, livre.longe / 260)); // de perto, inclina-se
    redesenhar();
  };
  const ligar = (sim) => {
    livre = sim ? { ...camara, luz: 1, volta: 0, longe: Math.min(camara.longe, 240), altura: 1.1 } : null;
    explorando = sim; escolhida = -1; placa.textContent = dica;
    document.documentElement.classList.toggle('a-explorar', sim);
    resto.forEach((e) => { e.inert = sim; });
    leme.hidden = !sim;
    if (sim) leme.querySelector('.fechar').focus(); else abrir.focus({ preventScroll: true });
    redesenhar();
  };
  abrir.addEventListener('click', () => ligar(true));
  leme.querySelector('.fechar').addEventListener('click', () => ligar(false));
  leme.querySelectorAll('[data-zoom]').forEach((b) => b.addEventListener('click', () => aproximar(Number(b.dataset.zoom))));
  tela.addEventListener('wheel', (e) => {
    if (!explorando) return;
    e.preventDefault();
    const [x, z] = noChao(e.clientX, e.clientY), antes = livre.longe;
    aproximar(Math.exp(-e.deltaY / 500));
    const k = 1 - livre.longe / antes;
    andar((x - livre.x) * k, (z - livre.z) * k);
  }, { passive: false });
  tela.addEventListener('pointerdown', (e) => {
    if (!explorando) return;
    tela.setPointerCapture(e.pointerId); dedos.set(e.pointerId, e); if (dedos.size === 1) arrastou = 0;
  });
  tela.addEventListener('pointermove', (e) => {
    const antes = dedos.get(e.pointerId);
    if (!antes) return;
    const outro = [...dedos.values()].find((d) => d.pointerId !== e.pointerId);
    if (outro) {
      const d = (p) => Math.hypot(p.clientX - outro.clientX, p.clientY - outro.clientY) || 1;
      aproximar(d(e) / d(antes)); arrastou = 99;
    } else {
      const a = noChao(antes.clientX, antes.clientY), b = noChao(e.clientX, e.clientY);
      arrastou += Math.abs(e.clientX - antes.clientX) + Math.abs(e.clientY - antes.clientY);
      const dx = a[0] - b[0], dz = a[1] - b[1], m = Math.min(1, 60 / (Math.hypot(dx, dz) || 1)); // perto do horizonte, um píxel são muitos campos
      andar(dx * m, dz * m);
    }
    dedos.set(e.pointerId, e);
  });
  tela.addEventListener('pointercancel', (e) => dedos.delete(e.pointerId));
  tela.addEventListener('pointerup', (e) => {
    if (!dedos.delete(e.pointerId) || arrastou > 8) return;
    const [cx, cz] = noChao(e.clientX, e.clientY), px = cx + MEIO, py = cz + MEIO;
    let melhor = -1, perto = Math.max(1.2, 12 * camara.longe * ABERTURA * 2 / alto); // de longe, a aldeia mais próxima do dedo
    const r = Math.ceil(perto);
    for (let y = Math.max(0, Math.floor(py) - r); y <= Math.min(CAMPOS - 1, py + r); y++) for (let x = Math.max(0, Math.floor(px) - r); x <= Math.min(CAMPOS - 1, px + r); x++) {
      const t = mapa[y * CAMPOS + x] & 15, d = Math.hypot(x + .5 - px, y + .5 - py);
      if (t && t < 9 && d < perto) { perto = d; melhor = y * CAMPOS + x; }
    }
    escolhida = melhor;
    placa.textContent = melhor < 0 ? dica : descrever(melhor);
    redesenhar();
  });
  addEventListener('keydown', (e) => {
    if (!explorando) return;
    const p = livre.longe * .12, anda = { ArrowLeft: [-p, 0], ArrowRight: [p, 0], ArrowUp: [0, -p], ArrowDown: [0, p] }[e.key];
    if (e.key === 'Escape') ligar(false);
    else if (e.key === '+' || e.key === '=') aproximar(1.4);
    else if (e.key === '-') aproximar(1 / 1.4);
    else if (anda) { e.preventDefault(); andar(...anda); }
  });
}
