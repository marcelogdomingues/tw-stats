"""Gera as páginas das oito línguas a partir de modelo.html, textos.txt e bot.json.

    python construir/construir.py
"""
import html, json, pathlib, re, zlib

AQUI = pathlib.Path(__file__).parent
SITE = 'https://marcelogdomingues.github.io/tw-stats/'
LINGUAS = {'pt': 'Português', 'en': 'English', 'es': 'Español', 'fr': 'Français',
           'de': 'Deutsch', 'it': 'Italiano', 'pl': 'Polski', 'nl': 'Nederlands'}
MERCADOS = [('tribalwars.com.pt', 9), ('tribalwars.com.br', 11), ('tribalwars.net', 10), ('tribalwars.co.uk', 7),
            ('tribalwars.us', 7), ('die-staemme.de', 13), ('staemme.ch', 4), ('tribalwars.nl', 10),
            ('guerrastribales.es', 10), ('tribals.it', 7), ('guerretribale.fr', 8), ('plemiona.pl', 14),
            ('divokekmeny.cz', 8), ('divoke-kmene.sk', 6), ('triburile.ro', 9), ('klanhaboru.hu', 10),
            ('fyletikesmaxes.gr', 7), ('klanlar.org', 9), ('tribalwars.ae', 8), ('tribalwars.works', 4)]
COMANDOS = [('c_estat', ['tribos', 'tribo', 'jogador', 'comparar', 'top', 'correio']),
            ('c_mundo', ['resumo', 'grafico', 'mapa', 'continentes', 'aldeia']),
            ('c_analise', ['metrica', 'dispersao', 'guerra', 'atividade']),
            ('c_guerra', ['chegadas', 'tropas', 'script', 'ataques', 'tempos', 'alvos', 'lembrete', 'relatorio']),
            ('c_tribo', ['operacao', 'reserva', 'apoio', 'mensagem']),
            ('c_admin', ['configurar', 'vigiar', 'canal', 'diagnostico', 'versao', 'ajuda'])]
# o que acontece sem comando: nome ('=' é um texto do bot) e explicação
SECCOES = [('aovivo', 'm_vivo'), ('chegadas', 'm_chegadas'), ('tribo', 'm_tribo'), ('configurar', 'm_demo'), ('comandos', 'm_comandos'), ('metricas', 'm_metricas'),
           ('ataques', 'm_guerra'), ('guia', 'm_guia'), ('comparar', 'm_comparar')]
AUTOMATICO = [('a_conquistas', 'a1'), ('=🛡️ Sob ataque', 'a2'), ('=Resumo diário', 'a3'), ('=Mensagens marcadas', 'a6'), ('=Ver aldeias', 'a4'), ('=Ver relatório', 'a5')]
# TwStats, TWiz, TW Tools, Twactics, segundo a documentação pública em 2026-12-26: s sim, - não encontrado, w só no site, c com um clique
COMPARACAO = [('cg1', ['1 ssss', '2 ss-w', '3 s-s-', '4 ss-w', '5 sssw', '6 sss-', '7 ss--', '8 818-', '9 sss-', '19 s-ss', '23 s--s']),
              ('cg2', ['21 s---', '22 s---', '10 s---', '11 s---', '12 s---', '13 s---', '14 s-ww', '15 s---']),
              ('cg3', ['16 css-', '17 -s--', '18 --ss', '20 --ss'])]
# minutos por campo num mundo de velocidade 1
UNIDADES = [(9, ['Batedor']), (10, ['Cavalaria leve', 'Arqueiro a cavalo', 'Paladino']), (11, ['Cavalaria pesada']),
            (18, ['Lanceiro', 'Viking', 'Arqueiro']), (22, ['Espadachim']), (30, ['Aríete', 'Catapulta']), (35, ['Nobre'])]
# imagem, altura, comando e opções; "=" marca uma fórmula, que muda com a língua
GRAFICOS = [('ataques', 880, '/ataques', [('horas', '24')]),
            ('guerra', 840, '/guerra', [('tribo1', 'LOBOS'), ('tribo2', 'CORVO')]),
            ('metrica', 880, '/metrica ranking', [('formula', '=(oda + odd) / aldeias'), ('minimo', '5')]),
            ('atividade', 712, '/atividade', [('tribo', 'LOBOS')]),
            ('dispersao', 1120, '/dispersao', [('horizontal', '=pontos'), ('vertical', '=oda + odd')]),
            ('mapa', 1780, '/mapa tribos', [('tribo1', 'LOBOS'), ('tribo2', 'CORVO')]),
            ('continentes', 1328, '/continentes', []),
            ('evolucao', 840, '/grafico tribos', [('tribo1', 'LOBOS'), ('tribo2', 'CORVO'), ('tribo3', 'FALCÃO')]),
            ('comparar', 840, '/comparar tribos', [('tribo1', 'LOBOS'), ('tribo2', 'CORVO')]),
            ('saldo', 948, '/resumo', [])]
# os nomes que o bot aceita nas fórmulas (Metrica.java), pela ordem de LINGUAS
VALORES = {'pontos': 'pontos points puntos points punkte punti punkty punten',
           'aldeias': 'aldeias villages pueblos villages dorfer villaggi wioski dorpen',
           'membros': 'membros members miembros membres mitglieder membri czlonkowie leden',
           'ganhas': 'ganhas won ganadas gagnes erobert vinti zdobyte gewonnen',
           'perdidas': 'perdidas lost perdidas perdus verloren persi stracone verloren',
           'oda': 'oda ' * 8, 'odd': 'odd ' * 8, 'ods': 'ods ' * 8, 'od': 'od ' * 8}
ORDEM = ['pt', 'en', 'es', 'fr', 'de', 'it', 'pl', 'nl']
EXEMPLOS = ['(oda + odd) / aldeias', 'pontos / aldeias', 'oda_7d / aldeias', 'ganhas_7d - perdidas_7d', 'odd_24h', 'od / pontos * 100']

# o prefixo dos mundos de cada país
PREFIXOS = '''"tribalwars.com.pt": "pt" "tribalwars.com.br": "br" "tribalwars.net": "en" "tribalwars.co.uk": "uk" "tribalwars.us": "us"
"die-staemme.de": "de" "staemme.ch": "ch" "tribalwars.nl": "nl" "guerrastribales.es": "es" "tribals.it": "it" "guerretribale.fr": "fr"
"plemiona.pl": "pl" "divokekmeny.cz": "cs" "divoke-kmene.sk": "sk" "triburile.ro": "ro" "klanhaboru.hu": "hu" "fyletikesmaxes.gr": "gr"
"klanlar.org": "tr" "tribalwars.ae": "ae" "tribalwars.works": "master"'''

bot = json.loads((AQUI / 'bot.json').read_text('utf8'))
modelo = (AQUI / 'modelo.html').read_text('utf8')
# A versão no endereço evita que uma página nova apanhe o estilo ou o código antigos guardados no navegador.
modelo = re.sub(r'(?<=\{\{raiz\}\})(\w+\.(?:js|css))(?=")', lambda m: f'{m[1]}?v={zlib.crc32((AQUI.parent / m[1]).read_bytes().replace(bytes([13]), b"")):08x}', modelo)
textos = {}
for linha in (AQUI / 'textos.txt').read_text('utf8').splitlines():
    chave, *resto = linha.split('¦')
    assert len(resto) == len(LINGUAS), chave
    textos[chave] = dict(zip(LINGUAS, resto))


def comparacao(t):
    # com display: grid nos telemóveis, os papéis têm de estar escritos para continuar a ser uma tabela
    valor = {'s': lambda: f'<span class="sim" role="img" aria-label="{t("cmp_sim")}"></span>',
             '-': lambda: f'<span class="nao" role="img" aria-label="{t("cmp_nao")}"></span>',
             'w': lambda: t('cmp_site'), 'c': lambda: t('cmp_clique')}
    s = (f'<table role="table"><thead role="rowgroup"><tr role="row"><th role="columnheader" scope="col">{t("cmp_func")}</th>'
         + ''.join(f'<th role="columnheader" scope="col">{n}</th>' for n in ('TwStats', 'TWiz', 'TW Tools', 'Twactics')) + '</tr></thead>')
    for g, linhas in COMPARACAO:
        s += f'<tbody role="rowgroup"><tr class="grupo" role="row"><th role="rowheader" scope="rowgroup" colspan="5">{t(g)}</th></tr>'
        for linha in linhas:
            n, linha = linha.split()
            s += f'<tr role="row"><th role="rowheader" scope="row">{t(f"k{n}")}</th>' + ''.join(
                f'<td role="cell">{valor[v]() if v in valor else v}</td>' for v in linha) + '</tr>'
        s += '</tbody>'
    return s + '</table>'


def pagina(l):
    def do_bot(texto):
        return texto if l == 'pt' else bot['textos'][texto][l]

    def comando(nome):
        return '/' + (nome if l == 'pt' else bot['textos']['/' + nome][l].lstrip('/'))

    def formula(f):
        return re.sub(r'[a-z]+(?=_|\b)', lambda m: VALORES[m[0]].split()[ORDEM.index(l)] if m[0] in VALORES else m[0], f)

    def opcao(nome):
        return comando(nome.rstrip('0123456789'))[1:] + nome[len(nome.rstrip('0123456789')):]

    def inteiro(c):  # "/metrica criar", com as duas partes traduzidas
        return ' '.join(comando(x.lstrip('/')) if n == 0 else comando(x)[1:] for n, x in enumerate(c.split()))

    def escrito(c, opcoes):
        return f'<b>{inteiro(c)}</b>' + ''.join(
            f' <span><i>{opcao(o)}:</i> {html.escape(formula(v[1:]) if v[0] == "=" else v)}</span>' for o, v in opcoes)

    def t(chave):
        s = textos[chave][l].replace('{n}', str(sum(n for _, n in MERCADOS)))
        s = re.sub(r'\{=([^}]+)\}', lambda m: f'<b>{do_bot(m[1])}</b>', s)
        s = re.sub(r'\{-(\w+)\}', lambda m: f'<b>{opcao(m[1])}</b>', s)
        return re.sub(r'\{/([\w ]+)\}', lambda m: f'<code>{inteiro("/" + m[1])}</code>', s)

    raiz = '' if l == 'pt' else '../'
    endereco = lambda x: SITE + ('' if x == 'pt' else x + '/')
    daqui = lambda x: raiz + ('' if x == 'pt' else x + '/') or './'
    partes = {
        'menu_links': ''.join(f'<a href="#{s}">{t(k)}</a>' for s, k in SECCOES),
        'lingua_atual': LINGUAS[l], 'codigo': 'pt-PT' if l == 'pt' else l, 'raiz': raiz, 'l': l, 'endereco': endereco(l),
        'alternativas': '\n'.join(f'<link rel="alternate" hreflang="{x}" href="{endereco(x)}">' for x in LINGUAS)
        + f'\n<link rel="alternate" hreflang="x-default" href="{endereco("en")}">',
        'linguas': ''.join(f'<a href="{daqui(x)}" lang="{x}" hreflang="{x}"{" aria-current=page" if x == l else ""}'
                           f' data-esta="{html.escape(textos["esta"][x])}">{n}</a>' for x, n in LINGUAS.items()),
        'mercados': ''.join(f'<li><span>{d}</span> <b>{n}</b></li>' for d, n in MERCADOS),
        'comandos': ''.join(
            f'<div><h3>{t(g)}</h3><dl>' + ''.join(
                f'<div><dt>{comando(c)}</dt><dd>{html.escape(do_bot(bot["descricoes"][c]))}</dd></div>' for c in cs)
            + '</dl></div>' for g, cs in COMANDOS)
        + f'<div><h3>{t("c_auto")}</h3><dl>' + ''.join(
            f'<div><dt>{do_bot(n[1:]) if n[0] == "=" else t(n)}</dt><dd>{t(x)}</dd></div>' for n, x in AUTOMATICO) + '</dl></div>',
        'comparacao': comparacao(t), 'b_ataques': do_bot('Ataques a chegar'), 'b_tropas': do_bot('As tuas tropas'),
        'b_texto': do_bot('Texto copiado do jogo'),
        'juntos': ''.join(f'<label><input type="radio" name="junto" value="{c}"{" checked" if c == "operacao" else ""}>{comando(c)}</label>'
                          for c in ('operacao', 'reserva', 'apoio', 'mensagem')),
        'separadores': ''.join(
            f'<button role="tab" id="s{i}" aria-controls="g{i}" aria-selected="{str(i == 0).lower()}"'
            f'{"" if i == 0 else " tabindex=-1"}>{inteiro(c)}</button>' for i, (_, _, c, _) in enumerate(GRAFICOS)),
        'figuras': ''.join(
            f'<figure id="g{i}"><figcaption>{t("f_" + g)}</figcaption><div class="discord"><p class="escrito">{escrito(c, o)}</p>'
            f'<div class="msg"><img class="cara" src="{raiz}img/avatar.png" width="40" height="40" alt="" loading="lazy"><div>'
            f'<p class="quem"><b>TwStats</b> <span class="app">APP</span></p>'
            f'<a href="{raiz}img/{l}/{g}.webp"><img class="grafico" src="{raiz}img/{l}/{g}.webp" width="1600" height="{a}" loading="lazy" alt="'
            f'{html.escape(re.sub("<[^>]+>", "", t("f_" + g)))}"></a></div></div></div></figure>'
            for i, (g, a, c, o) in enumerate(GRAFICOS)),
        'passos': ''.join(f'<li><h3>{t(f"e{n}")}</h3><p>{t(f"e{n}t")}</p></li>' for n in range(5)),
        'script_passos': ''.join(f'<li>{x}</li>' for x in t('s_passos').split('|')),
        'tarefas': ''.join(
            f'<details{" open" if n == 1 else ""}><summary>{t(f"t{n}")}</summary><ol>'
            + ''.join(f'<li>{x}</li>' for x in t(f't{n}p').split('|')) + '</ol></details>' for n in (1, 8, 9, 2, 3, 4, 5, 6, 7)),
        'valores': ''.join(f'<button type="button">{formula(v)}</button>' for v in VALORES if v != 'membros'),
        'exemplos': ''.join(f'<button type="button">{formula(v)}</button>' for v in EXEMPLOS),
        'formula_1': formula(EXEMPLOS[0]), 'cmd_ranking': f'{inteiro("/metrica ranking")} {opcao("formula")}:',
        'unidades': ''.join(f'<tr data-minutos="{m}"><th scope="row">{", ".join(do_bot(u) for u in us)}</th><td></td><td></td></tr>'
                            for m, us in UNIDADES),
        'json': json.dumps(
            {k: textos[k][l] for k in ('tomou', 'barbara', 'outra', 'pode', 'nenhuma', 'mal', 'ainda', 'canais', 'met_erro', 'copiado', 'pausar', 'continuar', 'vivo_vazio', 'ch_vazio', 'ch_cab', 'ch_ataque', 'ch_linhas', 'tr_op', 'tr_tu', 'tr_msg')}
            | {'valores': {k: v.split() for k, v in VALORES.items()},
               'ficheiro': opcao('ficheiro'),
               'nomes': {k: opcao(k) for k in ('lugar', 'pontos', 'conquistas', 'perdas')},
               'escritos': {k: escrito(c, o) for k, c, o in (
                   ('operacao', '/operacao', [('quando', '21:00'), ('texto', textos['tr_op'][l])]),
                   ('reserva', '/reserva fazer', [('coordenadas', '512|467')]),
                   ('apoio', '/apoio', [('coordenadas', '498|503'), ('quantidade', '20000')]),
                   ('mensagem', '/mensagem criar', [('quando', '9:00'), ('texto', re.sub(r'\[(\w+)\]', lambda m: '{' + opcao(m[1]) + '}', textos['tr_msg'][l])),
                                                   ('repetir', do_bot('Todos os dias'))]))},
               'mundos': [[d, re.search(r'"' + re.escape(d) + r'": "(\w+)"', PREFIXOS)[1], n] for d, n in MERCADOS],
               'bot': {k: do_bot(k) for k in bot['textos'] if k[0] != '/' and k not in bot['descricoes'].values()}},
            ensure_ascii=False).replace('<', '\\u003c'),
    }
    def trocar(m):
        k = m[1]
        return partes[k] if k in partes else t(k)

    s = re.sub(r'\{\{(\w+)\}\}', trocar, modelo)
    destino = AQUI.parent / ('index.html' if l == 'pt' else f'{l}/index.html')
    destino.parent.mkdir(exist_ok=True)
    destino.write_text(s, 'utf8', newline='\n')


for l in LINGUAS:
    pagina(l)
usadas = set(re.findall(r'\{\{(\w+)\}\}', modelo)) | set(re.findall(r"""['"](\w+)['"]""", pathlib.Path(__file__).read_text('utf8')))
sobram = [k for k in textos if k not in usadas and not re.fullmatch(r'(esta|f_\w+|k\d+|e\d|e\dt|t\d|t\dp)', k)]
if sobram:
    print('textos sem uso:', ', '.join(sobram))
print(len(LINGUAS), 'páginas;', sum(n for _, n in MERCADOS), 'mundos')
