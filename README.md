# jogo-nba-eras

[![CI](https://github.com/jpgomespnd/jogo-nba-eras/actions/workflows/ci.yml/badge.svg)](https://github.com/jpgomespnd/jogo-nba-eras/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

**English** | [Português](README.pt-BR.md)

**Play it: [What If Hoops](https://what-if-hoops.jpgomespnd.workers.dev)**

A best-of-7 series simulator between NBA teams from different seasons (1970-71 onward), played under the conditions of an era you pick: the 2009-10 Lakers vs the 2016-17 Warriors in the 1990s, for example. The site also has [12 daily NBA games](#daily-games), each with an unlimited mode.

| Validation | Result |
|---|---|
| Real playoff series (1970-71 to 2025-26), predicted from regular-season data only | **74.5% correct** over 768 series (the team with home court wins 72.9%) |
| Calibration of the odds | **Brier score 0.173** (a coin flip scores 0.250) |
| Simulated vs real player production per 36 minutes | correlation of **0.93 to 0.96** |

![Picking the teams and the era](docs/img/escolha.png)

| The series, game by game | The odds, revealed at the end |
|---|---|
| ![Series](docs/img/serie.png) | ![Reveal](docs/img/revelacao.png) |

## Architecture

```mermaid
flowchart LR
    nba["nba_api"] --> coleta["Data collection<br/>coletar_jogos.py<br/>coletar_jogadores.py"]
    coleta --> banco[("SQLite<br/>data/nba_eras.db")]
    banco <--> estat["Statistics<br/>quatro_fatores.py<br/>forca.py"]
    banco --> sim["Simulator<br/>simulador.py · eras.py<br/>jogo_detalhado.py · confronto.py"]
    sim --> api["FastAPI<br/>api.py"]
    api --> front["React + Vite<br/>front/"]
    banco --> diarios["Daily games<br/>diario_*.py · ilimitado.py"]
    diarios --> json["JSON shipped<br/>with the site"]
    json --> front
```

The code and comments are in Portuguese; the website is in English and Portuguese.

## How it works

1. **Data collection** (`coletar_jogos.py`, `coletar_jogadores.py`): team and player box scores for every regular-season and playoff game, via [`nba_api`](https://github.com/swar/nba_api).
2. **Four factors** (`quatro_fatores.py`): pace, efficiency and Dean Oliver's four factors (eFG%, turnovers, offensive rebounding, free throws) for every team-season, on offense and defense, stored as the league average plus each team's deviation from it; home-court advantage for each season.
3. **Effective strength** (`forca.py`): schedule-adjusted point differential, differential against good teams, win percentage and series won in the two previous seasons, weighted by a regression on playoff games from 1990-91 on. Whatever the four factors miss enters the simulator as a bonus, together with fatigue.
4. **Simulator** (`simulador.py`): possession-by-possession Monte Carlo, vectorized with numpy. Each possession probability is the era average + the offense's deviation + the opposing defense's deviation. A team that builds a bigger lead than expected eases off, which makes the spread of scores match real games (~13 points).
5. **Eras** (`eras.py`, `confronto.py`): the average environment of each decade. A team carries its relative standing (z-score) into the new era, which predicted real changes in the league better than keeping the absolute difference.
6. **Players** (`elenco.py`, `jogo_detalhado.py`): each team's "healthy" rotation and a possession-by-possession game with the same probabilities as the simulator, deciding who made each play: box score, game clock, play-by-play and foul-outs. Minutes follow real playoff rotations.
7. **API** (`api.py`, FastAPI) and **front end** (`front/`, React + Vite): pick the teams, the era and home court; watch the series game by game, with a play-by-play finish in close games; see the odds only when it's over. The site is called **What If Hoops**, in light and dark versions of its own identity (bone, ink and basketball orange), with an option to dress the interface up as the chosen era instead.

| Endpoint | Returns |
|---|---|
| `GET /temporadas` | The 56 seasons |
| `GET /times?temporada=2016-17` | Teams of a season: record, differential, strength, style tags, top scorers and whether it won the title |
| `GET /eras` | Eras with description, pace, three-point volume and points per shot |
| `POST /serie` | A series game by game: scores, box scores, plays, headlines, leaders, standout performances and the series MVP (no odds) |
| `POST /revelar` | Each team's odds, the 4-0 to 4-3 distribution and each team's style in the era |

## Daily games

Twelve puzzle games with a new challenge every day at midnight. Everybody gets the same challenge, results can be shared as emoji squares, and every game except the Matchup of the Day has an unlimited mode with random challenges and a best-run record.

| All the daily games | Where Does He Rank?, at the end |
|---|---|
| ![Daily games](docs/img/diarios.png) | ![Where Does He Rank?](docs/img/ranking.png) |

| Game | How it works |
|---|---|
| Who did it? | A real stat line from one game. Guess the player in 6 tries; each miss unlocks a clue (season, season averages, college or country, position, team, initials). |
| Matchup of the Day | Two teams from different eras in a best-of-7. Call the winner, the length and the MVP, then watch the series in the simulator. |
| Top 100 | A real list of 100 players (career, season or playoffs). Name as many as you can; deeper names are worth more. |
| Whose Career? | A real career, season by season, with the teams showing. Name the player in 6 tries; clues: position, college or country, career high, awards, initials. |
| Higher or Lower | Two players, one career stat: does the second one have more or less? 10 rounds. |
| Which Way? | Take the ball to the rim through five generations of players, finding the path with the biggest total. |
| Can You Nail It? | One target number, five picks: land as close as you can. |
| How Close? | Name 5 players whose careers add up to a target number. |
| Where Does He Rank? | 10 players arrive one at a time; place each one in a top-10 without knowing who comes next. Only the exact spot scores. |
| What Connects Them? | 16 players, 4 secret connections. Find the groups of 4. |
| Can You Connect Them? | Get from one player to another through teammates. |
| Deep Cut | 5 prompts (e.g. "scored 35 for the Nets"), 24 seconds each. Name a player who fits: the less known the player, the more you score, from Layup (+10) to Deep Cut (+100) for the least known name on the list. |

**How it's built.** The challenges are generated ahead of time by Python scripts (`diarios.py`, `diario_*.py`, `ilimitado.py`) and shipped with the site as JSON in `front/src/diarios/dados/`, so the daily games never wake the API up. Re-running a script only changes days that haven't been published yet. Progress, streaks and records stay in the browser (`localStorage`); nothing is sent to a server.

**Data.** Box scores come from the database above (1970-71 onward). Careers, positions, colleges, awards and jersey numbers come from the NBA's player pages (`coletar_carreiras.py`), and all-time career totals from the official leaders (`coletar_lideres.py`, `coletar_totais.py`). The connections in What Connects Them? that the NBA data doesn't cover (brothers, dunk contests, names) are listed in `ligacoes.py`.

**Photos.** Official NBA headshots where the NBA has one (`coletar_fotos_nba.py` keeps only real photos, since the CDN answers with a silhouette for the others), then a freely licensed photo from Wikimedia Commons with its credit (`coletar_fotos.py`), and finally a jersey with the player's initials.

## Running it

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

Data collection takes about 15 minutes. Interactive API docs at http://localhost:8000/docs.

Front end (Node.js 20 or newer), with the API running, in another terminal:

```powershell
cd front
npm install
npm run dev
```

Opens at http://localhost:5173. Set `VITE_API_URL` to point it at another API.

## Tests and CI

```powershell
.venv\Scripts\python -m pytest tests
```

- `tests/test_simulador.py`: simulator properties on fabricated data, no database needed: a team against itself wins ~50%, the order of the teams doesn't matter, home court helps, the box score adds up to the final score, a series ends at 4 wins, translating a team to its own season changes nothing.
- `tests/test_api.py` and `tests/test_eras_banco.py`: the API (including the production protections: field limits, per-IP rate limit, CORS, headers and cache) and era consistency with real teams. They need a database, the full one or the lean one in `deploy/`, and are skipped without one.
- `tests/test_eras_antigas.py`: the 1970s and 1980s: how gaps are filled from the games that have the stat, best-of-3 series, teams without 3-pointers, the order of the eras, and that estimates appear only where the NBA has no record.
- `tests/test_diario_*.py`, `tests/test_diarios.py`, `tests/test_ilimitado.py` and `tests/test_pistas_*.py`: the daily games: published days never change, no repeated challenges, every puzzle has exactly one answer where it should, and the clues come out right.

[GitHub Actions](.github/workflows/ci.yml) runs on every push and pull request: tests, front-end lint and build, and `pip-audit` and `npm audit` for known vulnerabilities. The full database (~140 MB) is not on GitHub, so CI runs the tests on the lean production database (`BANCO_NBA=deploy/nba_eras_api.db`). Dependabot proposes updates for pip, npm and GitHub Actions.

Full validations, with the database: `validar_playoffs.py`, `validar_estimativa.py`, `validar_jogadores.py`, `conferir_jogadores.py` and `testes_eras.py` (which also lists the 10 strongest teams in each era). From the command line: `confronto.py 2009-10 LAL 2016-17 GSW "anos 90"`.

## Deploy

The API runs on [Render](https://render.com) (free plan) and the site on [Cloudflare Workers](https://developers.cloudflare.com/workers/static-assets/) static assets (free).

| | Free plan | Watch out for |
|---|---|---|
| Render (API) | 512 MB of RAM, 0.1 CPU, 750 hours a month | Sleeps after 15 minutes without traffic; the first request then takes about a minute (the site explains the wait). A paid instance (~US$ 7/month) never sleeps. |
| Cloudflare Workers (site) | 100,000 requests a day | Static files are free and unlimited; nothing relevant for this site. |

**Lean database.** The API doesn't read the full database: `scripts/banco_enxuto.py` builds `deploy/nba_eras_api.db` (~5 MB, in Git) with the model tables, the playoff games used to find the champions and each player's and team's regular-season totals, already summed (`somas_jogador`, `somas_time`). Rebuild it whenever the full database changes, then commit it:

```powershell
.venv\Scripts\python scripts\banco_enxuto.py
```

The API opens the database read-only, and its responses are identical on both databases.

**API on Render.** New → Blueprint → pick this repository; [`render.yaml`](render.yaml) sets everything up. Render asks for `ORIGENS_DO_FRONT`: the site address (for example `https://what-if-hoops.jpgomespnd.workers.dev`, plus the custom domain if there is one, comma-separated). Every push to `main` that touches the API redeploys it.

| Variable | What it does |
|---|---|
| `AMBIENTE=producao` | Turns off `/docs` and `/openapi.json` and adds HSTS and a strict content policy |
| `BANCO_NBA` | Database path, relative to the project root |
| `ORIGENS_DO_FRONT` | Origins allowed by CORS |
| `LIMITE_SIMULACOES`, `LIMITE_GERAL` | Requests per minute per IP on `POST /serie` and `/revelar` (default 20) and on everything else (default 120) |
| `PROXIES_NA_FRENTE` | How many proxies append to `X-Forwarded-For` (1 on Render). The client IP is the entry the nearest proxy added, so a client can't dodge the limit by sending its own header |
| `SIMULACOES_SIMULTANEAS` | Heavy simulations running at once (default 2; on 0.1 CPU more just queue up) |
| `DIAGNOSTICO_IP=1` | Turns on `GET /diagnostico/ip` to check `PROXIES_NA_FRENTE` after a deploy. Turn it off afterwards |

The API also compresses responses (a series drops from ~330 KB to ~35 KB) and keeps the deterministic ones in memory: the odds of each matchup (fixed seed), each series by matchup and seed, and each season's teams. HTTPS comes from Render.

**Site on Cloudflare Workers.** Workers & Pages → Create → Import a repository, with:

- Root directory: `front`
- Build command: `npm run build`
- Deploy command: `npx wrangler deploy --assets=./dist --name=what-if-hoops --compatibility-date=2026-11-01`
- Build variable: `VITE_API_URL` = the API address on Render (for example `https://what-if-hoops-api.onrender.com`). Without it the build fails on purpose.

Every push to `main` publishes the site. The build writes a `_headers` file with the security headers and a content policy that only lets the page talk to itself, Google Fonts, the API and the two photo sources (cdn.nba.com and Wikimedia Commons).

## Data

`data/nba_eras.db` (SQLite, not in Git; schema in `sql/schema.sql`):

- `games`, `team_games`: team box score for every game.
- `player_games`: player box scores (~930k rows). From 1990-91 to 1995-96 a few players are missing in ~4% of games (under 1% of points) and there is no +/-. Before the mid-1980s some stats are `NULL` (see below).
- `vw_confrontos`: each team in a game with the opponent's stats alongside.
- `fatores_time`, `liga`: four factors per team-season (`liga_*` = league average, `rel_*` = deviation) and season averages, including home-court advantage; `estimado` marks teams with estimated stats.
- `forca_time`, `pesos_forca`: effective strength and bonus per team; weights for strength, playoff home court and fatigue.

## The 1970s and 1980s

The database starts in 1970-71, but the NBA's box scores from that period have gaps: from 1970-71 to 1972-73 there are no offensive rebounds, steals or blocks, and turnovers appear in only some games; from 1973-74 to the mid-1980s these stats appear in only part of the games. There was no 3-point line before 1979-80.

- **The database stores only real numbers.** A stat the NBA didn't record is `NULL`, never 0 and never a guess. Threes before 1979-80 are a real 0. Team gaps are filled from player box scores only when every player in that game has the stat and the players' points add up to the team's.
- **The estimate lives only in the simulator** (`completar.py`). If a stat exists in part of a team's games, the real rate from those games is applied to the whole season. If it doesn't exist anywhere in the season, it is estimated at team level: offensive rebounding from each team's share of rebounds and misses (a regression trained on 1973-74 to 1989-90), turnovers from the possession count with the league level of the nearest seasons, steals and blocks at the league rate. The `estimado` column in `fatores_time` marks those teams, and the site shows a short "estimated stats" notice on their cards.
- **Checking the estimate** (`validar_estimativa.py`): erasing the real 1975-76 to 1978-79 stats and estimating them the same way kept the same favorite in 95.2% of those 42 playoff series, with a 4.9-point mean difference in the odds.
- **Strength weights are still fitted only on 1990-91 onward**, so the 1970s and 1980s are predicted out of sample. Early playoff formats are reproduced: best-of-3 and best-of-5 rounds, and the 2-3-2 Finals from 1984-85 to 2012-13.

| Decade | Series | Simulator | Home court |
|---|---|---|---|
| 1970s | 90 | 65.6% | 68.9% |
| 1980s | 138 | 74.6% | 71.7% |
| 1990s | 150 | 74.7% | 75.3% |
| 2000s | 150 | 79.3% | 76.7% |
| 2010s | 150 | 74.7% | 74.7% |
| 2020s | 90 | 74.4% | 65.6% |

The 1970s are the least accurate era: even with the real stats, the 1975-76 to 1978-79 playoffs were hard to call (61.9%), a decade with many upsets.

## Limitations

It doesn't model injuries (on purpose: it's each team at its best), coaching adjustments or individual playoff experience. Team strength comes from team numbers; players only decide who made each play.

Unofficial fan project, not affiliated with the NBA. Player photos © NBA. [MIT](LICENSE) license (code only).
