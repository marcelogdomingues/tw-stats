// ==UserScript==
// @name         TwStats: ataques e tropas para o Discord
// @name:en      TwStats: incomings and troops to Discord
// @namespace    https://marcelogdomingues.github.io/tw-stats/
// @version      1.0.0
// @description  Envia ao bot TwStats os ataques a chegar e as tropas das páginas que abrires. As regras do jogo proíbem userscripts: usas por tua conta e risco.
// @description:en  Sends incoming attacks and troops from the pages you open to the TwStats bot. The game's rules forbid userscripts: use at your own risk.
// @homepageURL  https://marcelogdomingues.github.io/tw-stats/#script
// @updateURL    https://marcelogdomingues.github.io/tw-stats/tw-stats.user.js
// @downloadURL  https://marcelogdomingues.github.io/tw-stats/tw-stats.user.js
// @match        https://*.tribalwars.com.pt/game.php*
// @match        https://*.tribalwars.com.br/game.php*
// @match        https://*.tribalwars.net/game.php*
// @match        https://*.tribalwars.co.uk/game.php*
// @match        https://*.tribalwars.us/game.php*
// @match        https://*.die-staemme.de/game.php*
// @match        https://*.staemme.ch/game.php*
// @match        https://*.tribalwars.nl/game.php*
// @match        https://*.guerrastribales.es/game.php*
// @match        https://*.tribals.it/game.php*
// @match        https://*.guerretribale.fr/game.php*
// @match        https://*.plemiona.pl/game.php*
// @match        https://*.divokekmeny.cz/game.php*
// @match        https://*.divoke-kmene.sk/game.php*
// @match        https://*.triburile.ro/game.php*
// @match        https://*.klanhaboru.hu/game.php*
// @match        https://*.fyletikesmaxes.gr/game.php*
// @match        https://*.klanlar.org/game.php*
// @match        https://*.tribalwars.ae/game.php*
// @match        https://*.tribalwars.works/game.php*
// @connect      tw-stats-production.up.railway.app
// @grant        GM_xmlhttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_deleteValue
// @grant        GM_registerMenuCommand
// @grant        unsafeWindow
// @run-at       document-idle
// @noframes
// ==/UserScript==

/*
 * O que faz: na página dos ataques a chegar, lê a tabela que já está no ecrã e envia-a ao bot; na página das tropas, só
 * a envia quando carregas no botão. Envia o texto da tabela, o nome do mundo e o teu código. Mais nada.
 * O que não faz: pedidos ao jogo, cliques, atualizar páginas, ler cookies ou a palavra-passe.
 */
(function () {
  'use strict';

  const BOT = 'https://tw-stats-production.up.railway.app/v1/';
  const TEXTOS = {
    pt: {"ligar": "Ligar ao Discord", "aviso": "As regras do jogo proíbem userscripts e o envio automático de dados da conta. Podes ser banido, e a responsabilidade é tua.\n\nEste script lê os ataques a chegar e as tropas das páginas que abrires e envia-os ao bot TwStats. Queres continuar?", "codigo": "Cola o código que o bot te deu no Discord ({c}):", "invalido": "Esse código não serve. Pede outro no Discord com {c}.", "espera": "Demasiados pedidos. Espera um minuto.", "falhou": "Não consegui falar com o bot. Tenta daqui a pouco.", "enviar": "A enviar…", "nada": "Nada de novo para enviar.", "outra": "Enviar outra vez", "tropas": "Somar as minhas tropas às da tribo", "completo": "Abre Tropas > Completo, com as cinco linhas de cada aldeia.", "faltam": "Esta página só mostra {a} das tuas {b} aldeias. Só essas vão contar. Enviar assim?", "esquecer": "Esquecer o código", "comando": "/script ligar"},
    en: {"ligar": "Connect to Discord", "aviso": "The game's rules forbid userscripts and sending account data automatically. You can be banned, and the responsibility is yours.\n\nThis script reads incoming attacks and troops from the pages you open and sends them to the TwStats bot. Continue?", "codigo": "Paste the code the bot gave you on Discord ({c}):", "invalido": "That code doesn’t work. Get another on Discord with {c}.", "espera": "Too many requests. Wait a minute.", "falhou": "Couldn’t reach the bot. Try again shortly.", "enviar": "Sending…", "nada": "Nothing new to send.", "outra": "Send again", "tropas": "Add my troops to the tribe’s", "completo": "Open Troops > Complete, with five rows per village.", "faltam": "This page only shows {a} of your {b} villages. Only those will count. Send anyway?", "esquecer": "Forget the code", "comando": "/script connect"},
    es: {"ligar": "Conectar con Discord", "aviso": "Las reglas del juego prohíben los userscripts y el envío automático de datos de la cuenta. Pueden banearte, y la responsabilidad es tuya.\n\nEste script lee los ataques en camino y las tropas de las páginas que abras y los envía al bot TwStats. ¿Continuar?", "codigo": "Pega el código que te dio el bot en Discord ({c}):", "invalido": "Ese código no sirve. Pide otro en Discord con {c}.", "espera": "Demasiadas peticiones. Espera un minuto.", "falhou": "No pude hablar con el bot. Prueba en un rato.", "enviar": "Enviando…", "nada": "Nada nuevo que enviar.", "outra": "Enviar otra vez", "tropas": "Sumar mis tropas a las de la tribu", "completo": "Abre Tropas > Completo, con las cinco filas de cada pueblo.", "faltam": "Esta página solo muestra {a} de tus {b} pueblos. Solo contarán esos. ¿Enviar así?", "esquecer": "Olvidar el código", "comando": "/script conectar"},
    fr: {"ligar": "Connecter à Discord", "aviso": "Les règles du jeu interdisent les userscripts et l’envoi automatique de données du compte. Tu peux être banni, et tu en es responsable.\n\nCe script lit les attaques en approche et les troupes sur les pages que tu ouvres et les envoie au bot TwStats. Continuer ?", "codigo": "Colle le code que le bot t’a donné sur Discord ({c}) :", "invalido": "Ce code ne fonctionne pas. Demandes-en un autre sur Discord avec {c}.", "espera": "Trop de demandes. Attends une minute.", "falhou": "Impossible de joindre le bot. Réessaie bientôt.", "enviar": "Envoi…", "nada": "Rien de nouveau à envoyer.", "outra": "Renvoyer", "tropas": "Ajouter mes troupes à celles de la tribu", "completo": "Ouvre Troupes > Complet, avec les cinq lignes de chaque village.", "faltam": "Cette page ne montre que {a} de tes {b} villages. Seuls ceux-là compteront. Envoyer quand même ?", "esquecer": "Oublier le code", "comando": "/script connecter"},
    de: {"ligar": "Mit Discord verbinden", "aviso": "Die Spielregeln verbieten Userscripts und das automatische Senden von Kontodaten. Du kannst gesperrt werden und trägst selbst die Verantwortung.\n\nDieses Skript liest eintreffende Angriffe und Truppen von den Seiten, die du öffnest, und sendet sie an den Bot TwStats. Fortfahren?", "codigo": "Füge den Code ein, den dir der Bot auf Discord gegeben hat ({c}):", "invalido": "Der Code ist ungültig. Hol dir auf Discord mit {c} einen neuen.", "espera": "Zu viele Anfragen. Warte eine Minute.", "falhou": "Der Bot ist nicht erreichbar. Versuch es gleich noch einmal.", "enviar": "Wird gesendet…", "nada": "Nichts Neues zu senden.", "outra": "Erneut senden", "tropas": "Meine Truppen zu denen des Stammes zählen", "completo": "Öffne Truppen > Komplett, mit fünf Zeilen pro Dorf.", "faltam": "Diese Seite zeigt nur {a} deiner {b} Dörfer. Nur diese zählen. Trotzdem senden?", "esquecer": "Code vergessen", "comando": "/script verbinden"},
    it: {"ligar": "Collega a Discord", "aviso": "Le regole del gioco vietano gli userscript e l’invio automatico di dati dell’account. Puoi essere bannato, e la responsabilità è tua.\n\nQuesto script legge gli attacchi in arrivo e le truppe dalle pagine che apri e li invia al bot TwStats. Continuare?", "codigo": "Incolla il codice che il bot ti ha dato su Discord ({c}):", "invalido": "Quel codice non funziona. Chiedine un altro su Discord con {c}.", "espera": "Troppe richieste. Aspetta un minuto.", "falhou": "Non riesco a contattare il bot. Riprova tra poco.", "enviar": "Invio…", "nada": "Niente di nuovo da inviare.", "outra": "Invia di nuovo", "tropas": "Somma le mie truppe a quelle della tribù", "completo": "Apri Truppe > Completo, con le cinque righe di ogni villaggio.", "faltam": "Questa pagina mostra solo {a} dei tuoi {b} villaggi. Conteranno solo quelli. Inviare comunque?", "esquecer": "Dimentica il codice", "comando": "/script collega"},
    pl: {"ligar": "Połącz z Discordem", "aviso": "Regulamin gry zabrania userscriptów i automatycznego wysyłania danych konta. Możesz dostać bana, a odpowiedzialność ponosisz ty.\n\nTen skrypt czyta nadchodzące ataki i wojska ze stron, które otwierasz, i wysyła je do bota TwStats. Kontynuować?", "codigo": "Wklej kod, który bot dał ci na Discordzie ({c}):", "invalido": "Ten kod nie działa. Poproś o nowy na Discordzie: {c}.", "espera": "Za dużo żądań. Poczekaj minutę.", "falhou": "Nie mogę połączyć się z botem. Spróbuj za chwilę.", "enviar": "Wysyłanie…", "nada": "Nic nowego do wysłania.", "outra": "Wyślij ponownie", "tropas": "Dodaj moje wojska do plemiennych", "completo": "Otwórz Wojska > Pełny przegląd, z pięcioma wierszami na wioskę.", "faltam": "Ta strona pokazuje tylko {a} z {b} twoich wiosek. Tylko one będą liczone. Wysłać mimo to?", "esquecer": "Zapomnij kod", "comando": "/script polacz"},
    nl: {"ligar": "Verbinden met Discord", "aviso": "De spelregels verbieden userscripts en het automatisch versturen van accountgegevens. Je kunt een ban krijgen, en dat is je eigen verantwoordelijkheid.\n\nDit script leest inkomende aanvallen en troepen van de pagina’s die je opent en stuurt ze naar de bot TwStats. Doorgaan?", "codigo": "Plak de code die de bot je op Discord gaf ({c}):", "invalido": "Die code werkt niet. Vraag op Discord een nieuwe met {c}.", "espera": "Te veel verzoeken. Wacht een minuut.", "falhou": "De bot is niet bereikbaar. Probeer het zo weer.", "enviar": "Versturen…", "nada": "Niets nieuws om te versturen.", "outra": "Opnieuw versturen", "tropas": "Mijn troepen bij die van de stam tellen", "completo": "Open Troepen > Compleet, met vijf rijen per dorp.", "faltam": "Deze pagina toont maar {a} van je {b} dorpen. Alleen die tellen mee. Toch versturen?", "esquecer": "Code vergeten", "comando": "/script verbinden"},
  };
  const PAISES = { 'com.pt': 'pt', 'com.br': 'pt', 'es': 'es', 'fr': 'fr', 'de': 'de', 'ch': 'de', 'it': 'it', 'pl': 'pl', 'nl': 'nl' };
  const partes = location.hostname.split('.');
  const mundo = partes[0];
  const lingua = PAISES[partes.slice(2).join('.')] || 'en';
  const t = (chave, valores) => TEXTOS[lingua][chave].replace(/\{(\w)\}/g, (_, k) => ({ c: TEXTOS[lingua].comando, ...valores })[k]);
  const CODIGO = 'codigo:' + mundo; // cada mundo pode ir para um servidor diferente
  const ENVIADOS = 'enviados:' + mundo;

  const limpo = s => s.replace(/\s+/g, ' ').trim();
  const ALDEIA = /\((\d{1,3}\|\d{1,3})\)(?!.*\(\d{1,3}\|\d{1,3}\))/; // a última, porque o nome da aldeia pode ter outra
  const HORA = /\d{1,4}:\d\d:\d\d/;

  /** Uma linha por ataque: nome, aldeia atacada, origem, hora de chegada e quanto falta. */
  function lerAtaques(tabela) {
    const linhas = [];
    for (const tr of tabela.querySelectorAll('tr')) {
      const celulas = [...tr.children].filter(c => c.tagName === 'TD');
      if (celulas.length < 5 || celulas[0].querySelector('img[src*="/support"]')) continue;
      const nome = limpo((celulas[0].querySelector('.quickedit-label') || celulas[0]).textContent).replace(/[()|:]/g, ' ');
      const resto = celulas.slice(1).map(c => limpo(c.textContent));
      const aldeias = resto.map(c => ALDEIA.exec(c)).filter(Boolean);
      const horas = resto.filter(c => HORA.test(c) && !ALDEIA.test(c));
      if (aldeias.length < 2 || horas.length < 2) continue;
      linhas.push([nome, `(${aldeias[0][1]})`, `(${aldeias[1][1]})`, horas[horas.length - 2], horas[horas.length - 1]].join('\t'));
    }
    return linhas;
  }

  /** Cinco linhas por aldeia (próprias, na aldeia, no exterior, em trânsito, total); null se a página não as tiver todas. */
  function lerTropas(tabela) {
    const aldeias = [];
    for (const tr of tabela.querySelectorAll('tr')) {
      const numeros = [...tr.querySelectorAll('td.unit-item')].map(c => c.textContent.replace(/\D/g, '') || '0');
      if (!numeros.length) continue;
      const nome = ALDEIA.exec(limpo([...tr.children].filter(c => !c.matches('.unit-item')).map(c => c.textContent).join(' ')));
      if (nome) aldeias.push([`(${nome[1]})`]);
      if (!aldeias.length) return null;
      aldeias[aldeias.length - 1].push('\t' + numeros.join('\t'));
    }
    return aldeias.length && aldeias.every(a => a.length === 6)
      ? { aldeias: aldeias.length, texto: aldeias.map(a => a[0] + a.slice(1).join('\n')).join('\n') } : null;
  }

  function enviar(que, texto) {
    return new Promise(pronto => GM_xmlhttpRequest({
      method: 'POST', url: BOT + que + '/' + encodeURIComponent(mundo), data: texto, anonymous: true, timeout: 60000,
      headers: { 'Authorization': 'Bearer ' + GM_getValue(CODIGO, ''), 'Content-Type': 'text/plain; charset=utf-8' },
      onload: r => pronto({
        certo: r.status === 200,
        texto: { 401: t('invalido'), 429: t('espera') }[r.status] || ([200, 422, 503].includes(r.status) && r.responseText) || t('falhou')
      }),
      onerror: () => pronto({ certo: false, texto: t('falhou') }),
      ontimeout: () => pronto({ certo: false, texto: t('falhou') })
    }));
  }

  /* ---- A caixa no canto do ecrã ---- */

  const caixa = document.createElement('div');
  const raiz = caixa.attachShadow({ mode: 'closed' });
  raiz.innerHTML = '<style>:host{position:fixed;right:16px;bottom:48px;z-index:99999}'
    + 'section{width:250px;box-sizing:border-box;padding:12px 14px;border-radius:12px;background:#0b1a24;color:#e8eef2;'
    + 'font:13px/1.45 system-ui,sans-serif;box-shadow:0 6px 24px #0008}b{display:block;color:#f0c36a}p{margin:4px 0 0;white-space:pre-line}'
    + 'button{margin-top:9px;padding:7px 12px;border:0;border-radius:8px;background:#f0c36a;color:#0b1a24;font:600 13px system-ui,sans-serif;cursor:pointer}'
    + 'button:disabled{opacity:.5;cursor:default}button:focus-visible{outline:2px solid #fff;outline-offset:2px}</style>'
    + '<section><b>TwStats</b><p role="status" hidden></p><button type="button"></button></section>';
  const estado = raiz.querySelector('p');
  const botao = raiz.querySelector('button');

  function mostrar(texto, nome, acao) {
    estado.textContent = texto;
    estado.hidden = !texto;
    botao.textContent = nome;
    botao.disabled = false;
    botao.onclick = acao;
    if (!caixa.isConnected) document.body.append(caixa);
  }

  function ligar(depois) {
    if (!confirm(t('aviso'))) return;
    const codigo = (prompt(t('codigo')) || '').trim();
    if (!codigo) return;
    if (!/^[\w-]{43}$/.test(codigo)) {
      mostrar(t('invalido'), t('ligar'), () => ligar(depois));
      return;
    }
    GM_setValue(CODIGO, codigo);
    GM_deleteValue(ENVIADOS);
    depois();
  }

  async function entregar(que, texto, nome, acao, seguinte) {
    mostrar(t('enviar'), nome, null);
    botao.disabled = true;
    const r = await enviar(que, texto);
    if (r.certo && seguinte) seguinte();
    if (!r.certo && r.texto === t('invalido')) mostrar(r.texto, t('ligar'), () => ligar(acao));
    else mostrar(r.texto, nome, acao);
  }

  function ataques(outraVez) {
    const linhas = lerAtaques(document.querySelector('#incomings_table'));
    if (!linhas.length) return;
    // tudo menos quanto falta, que muda a cada segundo
    const chaves = linhas.map(l => l.split('\t').slice(1, 4).join(' ').replace(/ \D+(?=\d{1,2}:)/, ' '));
    const vistos = new Set(GM_getValue(ENVIADOS, []));
    if (!outraVez && chaves.every(c => vistos.has(c))) {
      mostrar(t('nada'), t('outra'), () => ataques(true));
      return;
    }
    entregar('ataques', linhas.join('\n'), t('outra'), () => ataques(true), () => GM_setValue(ENVIADOS, chaves));
  }

  function tropas() {
    const lidas = lerTropas(document.querySelector('#units_table'));
    if (!lidas) {
      mostrar(t('completo'), t('tropas'), tropas);
      return;
    }
    const jogador = (unsafeWindow.game_data || {}).player || {};
    const todas = Number(jogador.villages) || lidas.aldeias;
    if (lidas.aldeias < todas && !confirm(t('faltam', { a: lidas.aldeias, b: todas }))) return;
    entregar('tropas', lidas.texto, t('tropas'), tropas);
  }

  const ligado = () => GM_getValue(CODIGO, '') !== '';
  if (document.querySelector('#incomings_table')) {
    if (ligado()) ataques(false);
    else mostrar('', t('ligar'), () => ligar(() => ataques(true)));
  } else if (document.querySelector('#units_table')) {
    if (ligado()) mostrar('', t('tropas'), tropas);
    else mostrar('', t('ligar'), () => ligar(() => mostrar('', t('tropas'), tropas)));
  }
  GM_registerMenuCommand(t('esquecer') + ' (' + mundo + ')', () => {
    GM_deleteValue(CODIGO);
    GM_deleteValue(ENVIADOS);
    location.reload();
  });
})();
