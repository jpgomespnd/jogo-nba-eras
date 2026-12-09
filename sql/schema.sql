CREATE TABLE IF NOT EXISTS games (
    game_id     TEXT PRIMARY KEY,
    season      TEXT NOT NULL,
    season_type TEXT NOT NULL CHECK (season_type IN ('regular', 'playoffs')),
    game_date   TEXT NOT NULL,
    is_neutral  INTEGER NOT NULL CHECK (is_neutral IN (0, 1))
);

-- Estatísticas que a NBA não registrou ficam NULL (nunca 0 nem estimadas): rebote ofensivo/defensivo, roubos,
-- tocos e erros não existem jogo a jogo em boa parte dos anos 70 e do início dos 80. A bola de 3 só existe a partir
-- de 1979-80: antes disso fg3m e fg3a são 0 de verdade.
CREATE TABLE IF NOT EXISTS team_games (
    game_id           TEXT    NOT NULL REFERENCES games (game_id),
    team_id           INTEGER NOT NULL,
    team_abbreviation TEXT    NOT NULL,
    team_name         TEXT    NOT NULL,
    is_home           INTEGER NOT NULL CHECK (is_home IN (0, 1)),
    won               INTEGER NOT NULL CHECK (won IN (0, 1)),
    minutes           INTEGER NOT NULL,
    pts               INTEGER NOT NULL,
    fgm               INTEGER,
    fga               INTEGER,
    fg3m              INTEGER,
    fg3a              INTEGER,
    ftm               INTEGER,
    fta               INTEGER,
    oreb              INTEGER,
    dreb              INTEGER,
    reb               INTEGER,
    ast               INTEGER,
    stl               INTEGER,
    blk               INTEGER,
    tov               INTEGER,
    pf                INTEGER,
    PRIMARY KEY (game_id, team_id)
);

CREATE TABLE IF NOT EXISTS player_games (
    game_id     TEXT    NOT NULL REFERENCES games (game_id),
    player_id   INTEGER NOT NULL,
    player_name TEXT    NOT NULL,
    team_id     INTEGER NOT NULL,
    minutes     INTEGER,
    pts         INTEGER NOT NULL,
    fgm         INTEGER,
    fga         INTEGER,
    fg3m        INTEGER,
    fg3a        INTEGER,
    ftm         INTEGER,
    fta         INTEGER,
    oreb        INTEGER,
    dreb        INTEGER,
    reb         INTEGER,
    ast         INTEGER,
    stl         INTEGER,
    blk         INTEGER,
    tov         INTEGER,
    pf          INTEGER,
    plus_minus  INTEGER,  -- só existe a partir de 1996-97 (a NBA não tem o +/- dos anos anteriores)
    PRIMARY KEY (game_id, player_id)
);

CREATE INDEX IF NOT EXISTS idx_games_season ON games (season, season_type);
CREATE INDEX IF NOT EXISTS idx_player_games_player ON player_games (player_id);
CREATE INDEX IF NOT EXISTS idx_player_games_team ON player_games (team_id, game_id);

-- Cada linha: um time num jogo, com as estatísticas do adversário ao lado.
DROP VIEW IF EXISTS vw_confrontos;
CREATE VIEW vw_confrontos AS
SELECT
    g.season,
    g.season_type,
    g.game_id,
    g.game_date,
    g.is_neutral,
    t.team_id,
    o.team_id AS opp_team_id,
    t.team_abbreviation,
    t.team_name,
    t.is_home,
    t.won,
    t.minutes,
    t.pts, t.fgm, t.fga, t.fg3m, t.fg3a, t.ftm, t.fta, t.oreb, t.dreb, t.reb, t.tov,
    t.ast, t.stl, t.blk, t.pf,
    o.pts AS opp_pts, o.fgm AS opp_fgm, o.fga AS opp_fga, o.fg3m AS opp_fg3m, o.fg3a AS opp_fg3a,
    o.ftm AS opp_ftm, o.fta AS opp_fta, o.oreb AS opp_oreb, o.dreb AS opp_dreb, o.reb AS opp_reb, o.tov AS opp_tov,
    o.ast AS opp_ast, o.stl AS opp_stl, o.blk AS opp_blk, o.pf AS opp_pf
FROM games AS g
JOIN team_games AS t ON t.game_id = g.game_id
JOIN team_games AS o ON o.game_id = g.game_id AND o.team_id <> t.team_id;
