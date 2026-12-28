# jogo-nba-eras

[![CI](https://github.com/jpgomespnd/jogo-nba-eras/actions/workflows/ci.yml/badge.svg)](https://github.com/jpgomespnd/jogo-nba-eras/actions/workflows/ci.yml)
[![Licença: MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-blue.svg)](LICENSE)

[English](README.md) | **Português**

**Jogue: [What If Hoops](https://what-if-hoops.jpgomespnd.workers.dev)**

Simulador de séries melhor de 7 entre times de temporadas diferentes da NBA (1970-71 em diante), jogadas no ambiente de uma era escolhida: Lakers 2009-10 x Warriors 2016-17 nos anos 90, por exemplo. O site também tem [12 jogos diários de NBA](#jogos-diários), cada um com modo ilimitado.

| Validação | Resultado |
|---|---|
| Séries de playoff reais (1970-71 a 2025-26), previstas só com a temporada regular | **74,5% de acerto** em 768 séries (o time com mando vence 72,9%) |
| Calibração das chances | **Brier 0,173** (chutar 50% dá 0,250) |
| Produção dos jogadores por 36 min, simulada x real | correlação de **0,93 a 0,96** |

![Escolha dos times e da era](docs/img/escolha.png)

| A série jogo a jogo | A revelação das chances no fim |
|---|---|
| ![Série](docs/img/serie.png) | ![Revelação](docs/img/revelacao.png) |

## Arquitetura

```mermaid
flowchart LR
    nba["nba_api"] --> coleta["Coleta<br/>coletar_jogos.py<br/>coletar_jogadores.py"]
    coleta --> banco[("SQLite<br/>data/nba_eras.db")]
    banco <--> estat["Estatística<br/>quatro_fatores.py<br/>forca.py"]
    banco --> sim["Simulador<br/>simulador.py · eras.py<br/>jogo_detalhado.py · confronto.py"]
    sim --> api["API FastAPI<br/>api.py"]
    api --> front["Front React + Vite<br/>front/"]
    banco --> diarios["Jogos diários<br/>diario_*.py · ilimitado.py"]
    diarios --> json["JSON que vai<br/>junto com o site"]
    json --> front
```

O código e os comentários estão em português; o site está em inglês e português.

## Como funciona

1. **Coleta** (`coletar_jogos.py`, `coletar_jogadores.py`): box score de cada time e de cada jogador em cada jogo, temporada regular e playoffs, via [`nba_api`](https://github.com/swar/nba_api).
2. **Quatro fatores** (`quatro_fatores.py`): ritmo, eficiência e os quatro fatores de Dean Oliver (eFG%, desperdícios, rebote ofensivo, lances livres) de cada time-temporada, no ataque e na defesa, com a média da liga e o desvio de cada time; vantagem de mando de cada temporada.
3. **Força efetiva** (`forca.py`): saldo ajustado pelos adversários, saldo contra times bons, aproveitamento e séries vencidas nas duas temporadas anteriores, com pesos aprendidos numa regressão dos jogos de playoff de 1990-91 em diante. O que os quatro fatores não captam entra no simulador como bônus, junto com o desgaste.
4. **Simulador** (`simulador.py`): Monte Carlo posse a posse, vetorizado com numpy. Cada probabilidade da posse é a média da era + o desvio do ataque + o desvio da defesa adversária. Quem abre vantagem além do esperado relaxa, o que deixa o espalhamento dos placares igual ao real (~13 pontos).
5. **Eras** (`eras.py`, `confronto.py`): ambiente médio de cada década. O time leva para a outra era a sua posição relativa entre os times (escore z), que previu melhor as mudanças reais de ambiente do que manter a diferença absoluta.
6. **Jogadores** (`elenco.py`, `jogo_detalhado.py`): rotação "saudável" de cada time e um jogo posse a posse com as mesmas probabilidades do simulador, decidindo quem fez cada lance: box score, relógio, narração e eliminações por faltas. Os minutos seguem os playoffs reais.
7. **API** (`api.py`, FastAPI) e **front** (`front/`, React + Vite): escolha dos times, da era e do mando; a série jogo a jogo, com final narrado lance a lance; e a revelação das chances no fim. O site se chama **What If Hoops**, com a identidade visual própria (osso, tinta e laranja bola) em versão clara e escura, e a opção de vestir a interface com a era escolhida. O site é em inglês; código e comentários, em português.

| Endereço | O que devolve |
|---|---|
| `GET /temporadas` | As 56 temporadas |
| `GET /times?temporada=2016-17` | Times da temporada: campanha, saldo, força, selos de estilo, cestinhas e se foi campeão |
| `GET /eras` | As eras com descrição, ritmo, volume de 3 e pontos por arremesso |
| `POST /serie` | Uma série jogo a jogo: placares, box scores, lances, manchetes, líderes, destaques e o MVP da série (sem as chances) |
| `POST /revelar` | Chances de cada time, distribuição de 4-0 a 4-3 e o estilo de cada um na era |

## Jogos diários

Doze jogos de quebra-cabeça com um desafio novo todo dia à meia-noite. Todo mundo recebe o mesmo desafio, o resultado pode ser compartilhado em quadradinhos de emoji e todos os jogos, menos o Confronto do Dia, têm um modo ilimitado com desafios sorteados e recorde de sequência.

| Todos os jogos diários | Where Does He Rank?, no fim |
|---|---|
| ![Jogos diários](docs/img/diarios.png) | ![Where Does He Rank?](docs/img/ranking.png) |

| Jogo | Como funciona |
|---|---|
| Quem fez essa linha? | A linha estatística real de um jogo. Adivinhe o jogador em 6 tentativas; cada erro abre uma dica (temporada, médias na temporada, faculdade ou país, posição, time, iniciais). |
| Confronto do Dia | Dois times de eras diferentes numa melhor de 7. Palpite o vencedor, em quantos jogos e o MVP, e depois assista à série no simulador. |
| Top 100 | Uma lista real de 100 jogadores (carreira, temporada ou playoffs). Diga quantos conseguir; os nomes mais fundos valem mais. |
| Whose Career? | Uma carreira real, temporada por temporada, com os times à mostra. Diga o jogador em 6 tentativas; dicas: posição, faculdade ou país, recorde de pontos, prêmios, iniciais. |
| Higher or Lower | Dois jogadores, uma estatística de carreira: o segundo tem mais ou menos? 10 rodadas. |
| Which Way? | Leve a bola até a cesta por cinco gerações de jogadores, achando o caminho que soma mais. |
| Can You Nail It? | Um número-alvo, cinco escolhas: chegue o mais perto possível. |
| How Close? | Diga 5 jogadores cujas carreiras somadas chegam a um número-alvo. |
| Where Does He Rank? | 10 jogadores chegam um de cada vez; ponha cada um num top 10 sem saber quem vem depois. Só a posição exata pontua. |
| What Connects Them? | 16 jogadores, 4 ligações secretas. Ache os grupos de 4. |
| Can You Connect Them? | Vá de um jogador a outro passando por companheiros de time. |
| Deep Cut | 5 perguntas (ex.: "fez 35 pontos pelo Nets"), 24 segundos cada. Diga um jogador que se encaixe: quanto menos conhecido, mais pontos, da Bandeja (+10) ao Deep Cut (+100) para o nome menos conhecido da lista. |

**Como é feito.** Os desafios são gerados com antecedência por scripts Python (`diarios.py`, `diario_*.py`, `ilimitado.py`) e vão junto com o site em JSON, em `front/src/diarios/dados/`; assim os jogos diários nunca acordam a API. Rodar um script de novo só muda os dias que ainda não foram publicados. Progresso, sequências e recordes ficam no navegador (`localStorage`); nada vai para um servidor.

**Dados.** Os box scores vêm do banco acima (1970-71 em diante). Carreiras, posições, faculdades, prêmios e números de camisa vêm das páginas de jogador da NBA (`coletar_carreiras.py`), e os totais de carreira da história toda, dos líderes oficiais (`coletar_lideres.py`, `coletar_totais.py`). As ligações do What Connects Them? que os dados da NBA não cobrem (irmãos, torneios de enterrada, nomes) estão em `ligacoes.py`.

**Fotos.** A foto oficial da NBA quando ela existe (`coletar_fotos_nba.py` guarda só as fotos reais, porque o CDN responde com uma silhueta para os outros), depois uma foto de licença livre do Wikimedia Commons com o crédito (`coletar_fotos.py`) e, por último, uma camisa com as iniciais do jogador.

## Como rodar

```powershell
py -3.12 -m venv .venv
.venv\Scripts\python -m pip install -r requirements.txt
cd scripts
..\.venv\Scripts\python coletar_jogos.py
..\.venv\Scripts\python coletar_jogadores.py
..\.venv\Scripts\python quatro_fatores.py
..\.venv\Scripts\python forca.py
cd ..
.venv\Scripts\uvicorn --app-dir scripts api:app --reload
```

A coleta leva cerca de 15 minutos. Documentação interativa da API em http://localhost:8000/docs.

Front (Node.js 20 ou mais novo), com a API ligada, em outro terminal:

```powershell
cd front
npm install
npm run dev
```

Abre em http://localhost:5173. Para apontar para outra API, defina `VITE_API_URL`.

## Testes e CI

```powershell
.venv\Scripts\python -m pytest tests
```

- `tests/test_simulador.py`: propriedades do simulador com dados fabricados, sem precisar do banco: um time contra ele mesmo dá ~50%, a ordem dos times não importa, o mando ajuda, o box score soma o placar, a série acaba com 4 vitórias, traduzir um time para a própria temporada não muda nada.
- `tests/test_api.py` e `tests/test_eras_banco.py`: API (inclusive as proteções de produção: limites nos campos, limite por IP, CORS, cabeçalhos e cache) e coerência das eras com os times reais. Precisam de um banco, o completo ou o enxuto de `deploy/`, e são pulados sem nenhum.
- `tests/test_eras_antigas.py`: anos 70 e 80: como os buracos são preenchidos pelos jogos que têm o número, série melhor de 3, times sem bola de 3, a ordem das eras e que só há estimativa onde a NBA não registrou.
- `tests/test_diario_*.py`, `tests/test_diarios.py`, `tests/test_ilimitado.py` e `tests/test_pistas_*.py`: os jogos diários: dias publicados nunca mudam, nenhum desafio se repete, cada quebra-cabeça tem uma resposta só onde precisa ter, e as dicas saem certas.

O [GitHub Actions](.github/workflows/ci.yml) roda a cada push e pull request: testes, lint e build do front, e `pip-audit` e `npm audit` contra vulnerabilidades conhecidas. O banco completo (~140 MB) não vai para o GitHub, então lá os testes rodam no banco enxuto de produção (`BANCO_NBA=deploy/nba_eras_api.db`). O Dependabot propõe atualizações de pip, npm e GitHub Actions.

Validações completas, com o banco: `validar_playoffs.py`, `validar_estimativa.py`, `validar_jogadores.py`, `conferir_jogadores.py` e `testes_eras.py` (que também mostra os 10 mais fortes em cada era). Pela linha de comando: `confronto.py 2009-10 LAL 2016-17 GSW "anos 90"`.

## Deploy

A API roda no [Render](https://render.com) (plano grátis) e o site no [Cloudflare Workers](https://developers.cloudflare.com/workers/static-assets/) com arquivos estáticos (grátis).

| | Plano grátis | Atenção |
|---|---|---|
| Render (API) | 512 MB de RAM, 0,1 CPU, 750 horas por mês | Dorme depois de 15 minutos sem uso; o primeiro pedido depois disso leva cerca de um minuto (o site explica a espera). Uma instância paga (~US$ 7/mês) não dorme. |
| Cloudflare Workers (site) | 100 mil pedidos por dia | Arquivos estáticos são grátis e sem limite; nada relevante para este site. |

**Banco enxuto.** A API não lê o banco completo: `scripts/banco_enxuto.py` gera `deploy/nba_eras_api.db` (~5 MB, no Git) com as tabelas do modelo, os jogos de playoff que apontam os campeões e as somas da temporada regular de cada jogador e de cada time (`somas_jogador`, `somas_time`). Gere de novo sempre que o banco completo mudar e faça o commit:

```powershell
.venv\Scripts\python scripts\banco_enxuto.py
```

A API abre o banco só para leitura, e as respostas são idênticas nos dois bancos.

**API no Render.** New → Blueprint → escolha este repositório; o [`render.yaml`](render.yaml) configura tudo. O Render pede `ORIGENS_DO_FRONT`: o endereço do site (por exemplo `https://what-if-hoops.jpgomespnd.workers.dev`, mais o domínio próprio, se houver, separados por vírgula). Cada push na `main` que mexe na API refaz o deploy.

| Variável | O que faz |
|---|---|
| `AMBIENTE=producao` | Desliga `/docs` e `/openapi.json` e liga HSTS e a política de conteúdo fechada |
| `BANCO_NBA` | Caminho do banco, a partir da raiz do projeto |
| `ORIGENS_DO_FRONT` | Origens liberadas no CORS |
| `LIMITE_SIMULACOES`, `LIMITE_GERAL` | Pedidos por minuto e por IP em `POST /serie` e `/revelar` (padrão 20) e no resto (padrão 120) |
| `PROXIES_NA_FRENTE` | Quantos proxies acrescentam o IP em `X-Forwarded-For` (1 no Render). Vale o IP que o proxy mais próximo acrescentou, então o cliente não escapa do limite mandando o próprio cabeçalho |
| `SIMULACOES_SIMULTANEAS` | Simulações pesadas ao mesmo tempo (padrão 2; com 0,1 CPU, mais que isso só enfileira) |
| `DIAGNOSTICO_IP=1` | Liga `GET /diagnostico/ip`, para conferir `PROXIES_NA_FRENTE` depois do deploy. Desligue em seguida |

A API também comprime as respostas (uma série cai de ~330 KB para ~35 KB) e guarda na memória as determinísticas: as chances de cada confronto (semente fixa), cada série por confronto e semente e os times de cada temporada. O HTTPS vem do Render.

**Site no Cloudflare Workers.** Workers & Pages → Create → Import a repository, com:

- Root directory: `front`
- Build command: `npm run build`
- Deploy command: `npx wrangler deploy --assets=./dist --name=what-if-hoops --compatibility-date=2026-11-01`
- Variável de build: `VITE_API_URL` = endereço da API no Render (por exemplo `https://what-if-hoops-api.onrender.com`). Sem ela, o build falha de propósito.

Cada push na `main` publica o site. O build gera um `_headers` com os cabeçalhos de segurança e uma política de conteúdo que só deixa a página falar com ela mesma, com as fontes do Google, com a API e com as duas fontes de fotos (cdn.nba.com e Wikimedia Commons).

## Dados

`data/nba_eras.db` (SQLite, fora do Git; esquema em `sql/schema.sql`):

- `games`, `team_games`: box score de time de cada jogo.
- `player_games`: box score de cada jogador (~930 mil linhas). Entre 1990-91 e 1995-96 faltam alguns jogadores em ~4% dos jogos (menos de 1% dos pontos) e não existe +/-. Até meados dos anos 80 algumas estatísticas ficam `NULL` (veja abaixo).
- `vw_confrontos`: cada time num jogo com as estatísticas do adversário ao lado.
- `fatores_time`, `liga`: quatro fatores por time-temporada (`liga_*` = média da liga, `rel_*` = desvio) e médias de cada temporada, com a vantagem de mando; `estimado` marca os times com estatísticas estimadas.
- `forca_time`, `pesos_forca`: força efetiva e bônus de cada time; pesos da força, do mando nos playoffs e do desgaste.

## Anos 70 e 80

O banco começa em 1970-71, mas os box scores da NBA dessa época têm buracos: de 1970-71 a 1972-73 não há rebote ofensivo, roubo nem toco, e os erros (turnovers) aparecem só em alguns jogos; de 1973-74 até meados dos anos 80 esses números aparecem só em parte dos jogos. Antes de 1979-80 não existia a linha de 3.

- **O banco guarda só números reais.** Estatística que a NBA não registrou fica `NULL`, nunca 0 e nunca chute. As bolas de 3 antes de 1979-80 são um 0 real. Buracos do time só são preenchidos pela soma dos jogadores quando todos os jogadores daquele jogo têm o número e os pontos deles fecham com os do time.
- **A estimativa fica só no simulador** (`completar.py`). Se o número existe em parte dos jogos do time, a taxa real desses jogos vale para a temporada inteira. Se não existe em nenhum jogo da temporada, ele é estimado no nível do time: rebote ofensivo pela fatia de rebotes e de arremessos errados de cada time (regressão treinada em 1973-74 a 1989-90), erros pela contagem de posses com o nível da liga das temporadas mais próximas, roubos e tocos na taxa da liga. A coluna `estimado` de `fatores_time` marca esses times, e o site mostra um aviso curto de "estatísticas estimadas" no card deles.
- **Conferência da estimativa** (`validar_estimativa.py`): apagando os números reais de 1975-76 a 1978-79 e estimando do mesmo jeito, o favorito continuou o mesmo em 95,2% das 42 séries de playoff, com 4,9 pontos de diferença média na chance.
- **Os pesos da força continuam aprendidos só de 1990-91 em diante**, então os anos 70 e 80 são previstos fora da amostra. Os formatos antigos dos playoffs são reproduzidos: rodadas melhor de 3 e de 5, e finais 2-3-2 de 1984-85 a 2012-13.

| Década | Séries | Simulador | Time com mando |
|---|---|---|---|
| 1970 | 90 | 65,6% | 68,9% |
| 1980 | 138 | 74,6% | 71,7% |
| 1990 | 150 | 74,7% | 75,3% |
| 2000 | 150 | 79,3% | 76,7% |
| 2010 | 150 | 74,7% | 74,7% |
| 2020 | 90 | 74,4% | 65,6% |

Os anos 70 são a era menos precisa: mesmo com os números reais, os playoffs de 1975-76 a 1978-79 foram difíceis de prever (61,9%), numa década cheia de zebras.

## Limitações

Não capta lesões (de propósito: é a melhor versão de cada time), ajustes de técnico nem experiência individual em playoffs. A força do time vem dos números do time; os jogadores só decidem quem fez cada lance.

Projeto de fã não oficial, sem vínculo com a NBA. Fotos dos jogadores © NBA. Licença [MIT](LICENSE) (só o código).
