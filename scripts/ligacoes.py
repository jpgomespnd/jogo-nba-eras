"""O catálogo de ligações do "What Connects Them?": times, eras, prêmios, origem, nomes e curiosidades.

Quase tudo sai dos dados de data/carreiras/. O que a NBA não traz (irmãos, concursos, Space Jam, o que é cor ou cidade
num nome) está nas listas deste arquivo. Nelas, "duvida" é quem talvez também caiba: ele não aparece num desafio com
aquela ligação, para ninguém perder uma chance por causa de um caso discutível.
"""

import re
from dataclasses import dataclass, field

from diario_carreira import total_de_pontos

MINIMO = 4


@dataclass
class Ligacao:
    chave: str
    familia: str  # nome, time, premio, origem ou curiosidade: cada desafio mistura famílias
    tipo: str  # dentro da família, para o sorteio não favorecer o tipo que tem mais ligações
    en: str
    pt: str
    quem: frozenset
    duvida: frozenset = field(default_factory=frozenset)


# Nome como a NBA escreve -> entra ou fica na dúvida. Só vale quem estiver entre os jogadores do jogo.
ESPECIAIS = [
    ("irmaos", "Have a brother who played in the NBA", "Têm um irmão que jogou na NBA",
     """Marc Gasol, Pau Gasol, Brook Lopez, Robin Lopez, Marcus Morris Sr., Markieff Morris, Stephen Curry, Seth Curry,
     Jrue Holiday, Justin Holiday, LaMelo Ball, Giannis Antetokounmpo, Evan Mobley, Jaden McDaniels, Goran Dragic,
     Blake Griffin, Jeff Teague, Tyus Jones, Aaron Gordon, Mason Plumlee, Franz Wagner, Jerami Grant, Brent Barry,
     Wesley Person, Klay Thompson, JR Smith, Michael Porter Jr.""",
     "Kyle Korver, Jerry Stackhouse, Jarrett Jack, Antonio Daniels, Nick Collison, Damon Stoudamire"),
    ("filhos", "Their father also played in the NBA", "O pai também jogou na NBA",
     """Kobe Bryant, Stephen Curry, Seth Curry, Klay Thompson, Kevin Love, Devin Booker, Tim Hardaway Jr., Al Horford,
     Austin Rivers, Gary Trent Jr., Jaren Jackson Jr., Domantas Sabonis, Andrew Wiggins, Jerami Grant, Mike Dunleavy,
     Brent Barry, Gerald Henderson, Wesley Matthews, Jalen Brunson, Mike Bibby, Jalen Rose""",
     """Wally Szczerbiak, Joakim Noah, RJ Barrett, Doug McDermott, Grant Hill, Kelly Oubre Jr., Otto Porter Jr.,
     Wendell Carter Jr., Michael Porter Jr., Bobby Portis Jr., Trey Murphy III, Danny Granger, Cory Joseph"""),
    ("enterradas", "Won the Slam Dunk Contest", "Ganharam o campeonato de enterradas",
     """Dee Brown, Cedric Ceballos, Isaiah Rider, Brent Barry, Kobe Bryant, Vince Carter, Desmond Mason,
     Jason Richardson, Josh Smith, Nate Robinson, Gerald Green, Dwight Howard, Blake Griffin, Terrence Ross, Zach LaVine,
     Donovan Mitchell, Anfernee Simons""", "John Wall, Paul George, Harrison Barnes, Ben McLemore"),
    ("concurso3", "Won the Three-Point Contest", "Ganharam o concurso de 3 pontos",
     """Ray Allen, Peja Stojakovic, Voshon Lenard, Quentin Richardson, Dirk Nowitzki, Paul Pierce, Kevin Love,
     Kyrie Irving, Marco Belinelli, Stephen Curry, Klay Thompson, Eric Gordon, Devin Booker, Joe Harris, Buddy Hield,
     Karl-Anthony Towns, Damian Lillard, Tyler Herro""", ""),
    ("spacejam", "Were in a Space Jam movie", "Apareceram num filme Space Jam",
     "LeBron James, Klay Thompson, Damian Lillard, Anthony Davis, Larry Johnson, Shawn Bradley",
     "Cedric Ceballos, Robert Horry, Draymond Green, Chris Paul, Kyle Kuzma, Alonzo Mourning"),
    ("sessenta", "Scored 60 points in a game", "Fizeram 60 pontos num jogo",
     """Shaquille O'Neal, Allen Iverson, Kobe Bryant, Tracy McGrady, Gilbert Arenas, LeBron James, Carmelo Anthony,
     James Harden, Stephen Curry, Kyrie Irving, Kemba Walker, Klay Thompson, Bradley Beal, Damian Lillard,
     Giannis Antetokounmpo, Joel Embiid, Nikola Jokić, Karl-Anthony Towns, Devin Booker, De'Aaron Fox, Jayson Tatum,
     Donovan Mitchell, Bam Adebayo, Jalen Brunson, Luka Dončić""", ""),
    ("mudaram", "Changed their names", "Mudaram de nome",
     "Metta World Peace, Enes Freedom, Nene, Mahmoud Abdul-Rauf",
     "Shareef Abdur-Rahim, Bam Adebayo, Clar. Weatherspoon"),
]

# Ligações pelo sobrenome (sem "Jr." e "III").
SOBRENOMES = [
    ("cor", "Last name is a color", "Sobrenome é uma cor em inglês", "White Green Brown", "Rose Gray Redd"),
    ("presidente", "Last name of a US president", "Sobrenome de presidente dos EUA",
     "Carter Pierce Jefferson Grant Washington Johnson Jackson Adams Monroe", "Wilson Harrison Tyler"),
    ("profissao", "Last name is a job", "Sobrenome é uma profissão em inglês",
     "Hunter Butler Fisher Brewer Baker Porter Miller Smith Carter",
     "Turner Parker Walker Mason Tucker Marshall Chandler Wagner Bridges Person Mills Parsons Ball"),
    ("comida", "Food in the last name", "Comida no sobrenome, em inglês", "Curry Mayo Lamb",
     "Bass Rose Barry Coles Baker Fox Crowder"),
    ("natureza", "Nature in the last name", "Natureza no sobrenome, em inglês", "Rose Hill Rivers Brooks",
     "Wells West Bass Fox Lamb Love Mills Ridnour Wood"),
    ("construcao", "You could build it: last name", "Sobrenome é uma construção em inglês", "Wall House Bridges Towns",
     "Barnes Mills Wells Hield Banchero Holiday"),
    ("primeiro", "Last name works as a first name", "Sobrenome que também serve de primeiro nome",
     "Paul George James Allen Jordan Howard Thomas Russell Gordon Martin Joseph Terry Anthony Noah",
     """Lee Grant Scott Marshall Nelson Barry Ross Ellis Wesley Carter Henderson Murphy Jackson Johnson Wallace Murray
     Davis Bradley Parker Mason Harris Brandon Dudley Marion Hunter Warren Owens Jack Griffin Bryant Love Duncan Christie
     Lewis Collins Morris Wade Booker Tatum Reid Mitchell Leonard Randolph Holiday Evans Beasley Randle Garland Posey
     Blake Carroll Campbell Bell Nash Payton Kidd Curry Rose Taylor Tyler Harrison Brooks Dooling Lin Brewer Wilson
     Franklin Gay Duarte Garnett Kennard Kanter Nene Rivers Young Trent Vaught Williams Robinson Owens Simmons"""),
]

# país -> (em inglês, em português, quem tem ligação com ele mas aparece em outro nos dados)
PAISES = {"Canada": ("Canada", "do Canadá", ""), "Australia": ("Australia", "da Austrália", "Kyrie Irving"),
          "Turkey": ("Turkey", "da Turquia", "Enes Freedom"), "France": ("France", "da França", "Joakim Noah"),
          "Spain": ("Spain", "da Espanha", ""), "Croatia": ("Croatia", "da Croácia", "Bogdan Bogdanović"),
          "Serbia": ("Serbia", "da Sérvia", "Bojan Bogdanović, Nikola Vučević")}

FACULDADES = {"Connecticut": "UConn", "Louisiana State": "LSU", "Southern California": "USC"}

# O nome da franquia em cada sigla. Times que mudaram de cidade e nome ficam separados.
TIMES = {
    "ATL": "Hawks", "BOS": "Celtics", "CLE": "Cavaliers", "CHI": "Bulls", "DAL": "Mavericks", "DEN": "Nuggets",
    "GOS": "Warriors", "GSW": "Warriors", "HOU": "Rockets", "LAC": "Clippers", "LAL": "Lakers", "MIA": "Heat",
    "MIL": "Bucks", "MIN": "Timberwolves", "BKN": "Nets", "NJN": "Nets", "NYK": "Knicks", "ORL": "Magic",
    "IND": "Pacers", "PHI": "76ers", "PHL": "76ers", "PHX": "Suns", "POR": "Trail Blazers", "SAC": "Kings",
    "SAS": "Spurs", "OKC": "Thunder", "SEA": "SuperSonics", "TOR": "Raptors", "UTA": "Jazz", "UTH": "Jazz",
    "MEM": "Grizzlies", "VAN": "Grizzlies", "WAS": "Wizards", "DET": "Pistons",
}

# (chave, id da franquia, primeira e última temporada, quem dá nome à era, time)
ERAS = [
    ("heat-lebron", 1610612748, 2010, 2013, "LeBron James", "Heat"),
    ("cavs-lebron", 1610612739, 2014, 2017, "LeBron James", "Cavaliers"),
    ("lakers-lebron", 1610612747, 2018, 2024, "LeBron James", "Lakers"),
    ("lakers-shaq", 1610612747, 1996, 2003, "Shaquille O'Neal", "Lakers"),
    ("suns-nash", 1610612756, 2004, 2011, "Steve Nash", "Suns"),
    ("warriors-durant", 1610612744, 2016, 2018, "Kevin Durant", "Warriors"),
    ("thunder-durant", 1610612760, 2008, 2015, "Kevin Durant", "Thunder"),
    ("celtics-garnett", 1610612738, 2007, 2012, "Kevin Garnett", "Celtics"),
    ("wolves-garnett", 1610612750, 1995, 2006, "Kevin Garnett", "Timberwolves"),
    ("clippers-paul", 1610612746, 2011, 2016, "Chris Paul", "Clippers"),
    ("rockets-harden", 1610612745, 2012, 2019, "James Harden", "Rockets"),
    ("sixers-iverson", 1610612755, 1996, 2005, "Allen Iverson", "76ers"),
    ("sixers-embiid", 1610612755, 2016, 2025, "Joel Embiid", "76ers"),
    ("pistons-billups", 1610612765, 2002, 2007, "Chauncey Billups", "Pistons"),
    ("magic-howard", 1610612753, 2004, 2011, "Dwight Howard", "Magic"),
    ("raptors-carter", 1610612761, 1998, 2003, "Vince Carter", "Raptors"),
    ("nets-kidd", 1610612751, 2001, 2006, "Jason Kidd", "Nets"),
    ("knicks-melo", 1610612752, 2011, 2016, "Carmelo Anthony", "Knicks"),
    ("nuggets-melo", 1610612743, 2003, 2009, "Carmelo Anthony", "Nuggets"),
    ("blazers-lillard", 1610612757, 2012, 2022, "Damian Lillard", "Trail Blazers"),
    ("bucks-giannis", 1610612749, 2013, 2025, "Giannis Antetokounmpo", "Bucks"),
    ("nuggets-jokic", 1610612743, 2015, 2025, "Nikola Jokić", "Nuggets"),
    ("spurs-duncan", 1610612759, 1997, 2015, "Tim Duncan", "Spurs"),
    ("heat-wade", 1610612748, 2003, 2009, "Dwyane Wade", "Heat"),
    ("bulls-rose", 1610612741, 2008, 2015, "Derrick Rose", "Bulls"),
    ("kings-webber", 1610612758, 1998, 2003, "Chris Webber", "Kings"),
]

PREMIOS = [
    ("mvp", "NBA Most Valuable Player", "Won the MVP", "Foram MVP da temporada"),
    ("mvp-finais", "NBA Finals Most Valuable Player", "Won Finals MVP", "Foram MVP das finais"),
    ("dpoy", "NBA Defensive Player of the Year", "Won Defensive Player of the Year", "Foram o melhor defensor do ano"),
    ("calouro", "NBA Rookie of the Year", "Won Rookie of the Year", "Foram o calouro do ano"),
    ("sexto", "NBA Sixth Man of the Year", "Won Sixth Man of the Year", "Foram o melhor reserva do ano"),
    ("evolucao", "NBA Most Improved Player", "Won Most Improved Player", "Foram o jogador que mais evoluiu"),
    ("ouro", "Olympic Gold Medal", "Won Olympic gold", "Ganharam o ouro olímpico"),
    ("mvp-allstar", "NBA All-Star Most Valuable Player", "Won All-Star Game MVP", "Foram MVP do All-Star Game"),
]

MARCAS = [
    ("PTS", 20000, "Scored 20,000 career points", "Passaram de 20 mil pontos na carreira"),
    ("REB", 10000, "Grabbed 10,000 career rebounds", "Passaram de 10 mil rebotes na carreira"),
    ("AST", 7000, "Dished 7,000 career assists", "Passaram de 7 mil assistências na carreira"),
    ("FG3M", 2000, "Made 2,000 career threes", "Passaram de 2 mil bolas de 3 na carreira"),
    ("BLK", 1500, "Blocked 1,500 career shots", "Passaram de 1.500 tocos na carreira"),
    ("STL", 1500, "Got 1,500 career steals", "Passaram de 1.500 roubos na carreira"),
]


def separar(texto):
    return [n for n in (re.sub(r"\s+", " ", p).strip() for p in texto.split(",")) if n]


def sobrenome(perfil):
    return re.sub(r"\s+(Jr\.|Sr\.|III|II)$", "", perfil["LAST_NAME"] or "")


def polegadas(altura):
    partes = re.fullmatch(r"(\d)-(\d+)", altura or "")
    return int(partes[1]) * 12 + int(partes[2]) if partes else None


def linhas_de_time(dados):
    return [t for t in dados["temporadas"] if t["TEAM_ABBREVIATION"] != "TOT"]


def total(dados, campo):
    """Soma da carreira sem contar duas vezes a temporada com troca (a linha "TOT" já é a soma dos times)."""
    return sum(t[campo] or 0 for t in linhas_de_time(dados))


def premio(dados, descricao):
    return [p for p in dados["premios"] if p["DESCRIPTION"] == descricao]


def montar(jogadores):
    """jogadores: {id: dados da carreira}. Devolve as ligações que têm pelo menos 4 jogadores."""
    perfis = {i: d["perfil"] for i, d in jogadores.items()}
    nomes = {i: p["DISPLAY_FIRST_LAST"] for i, p in perfis.items()}
    ligacoes = []

    def nova(chave, familia, tipo, en, pt, quem, duvida=()):
        quem = frozenset(quem)
        if len(quem) >= MINIMO:
            ligacoes.append(Ligacao(chave, familia, tipo, en, pt, quem, frozenset(duvida) - quem))

    def quem(condicao):
        return {i for i, d in jogadores.items() if condicao(d)}

    # Nomes
    for indice, campo in (("primeiro-nome", "FIRST_NAME"), ("sobrenome", "LAST_NAME")):
        grupos = {}
        for i, p in perfis.items():
            valor = sobrenome(p) if campo == "LAST_NAME" else p[campo]
            if valor:
                grupos.setdefault(valor, set()).add(i)
        for valor, ids in sorted(grupos.items()):
            if campo == "FIRST_NAME":
                nova(f"{indice}:{valor}", "nome", indice, f"First name: {valor}", f"Primeiro nome: {valor}", ids)
            else:
                nova(f"{indice}:{valor}", "nome", indice, f"Last name: {valor}", f"Sobrenome: {valor}", ids)
    for chave, en, pt, certos, talvez in SOBRENOMES:
        certos, talvez = set(certos.split()), set(talvez.split())
        nova(chave, "nome", chave, en, pt, {i for i, p in perfis.items() if sobrenome(p) in certos},
             {i for i, p in perfis.items() if sobrenome(p) in talvez})
    nova("cidade", "nome", "cidade", "A city or country in the name", "Cidade ou país no nome",
         {i for i, n in nomes.items() if n in {
             "Allan Houston", "Austin Reaves", "Austin Rivers", "DeAndre Jordan", "Jordan Clarkson", "Jordan Poole",
             "P.J. Washington"}},
         {i for i, n in nomes.items() if re.search(
             r"Jackson|Chandler|Kent |Troy|Trent|Allen|Marshall|Boston|Paris|Israel|Lindsey|Glenn|Devin|Cleveland", n)})
    nova("hifen", "nome", "hifen", "A hyphen in the name", "Têm hífen no nome", {i for i, n in nomes.items() if "-" in n})
    nova("apostrofo", "nome", "apostrofo", "An apostrophe in the name", "Têm apóstrofo no nome",
         {i for i, n in nomes.items() if "'" in n})
    nova("junior", "nome", "junior", "Jr., Sr. or III in the name", "Têm Jr., Sr. ou III no nome",
         {i for i, n in nomes.items() if re.search(r"(Jr\.|Sr\.| III| II)$", n)})
    nova("iniciais", "nome", "iniciais", "First name is just initials", "O primeiro nome é só iniciais",
         {i for i, p in perfis.items() if re.fullmatch(r"[A-Z]\.?[A-Z]\.?", p["FIRST_NAME"] or "")})
    nova("mesma-letra", "nome", "mesma-letra", "First and last name start with the same letter",
         "Nome e sobrenome começam com a mesma letra",
         {i for i, p in perfis.items() if p["FIRST_NAME"] and p["LAST_NAME"] and p["FIRST_NAME"][0] == p["LAST_NAME"][0]})
    nova("letra-x", "nome", "letra-x", "The letter X in the name", "Têm a letra X no nome",
         {i for i, n in nomes.items() if "x" in n.lower()})

    # Times, eras e títulos
    por_time = {}
    for i, d in jogadores.items():
        for t in linhas_de_time(d):
            if t["TEAM_ABBREVIATION"] in TIMES:
                por_time.setdefault(TIMES[t["TEAM_ABBREVIATION"]], set()).add(i)
    for time, ids in sorted(por_time.items()):
        nova(f"time:{time}", "time", "time", f"Played for the {time}", f"Jogaram no {time}", ids)
    for chave, franquia, de, ate, astro, time in ERAS:
        ids = quem(lambda d: any(t["TEAM_ID"] == franquia and de <= int(t["SEASON_ID"][:4]) <= ate
                                 for t in linhas_de_time(d)))
        ids = {i for i in ids if nomes[i] != astro}
        dono = {i for i, n in nomes.items() if n == astro}
        anos = f"{de}–{(ate + 1) % 100:02d}"
        nova(f"era:{chave}", "time", "era", f"{time} in the {astro} era ({anos})",
             f"Jogaram no {time} na era {astro} ({anos})", ids, dono)
    campeoes = {}
    for i, d in jogadores.items():
        for p in premio(d, "NBA Champion"):
            campeoes.setdefault(p["TEAM"], set()).add(i)
    for time, ids in sorted(campeoes.items()):
        curto = time.split()[-1] if not time.endswith("Trail Blazers") else "Trail Blazers"
        nova(f"campeao:{time}", "time", "campeao", f"Won a title with the {curto}", f"Campeões pelo {curto}", ids)

    # Prêmios e marcas
    for chave, descricao, en, pt in PREMIOS:
        nova(f"premio:{chave}", "premio", f"premio:{chave}", en, pt, quem(lambda d: premio(d, descricao)))
    for campo, minimo, en, pt in MARCAS:
        nova(f"marca:{campo}", "premio", f"marca:{campo}", en, pt, quem(lambda d: total(d, campo) >= minimo))
    nova("varios-titulos", "premio", "varios-titulos", "Won titles with two different teams",
         "Campeões por dois times diferentes", quem(lambda d: len({p["TEAM"] for p in premio(d, "NBA Champion")}) >= 2))
    nova("um-allstar", "premio", "um-allstar", "All-Star exactly once", "All-Star uma única vez",
         quem(lambda d: len(premio(d, "NBA All-Star")) == 1))
    nova("nunca-allstar", "premio", "nunca-allstar", "12,000+ points, never an All-Star",
         "Mais de 12 mil pontos, mas nunca All-Star",
         quem(lambda d: not premio(d, "NBA All-Star") and total_de_pontos(d["temporadas"]) > 12000))

    # Origem
    escolas = {}
    for i, p in perfis.items():
        if p.get("SCHOOL") and "HS" not in p["SCHOOL"]:
            escolas.setdefault(p["SCHOOL"], set()).add(i)
    for escola, ids in sorted(escolas.items()):
        if "/" in escola or re.search(r"Barcelona|Madrid|Real|Club|BC", escola):
            continue
        curto = FACULDADES.get(escola, escola)
        nova(f"faculdade:{escola}", "origem", "faculdade", f"College: {curto}", f"Faculdade: {curto}", ids)
    for pais, (en, pt, talvez) in PAISES.items():
        ids = {i for i, p in perfis.items() if p.get("COUNTRY") == pais}
        nova(f"pais:{pais}", "origem", "pais", f"From {en}", f"São {pt}", ids,
             {i for i, n in nomes.items() if n in separar(talvez)})
    for ano in range(1990, 2027):
        ids = {i for i, p in perfis.items() if p.get("DRAFT_YEAR") == str(ano)}
        nova(f"draft:{ano}", "origem", "draft", f"{ano} draft class", f"Draft de {ano}", ids)
    nova("primeira-escolha", "origem", "primeira-escolha", "No. 1 draft pick", "Primeira escolha do draft",
         {i for i, p in perfis.items() if p.get("DRAFT_NUMBER") == "1"})
    nova("segunda-rodada", "origem", "segunda-rodada", "Second-round steal", "Escolhidos só na segunda rodada do draft",
         {i for i, p in perfis.items() if p.get("DRAFT_ROUND") == "2"})
    nova("sem-draft", "origem", "sem-draft", "Went undrafted", "Ninguém escolheu no draft",
         {i for i, p in perfis.items() if p.get("DRAFT_YEAR") == "Undrafted"})
    nova("colegio", "origem", "colegio", "Straight from high school", "Da escola direto para a NBA, sem faculdade",
         {i for i, p in perfis.items() if (p.get("SCHOOL") or "").find(" HS ") >= 0
          and str(p.get("DRAFT_YEAR")).isdigit() and int(p["DRAFT_YEAR"]) <= 2005})

    # Curiosidades
    por_nome = {n: i for i, n in nomes.items()}
    for chave, en, pt, certos, talvez in ESPECIAIS:
        nova(chave, "curiosidade", chave, en, pt, {por_nome[n] for n in separar(certos) if n in por_nome},
             {por_nome[n] for n in separar(talvez) if n in por_nome})
    alturas = {i: polegadas(p.get("HEIGHT")) for i, p in perfis.items()}
    sem_altura = {i for i, a in alturas.items() if a is None}
    nova("gigantes", "curiosidade", "gigantes", "7 feet or taller", "Têm 2,13 m ou mais",
         {i for i, a in alturas.items() if a and a >= 84}, {i for i, a in alturas.items() if a == 83} | sem_altura)
    nova("baixinhos", "curiosidade", "baixinhos", "6 feet or shorter", "Têm 1,83 m ou menos",
         {i for i, a in alturas.items() if a and a <= 72}, {i for i, a in alturas.items() if a == 73} | sem_altura)
    franquias = {i: len({t["TEAM_ID"] for t in linhas_de_time(d)}) for i, d in jogadores.items()}
    anos = {i: len({t["SEASON_ID"] for t in d["temporadas"]}) for i, d in jogadores.items()}
    nova("um-time", "curiosidade", "um-time", "Only one team, 9+ seasons", "9 temporadas ou mais, sempre no mesmo time",
         {i for i in jogadores if franquias[i] == 1 and anos[i] >= 9},
         {i for i in jogadores if franquias[i] == 1 and anos[i] < 9})
    nova("andarilhos", "curiosidade", "andarilhos", "Played for 8 or more teams", "Jogaram em 8 times ou mais",
         {i for i in jogadores if franquias[i] >= 8})
    nova("veteranos", "curiosidade", "veteranos", "Played 18 or more seasons", "Jogaram 18 temporadas ou mais",
         {i for i in jogadores if anos[i] >= 18})
    return ligacoes
