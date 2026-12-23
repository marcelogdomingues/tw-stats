"""Gera as páginas das oito línguas a partir de modelo.html, textos.txt e bot.json.

    python construir/construir.py
"""
import html, json, pathlib, re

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
            ('c_mundo', ['resumo', 'grafico', 'mapa', 'aldeia']),
            ('c_guerra', ['ataques', 'tempos', 'alvos', 'lembrete', 'relatorio']),
            ('c_admin', ['configurar', 'opcoes', 'vigiar', 'canal', 'diagnostico', 'versao'])]
# minutos por campo num mundo de velocidade 1
UNIDADES = [(9, ['Batedor']), (10, ['Cavalaria leve', 'Arqueiro a cavalo', 'Paladino']), (11, ['Cavalaria pesada']),
            (18, ['Lanceiro', 'Viking', 'Arqueiro']), (22, ['Espadachim']), (30, ['Aríete', 'Catapulta']), (35, ['Nobre'])]
GRAFICOS = ['evolucao', 'ataques', 'mapa', 'comparar', 'horas', 'saldo']
ALTURAS = {'evolucao': 840, 'ataques': 880, 'mapa': 1780, 'comparar': 840, 'horas': 680, 'saldo': 948}

bot = json.loads((AQUI / 'bot.json').read_text('utf8'))
modelo = (AQUI / 'modelo.html').read_text('utf8')
textos = {}
for linha in (AQUI / 'textos.txt').read_text('utf8').splitlines():
    chave, *resto = linha.split('¦')
    assert len(resto) == len(LINGUAS), chave
    textos[chave] = dict(zip(LINGUAS, resto))


def pagina(l):
    def do_bot(texto):
        return texto if l == 'pt' else bot['textos'][texto][l]

    def comando(nome):
        return '/' + (nome if l == 'pt' else bot['textos']['/' + nome][l].lstrip('/'))

    def t(chave):
        s = textos[chave][l].replace('{n}', str(sum(n for _, n in MERCADOS)))
        return re.sub(r'\{/(\w+)\}', lambda m: f'<code>{comando(m[1])}</code>', s)

    raiz = '' if l == 'pt' else '../'
    endereco = lambda x: SITE + ('' if x == 'pt' else x + '/')
    daqui = lambda x: raiz + ('' if x == 'pt' else x + '/') or './'
    partes = {
        'lingua_atual': LINGUAS[l], 'codigo': 'pt-PT' if l == 'pt' else l, 'raiz': raiz, 'l': l, 'endereco': endereco(l),
        'alternativas': '\n'.join(f'<link rel="alternate" hreflang="{x}" href="{endereco(x)}">' for x in LINGUAS)
        + f'\n<link rel="alternate" hreflang="x-default" href="{endereco("en")}">',
        'linguas': ''.join(f'<a href="{daqui(x)}" lang="{x}" hreflang="{x}"{" aria-current=page" if x == l else ""}'
                           f' data-esta="{html.escape(textos["esta"][x])}">{n}</a>' for x, n in LINGUAS.items()),
        'mercados': ''.join(f'<li><span>{d}</span> <b>{n}</b></li>' for d, n in MERCADOS),
        'comandos': ''.join(
            f'<div><h3>{t(g)}</h3><dl>' + ''.join(
                f'<div><dt>{comando(c)}</dt><dd>{html.escape(do_bot(bot["descricoes"][c]))}</dd></div>' for c in cs)
            + '</dl></div>' for g, cs in COMANDOS),
        'separadores': ''.join(
            f'<button role="tab" id="s{i}" aria-controls="g{i}" aria-selected="{str(i == 0).lower()}"'
            f'{"" if i == 0 else " tabindex=-1"}>{t("s_" + g)}</button>' for i, g in enumerate(GRAFICOS)),
        'figuras': ''.join(
            f'<figure id="g{i}"><img src="{raiz}img/{l}/{g}.webp" width="1600" height="{ALTURAS[g]}" loading="lazy" alt="'
            f'{html.escape(re.sub("<[^>]+>", "", t("f_" + g)))}"><figcaption>{t("f_" + g)}</figcaption></figure>'
            for i, g in enumerate(GRAFICOS)),
        'unidades': ''.join(f'<tr data-minutos="{m}"><th scope="row">{", ".join(do_bot(u) for u in us)}</th><td></td><td></td></tr>'
                            for m, us in UNIDADES),
        'json': json.dumps({k: textos[k][l] for k in ('tomou', 'barbara', 'outra', 'pode', 'nenhuma', 'mal', 'ainda',
                                                      'explorar', 'fechar_mapa')},
                           ensure_ascii=False).replace('<', '\\u003c'),
        'ha2': t('ha').replace('{0}', '2'), 'ha25': t('ha').replace('{0}', '25'), 'ha40': t('ha').replace('{0}', '40'),
    }
    for a, nome in (('LOBOS', 'ex_ganho'), ('FALCÃO', 'ex_perda')):
        quem, aldeia, de = (('Viriato', '499|443 Castelo do Vale', 'Dona Urraca · CORVO') if nome == 'ex_ganho'
                            else ('Conde Negro', '512|467 Moinho Velho', 'Brites · LOBOS'))
        partes[nome] = textos['tomou'][l].replace('{0}', f'<b>{quem} · {a}</b>').replace(
            '{1}', f'<b>{aldeia}</b>').replace('{2}', f'<b>{de}</b>')

    def trocar(m):
        k = m[1]
        return partes[k] if k in partes else t(k)

    s = re.sub(r'\{\{(\w+)\}\}', trocar, modelo)
    destino = AQUI.parent / ('index.html' if l == 'pt' else f'{l}/index.html')
    destino.parent.mkdir(exist_ok=True)
    destino.write_text(s, 'utf8', newline='\n')


for l in LINGUAS:
    pagina(l)
print(len(LINGUAS), 'páginas;', sum(n for _, n in MERCADOS), 'mundos')
