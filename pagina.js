'use strict';

/* ---- Dia e noite: segue o sistema até alguém escolher ---- */
{
  const botao = document.querySelector('.tema');
  const raiz = document.documentElement;
  const marcar = () => { botao.dataset.agora = noite() ? 'noite' : 'dia'; };
  botao.hidden = false;
  marcar();
  escuro.addEventListener('change', marcar);
  botao.addEventListener('click', () => {
    raiz.dataset.tema = noite() ? 'dia' : 'noite';
    try { localStorage.setItem('tema', raiz.dataset.tema); } catch { /* vale só para esta visita */ }
    marcar(); redesenhar();
  });
}

/* ---- Língua: sugere a do browser, sem nunca mudar de página sozinho ---- */
{
  const menu = document.querySelector('.linguas');
  const links = [...menu.querySelectorAll('a')];
  const aqui = document.documentElement.lang.slice(0, 2);
  const melhor = (navigator.languages || [navigator.language]).map((l) => l.slice(0, 2)).find((l) => links.some((a) => a.lang === l));
  let vista;
  try { vista = localStorage.getItem('lingua'); } catch { /* sem memória */ }
  if (!vista && melhor && melhor !== aqui) {
    const de = links.find((a) => a.lang === melhor), p = document.querySelector('.sugestao'), a = document.createElement('a');
    a.href = de.href; a.lang = a.hreflang = melhor; a.textContent = de.dataset.esta;
    p.append(a); p.hidden = false;
  }
  addEventListener('click', (e) => {
    const a = e.target.closest?.('.linguas a, .sugestao a');
    if (a) {
      try { localStorage.setItem('lingua', a.lang); } catch { /* sem memória */ }
      a.hash = location.hash;
    } else if (!menu.contains(e.target)) menu.open = false;
  });
  menu.addEventListener('keydown', (e) => { if (e.key === 'Escape') { menu.open = false; menu.querySelector('summary').focus(); } });
}

/* ---- Que ataque vem aí? As mesmas contas do /tempos ---- */
{
  const form = document.getElementById('calculo'), tabela = document.getElementById('tempos'), fim = document.getElementById('veredicto');
  const lingua = document.documentElement.lang;
  const relogio = new Intl.DateTimeFormat(lingua, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const comDia = new Intl.DateTimeFormat(lingua, { weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const lista = new Intl.ListFormat(lingua, { type: 'disjunction' });
  const duracao = (s) => [s / 3600, s / 60 % 60, s % 60].map((n, i) => String(Math.floor(n)).padStart(i ? 2 : 1, '0')).join(':');
  const ponto = (t) => { const m = t.match(/^\D*(\d{1,3})\s*[|/, ]\s*(\d{1,3})\D*$/); return m && [Number(m[1]), Number(m[2])]; };
  const tempo = (t) => { const m = t.trim().match(/^(\d{1,3}):([0-5]\d)(?::([0-5]\d))?$/); return m && m[1] * 3600 + m[2] * 60 + Number(m[3] || 0); };
  const contar = () => {
    const de = ponto(form.de.value), para = ponto(form.para.value), falta = tempo(form.chega.value), v = Number(form.velocidade.value);
    const certo = de && para && falta && v > 0;
    tabela.hidden = !certo;
    if (!certo) { fim.textContent = T.mal; return; }
    const campos = Math.hypot(de[0] - para[0], de[1] - para[1]), agora = Date.now(), possiveis = [];
    for (const linha of tabela.tBodies[0].rows) {
      const viagem = Math.round(campos * linha.dataset.minutos * 60 / v), saiu = viagem >= falta;
      const hora = new Date(agora + (falta - viagem) * 1000);
      linha.classList.toggle('fora', !saiu);
      linha.cells[1].textContent = duracao(viagem);
      linha.cells[2].textContent = saiu ? (hora.toDateString() === new Date(agora).toDateString() ? relogio : comDia).format(hora) : T.ainda;
      if (saiu) possiveis.push(...linha.cells[0].textContent.split(', '));
    }
    fim.textContent = possiveis.length ? T.pode.replace('{0}', lista.format(possiveis)) : T.nenhuma;
  };
  form.hidden = false;
  form.addEventListener('input', contar);
  form.addEventListener('submit', (e) => e.preventDefault());
  contar();
  setInterval(() => { if (!document.hidden) contar(); }, 60_000);
}

/* ---- Um comando de cada vez. Sem JavaScript, aparecem todos seguidos. ---- */
{
  const grupo = document.querySelector('.escolhas');
  const separadores = [...grupo.children];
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
      const n = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: separadores.length - 1 }[e.key];
      if (n === undefined) return;
      e.preventDefault();
      const novo = separadores[(n + separadores.length) % separadores.length];
      escolher(novo); novo.focus();
    });
  });
  grupo.hidden = false;
  document.querySelector('.respostas').classList.add('so-uma');
  escolher(separadores[0]);
}

/* ---- Procurar na lista de comandos ---- */
{
  const campo = document.getElementById('procura');
  const simples = (s) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
  campo.parentElement.hidden = false;
  campo.addEventListener('input', () => {
    const p = simples(campo.value.trim());
    let algum = false;
    for (const g of document.querySelectorAll('.grupos > div')) {
      let ha = false;
      for (const l of g.querySelectorAll('dl > div')) { l.hidden = !simples(l.textContent).includes(p); ha ||= !l.hidden; }
      g.hidden = !ha; algum ||= ha;
    }
    document.querySelector('.nada').hidden = algum;
  });
}
