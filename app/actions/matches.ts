// app/actions/matches.ts
'use server';

import sql from '@/public/lib/db';

// Converte in modo pulito senza alterare i giorni
function sanitizeMatch(match: any) {
  if (!match) return null;
  return {
    ...match,
    data: match.data ? String(match.data).split('T')[0] : null,
    time: match.time ? String(match.time).slice(0, 5) : null,
  };
}

export async function getMatchData(selectedMatchId?: string | null) {
  let currentMatch = null;

  if (selectedMatchId) {
    const matches = await sql`
      SELECT p.id, p.stagione_id, TO_CHAR(p.data, 'YYYY-MM-DD') as data, p.time, p.tipologia, p.formazione_bianchi, p.formazione_neri, p.stato, s.nome as stagione_nome 
      FROM partite p
      JOIN stagioni s ON p.stagione_id = s.id
      WHERE p.id = ${selectedMatchId} AND p.stato IN ('programmata', 'giocata') 
      LIMIT 1
    `;
    currentMatch = matches[0] || null;
  }

  if (!currentMatch) {
    const todayStr = new Date().toISOString().split('T')[0];
    const upcoming = await sql`
      SELECT p.id, p.stagione_id, TO_CHAR(p.data, 'YYYY-MM-DD') as data, p.time, p.tipologia, p.formazione_bianchi, p.formazione_neri, p.stato, s.nome as stagione_nome 
      FROM partite p
      JOIN stagioni s ON p.stagione_id = s.id
      WHERE p.stato IN ('programmata', 'giocata') AND p.data >= ${todayStr}
      ORDER BY p.data ASC, p.time ASC 
      LIMIT 1
    `;

    if (upcoming.length > 0) {
      currentMatch = upcoming[0];
    } else {
      const lastMatch = await sql`
        SELECT p.id, p.stagione_id, TO_CHAR(p.data, 'YYYY-MM-DD') as data, p.time, p.tipologia, p.formazione_bianchi, p.formazione_neri, p.stato, s.nome as stagione_nome 
        FROM partite p
        JOIN stagioni s ON p.stagione_id = s.id
        WHERE p.stato IN ('programmata', 'giocata')
        ORDER BY p.data DESC, time DESC 
        LIMIT 1
      `;
      currentMatch = lastMatch[0] || null;
    }
  }

  const match = sanitizeMatch(currentMatch);

  if (!match) return { match: null, whiteTeam: [], blackTeam: [], whiteGoals: 0, blackGoals: 0 };

  const matchPlayers = await sql`
    SELECT squadra, posizione, giocatore_id 
    FROM partite_giocatori 
    WHERE partita_id = ${match.id}
    ORDER BY posizione ASC
  `;

  // Leggi gli eventi della partita per calcolare gol, assist e autogol dinamici
  const matchEvents = await sql`
    SELECT squadra, giocatore_id, assist_man_id, is_autogol 
    FROM partita_eventi 
    WHERE partita_id = ${match.id}
  `;

  const isPlayed = match.stato === 'giocata';

  const whiteGoals = isPlayed ? matchEvents.filter((ev) => ev.squadra === 'bianchi').length : 0;
  const blackGoals = isPlayed ? matchEvents.filter((ev) => ev.squadra === 'neri').length : 0;

  const playerGoalsCount = new Map<string, number>();
  const playerAssistsCount = new Map<string, number>();
  const playerAutogolsCount = new Map<string, number>();

  if (isPlayed) {
    matchEvents.forEach((ev) => {
      // Gli autogol non contano per i gol personali del giocatore
      if (ev.giocatore_id && !ev.is_autogol) {
        playerGoalsCount.set(ev.giocatore_id, (playerGoalsCount.get(ev.giocatore_id) || 0) + 1);
      }
      // Traccia gli autogol fatti dal giocatore
      if (ev.giocatore_id && ev.is_autogol) {
        playerAutogolsCount.set(ev.giocatore_id, (playerAutogolsCount.get(ev.giocatore_id) || 0) + 1);
      }
      if (ev.assist_man_id) {
        playerAssistsCount.set(ev.assist_man_id, (playerAssistsCount.get(ev.assist_man_id) || 0) + 1);
      }
    });
  }

  const playerIds = matchPlayers.map((mp) => mp.giocatore_id);

  let playersData: any[] = [];
  if (playerIds.length > 0) {
    playersData = await sql`
      SELECT id, nickname, avatar_url, avatar_url_w, avatar_url_b 
      FROM giocatori 
      WHERE id = ANY(${playerIds})
    `;
  }

  const playersMap = new Map(playersData.map((p) => [p.id, p]));
  const defaultAvatar = '/avatars/default.jpg';

  const mapPlayerWithStats = (mp: any) => {
    const base = playersMap.get(mp.giocatore_id);
    if (!base) return undefined;
    return {
      ...base,
      avatar_url: base.avatar_url || defaultAvatar,
      gol: playerGoalsCount.get(mp.giocatore_id) || 0,
      assist: playerAssistsCount.get(mp.giocatore_id) || 0,
      autogol: playerAutogolsCount.get(mp.giocatore_id) || 0,
    };
  };

  const whiteTeam = matchPlayers.filter((mp) => mp.squadra === 'bianchi').map(mapPlayerWithStats).filter(Boolean);
  const blackTeam = matchPlayers.filter((mp) => mp.squadra === 'neri').map(mapPlayerWithStats).filter(Boolean);

  return {
    match,
    whiteTeam,
    blackTeam,
    whiteGoals,
    blackGoals,
  };
}

export async function getMatchesList() {
  const matches = await sql`
    SELECT 
      p.id, 
      p.stagione_id, 
      TO_CHAR(p.data, 'YYYY-MM-DD') as data, 
      p.time, 
      p.tipologia, 
      p.formazione_bianchi, 
      p.formazione_neri, 
      p.stato, 
      s.nome as stagione_nome,
      (SELECT COUNT(*) FROM partita_eventi pe WHERE pe.partita_id = p.id AND pe.squadra = 'bianchi') as gol_bianchi,
      (SELECT COUNT(*) FROM partita_eventi pe WHERE pe.partita_id = p.id AND pe.squadra = 'neri') as gol_neri
    FROM partite p
    JOIN stagioni s ON p.stagione_id = s.id
    WHERE p.stato IN ('programmata', 'giocata') 
    ORDER BY p.data DESC, p.time DESC
  `;
  return matches.map(sanitizeMatch);
}

export interface Stagione {
  id: string;
  nome: string;
}

export async function getSeasonsList(): Promise<Stagione[]> {
  const seasons = await sql`
    SELECT id, nome FROM stagioni 
    ORDER BY nome DESC
  `;
  return seasons as Stagione[];
}

export async function getStatisticsData(
  stagioneId: string | null,
  tipo: string,
  filtroSquadra: string
) {
  const isAllSeasons = !stagioneId || stagioneId === 'all';

  const partite = isAllSeasons
    ? await sql`
        SELECT id, TO_CHAR(data, 'YYYY-MM-DD') as data FROM partite 
        WHERE stato = 'giocata' 
        ORDER BY data ASC
      `
    : await sql`
        SELECT id, TO_CHAR(data, 'YYYY-MM-DD') as data FROM partite 
        WHERE stagione_id = ${stagioneId} AND stato = 'giocata' 
        ORDER BY data ASC
      `;

  const partitaIds = partite.map((p) => p.id);

  if (partitaIds.length === 0) {
    return {
      classifica: [],
      teamStats: { vittorieBianchi: 0, vittorieNeri: 0, pareggi: 0, totalePartite: 0, serie: [] },
    };
  }

  const matchEvents = await sql`
    SELECT partita_id, giocatore_id, assist_man_id, squadra, is_autogol 
    FROM partita_eventi 
    WHERE partita_id = ANY(${partitaIds})
  `;

  let vBianchi = 0;
  let vNeri = 0;
  let pareggi = 0;
  const serieResult: ('B' | 'N' | 'P')[] = [];

  partite.forEach((p) => {
    const pEvents = matchEvents.filter((ev) => ev.partita_id === p.id);
    const golBianchi = pEvents.filter((ev) => ev.squadra === 'bianchi').length;
    const golNeri = pEvents.filter((ev) => ev.squadra === 'neri').length;

    if (golBianchi > golNeri) {
      vBianchi++;
      serieResult.push('B');
    } else if (golNeri > golBianchi) {
      vNeri++;
      serieResult.push('N');
    } else {
      pareggi++;
      serieResult.push('P');
    }
  });

  const teamStats = {
    vittorieBianchi: vBianchi,
    vittorieNeri: vNeri,
    pareggi: pareggi,
    totalePartite: partite.length,
    serie: serieResult,
  };

  if (tipo === 'squadre') {
    return { classifica: [], teamStats };
  }

  const statsMap = new Map<string, number>();

  if (tipo === 'presenze') {
    const matchPlayers = await sql`
      SELECT giocatore_id, squadra 
      FROM partite_giocatori 
      WHERE partita_id = ANY(${partitaIds})
    `;
    const filteredMatchPlayers = matchPlayers.filter((mp) => {
      if (filtroSquadra === 'tutto') return true;
      return mp.squadra === filtroSquadra;
    });

    filteredMatchPlayers.forEach((mp) => {
      if (!mp.giocatore_id) return;
      statsMap.set(mp.giocatore_id, (statsMap.get(mp.giocatore_id) || 0) + 1);
    });
  } else {
    matchEvents.forEach((ev) => {
      if (filtroSquadra !== 'tutto' && ev.squadra !== filtroSquadra) return;

      if (tipo === 'gol' && ev.giocatore_id && !ev.is_autogol) {
        statsMap.set(ev.giocatore_id, (statsMap.get(ev.giocatore_id) || 0) + 1);
      } else if (tipo === 'assist' && ev.assist_man_id) {
        statsMap.set(ev.assist_man_id, (statsMap.get(ev.assist_man_id) || 0) + 1);
      } else if (tipo === 'autogol' && ev.giocatore_id && ev.is_autogol) {
        statsMap.set(ev.giocatore_id, (statsMap.get(ev.giocatore_id) || 0) + 1);
      }
    });
  }

  const playerIds = Array.from(statsMap.keys()).filter((id) => (statsMap.get(id) || 0) > 0);

  if (playerIds.length === 0) {
    return { classifica: [], teamStats };
  }

  const playersData = await sql`
    SELECT id, nickname, avatar_url, avatar_url_w, avatar_url_b 
    FROM giocatori 
    WHERE id = ANY(${playerIds})
  `;

  const defaultAvatar = '/avatars/default.jpg';
  const classifica = playersData
    .map((p) => {
      let avatarPath = p.avatar_url;
      if (filtroSquadra === 'bianchi' && p.avatar_url_w) {
        avatarPath = p.avatar_url_w;
      } else if (filtroSquadra === 'neri' && p.avatar_url_b) {
        avatarPath = p.avatar_url_b;
      }

      return {
        id: p.id,
        nickname: p.nickname || 'Giocatore',
        avatar_url: avatarPath || defaultAvatar,
        valore: statsMap.get(p.id) || 0,
      };
    })
    .sort((a, b) => {
      if (b.valore !== a.valore) {
        return b.valore - a.valore;
      }
      return a.nickname.localeCompare(b.nickname);
    });

  return { classifica, teamStats };
}

export async function getAdminInitialData() {
  const stagioni = await sql`SELECT * FROM stagioni ORDER BY id DESC`;
  const giocatori = await sql`SELECT id, nickname, avatar_url, avatar_url_w, avatar_url_b FROM giocatori ORDER BY nickname ASC`;

  const partite = await sql`
    SELECT id, stagione_id, TO_CHAR(data, 'YYYY-MM-DD') as data, time, tipologia, formazione_bianchi, formazione_neri, stato 
    FROM partite 
    ORDER BY data DESC, time DESC
  `;

  // Calcolo della stagione di default in linea con la Home
  let defaultSeasonId = null;
  const todayStr = new Date().toISOString().split('T')[0];

  const upcoming = await sql`
    SELECT stagione_id FROM partite 
    WHERE stato IN ('programmata', 'giocata') AND data >= ${todayStr}
    ORDER BY data ASC, time ASC 
    LIMIT 1
  `;

  if (upcoming.length > 0) {
    defaultSeasonId = upcoming[0].stagione_id;
  } else {
    const lastPlayed = await sql`
      SELECT stagione_id FROM partite 
      WHERE stato IN ('programmata', 'giocata')
      ORDER BY data DESC, time DESC 
      LIMIT 1
    `;
    if (lastPlayed.length > 0) {
      defaultSeasonId = lastPlayed[0].stagione_id;
    }
  }

  if (!defaultSeasonId && stagioni.length > 0) {
    defaultSeasonId = stagioni[0].id;
  }

  return {
    stagioni,
    giocatori,
    partite: partite.map(sanitizeMatch),
    defaultSeasonId,
  };
}

export async function createStagione(nome: string): Promise<Stagione> {
  const lastStagione = await sql`
    SELECT id FROM stagioni 
    WHERE id LIKE 'stagione_%' 
    ORDER BY id DESC 
    LIMIT 1
  `;

  let nextNumber = 1;
  if (lastStagione.length > 0) {
    const lastId = lastStagione[0].id;
    const parts = lastId.split('_');
    if (parts[1]) {
      nextNumber = parseInt(parts[1], 10) + 1;
    }
  }

  const newId = `stagione_${String(nextNumber).padStart(4, '0')}`;

  const result = await sql`
    INSERT INTO stagioni (id, nome)
    VALUES (${newId}, ${nome}) 
    RETURNING id, nome
  `;

  return result[0] as Stagione;
}

export async function saveMatch(matchForm: any, selectedMatchId: string | 'new') {
  let result;
  if (selectedMatchId === 'new') {
    result = await sql`
      INSERT INTO partite (stagione_id, data, time, tipologia, formazione_bianchi, formazione_neri, stato)
      VALUES (${matchForm.stagione_id}, ${matchForm.data}, ${matchForm.time}, ${matchForm.tipologia}, ${matchForm.formazione_bianchi}, ${matchForm.formazione_neri}, ${matchForm.stato})
      RETURNING id, stagione_id, TO_CHAR(data, 'YYYY-MM-DD') as data, time, tipologia, formazione_bianchi, formazione_neri, stato
    `;
  } else {
    result = await sql`
      UPDATE partite 
      SET stagione_id = ${matchForm.stagione_id}, data = ${matchForm.data}, time = ${matchForm.time}, tipologia = ${matchForm.tipologia}, formazione_bianchi = ${matchForm.formazione_bianchi}, formazione_neri = ${matchForm.formazione_neri}, stato = ${matchForm.stato}
      WHERE id = ${selectedMatchId}
      RETURNING id, stagione_id, TO_CHAR(data, 'YYYY-MM-DD') as data, time, tipologia, formazione_bianchi, formazione_neri, stato
    `;
  }
  return sanitizeMatch(result[0]);
}

export async function deleteMatch(matchId: string) {
  await sql`DELETE FROM partite WHERE id = ${matchId}`;
  return true;
}

export async function getMatchPlayersAdmin(partitaId: string) {
  const players = await sql`
    SELECT pg.squadra, pg.posizione, pg.giocatore_id, g.id as g_id, g.nickname, g.avatar_url, g.avatar_url_w, g.avatar_url_b
    FROM partite_giocatori pg
    JOIN giocatori g ON pg.giocatore_id = g.id
    WHERE pg.partita_id = ${partitaId}
    ORDER BY pg.squadra ASC, pg.posizione ASC
  `;
  return players.map((p) => ({
    ...p,
    giocatori: {
      id: p.g_id,
      nickname: p.nickname,
      avatar_url: p.avatar_url,
      avatar_url_w: p.avatar_url_w,
      avatar_url_b: p.avatar_url_b,
    },
  }));
}

export async function saveMatchPlayers(partitaId: string, matchPlayers: any[]) {
  await sql`DELETE FROM partite_giocatori WHERE partita_id = ${partitaId}`;

  for (const item of matchPlayers) {
    await sql`
      INSERT INTO partite_giocatori (partita_id, giocatore_id, squadra, posizione)
      VALUES (${partitaId}, ${item.giocatore_id}, ${item.squadra}, ${Number(item.posizione) || 1})
    `;
  }
  return true;
}

// ==========================================
// SEZIONE EVENTI PARTITA (CRONACA / TIMELINE)
// ==========================================

export async function getMatchEventsAdmin(partitaId: string) {
  const events = await sql`
    SELECT pe.id, pe.partita_id, pe.orario, pe.squadra, pe.giocatore_id, pe.assist_man_id, pe.is_autogol,
           TO_CHAR(pe.timestamp_reale, 'YYYY-MM-DD HH24:MI:SS') as timestamp_reale,
           g.nickname as marcatore_nickname, 
           am.nickname as assist_nickname
    FROM partita_eventi pe
    JOIN giocatori g ON pe.giocatore_id = g.id
    LEFT JOIN giocatori am ON pe.assist_man_id = am.id
    WHERE pe.partita_id = ${partitaId}
    ORDER BY pe.orario ASC
  `;

  return events.map((ev: any) => ({
    ...ev,
    timestamp_reale: ev.timestamp_reale || '0001-01-01 00:00:00',
  }));
}

export async function saveMatchEvents(partitaId: string, events: any[]) {
  await sql`DELETE FROM partita_eventi WHERE partita_id = ${partitaId}`;

  for (const ev of events) {
    const timestampReale = ev.timestamp_reale || ev.timestamp || null;

    if (timestampReale) {
      await sql`
        INSERT INTO partita_eventi (partita_id, orario, squadra, giocatore_id, assist_man_id, is_autogol, timestamp_reale)
        VALUES (${partitaId}, ${ev.orario}, ${ev.squadra}, ${ev.giocatore_id}, ${ev.is_autogol ? null : (ev.assist_man_id || null)}, ${Boolean(ev.is_autogol)}, ${timestampReale})
      `;
    } else {
      await sql`
        INSERT INTO partita_eventi (partita_id, orario, squadra, giocatore_id, assist_man_id, is_autogol)
        VALUES (${partitaId}, ${ev.orario}, ${ev.squadra}, ${ev.giocatore_id}, ${ev.is_autogol ? null : (ev.assist_man_id || null)}, ${Boolean(ev.is_autogol)})
      `;
    }
  }
  return true;
}

// ==========================================
// SEZIONE GESTIONE GIOCATORI
// ==========================================

export interface Giocatore {
  id: string;
  nickname: string;
  avatar_url: string;
  avatar_url_w?: string | null;
  avatar_url_b?: string | null;
}

export async function getPlayersList(): Promise<Giocatore[]> {
  const players = await sql`
    SELECT id, nickname, avatar_url, avatar_url_w, avatar_url_b 
    FROM giocatori 
    ORDER BY nickname ASC
  `;
  return players as Giocatore[];
}

export async function createPlayer(data: {
  nickname: string;
  avatar_url?: string;
  avatar_url_w?: string;
  avatar_url_b?: string;
}) {
  const defaultAvatar = '/avatars/default.jpg';

  const lastPlayer = await sql`
    SELECT id FROM giocatori 
    WHERE id LIKE 'giocatore_%' 
    ORDER BY id DESC 
    LIMIT 1
  `;

  let nextNumber = 1;
  if (lastPlayer.length > 0) {
    const lastId = lastPlayer[0].id;
    const parts = lastId.split('_');
    if (parts[1]) {
      nextNumber = parseInt(parts[1], 10) + 1;
    }
  }

  const newId = `giocatore_${String(nextNumber).padStart(4, '0')}`;

  const result = await sql`
    INSERT INTO giocatori (id, nickname, avatar_url, avatar_url_w, avatar_url_b)
    VALUES (
      ${newId},
      ${data.nickname}, 
      ${data.avatar_url || defaultAvatar}, 
      ${data.avatar_url_w || null}, 
      ${data.avatar_url_b || null}
    )
    RETURNING id, nickname, avatar_url, avatar_url_w, avatar_url_b
  `;
  return result[0] as Giocatore;
}

export async function updatePlayer(
  id: string,
  data: {
    nickname: string;
    avatar_url?: string;
    avatar_url_w?: string;
    avatar_url_b?: string;
  }
) {
  const defaultAvatar = '/avatars/default.jpg';

  const result = await sql`
    UPDATE giocatori
    SET 
      nickname = ${data.nickname},
      avatar_url = ${data.avatar_url || defaultAvatar},
      avatar_url_w = ${data.avatar_url_w || null},
      avatar_url_b = ${data.avatar_url_b || null}
    WHERE id = ${id}
    RETURNING id, nickname, avatar_url, avatar_url_w, avatar_url_b
  `;
  return result[0] as Giocatore;
}

export async function getLatestPlayedSeasonId(): Promise<string | null> {
  const result = await sql`
    SELECT stagione_id FROM partite 
    WHERE stato = 'giocata' 
    ORDER BY data DESC, time DESC 
    LIMIT 1
  `;

  if (result.length > 0 && result[0].stagione_id) {
    return result[0].stagione_id;
  }
  return null;
}

// ==========================================
// SEZIONE TABELLA statistiche_personali
// ==========================================

export type PersonalStatFilterTeam = 'tutto' | 'bianchi' | 'neri';

export async function refreshPersonalStatsForSeason(stagioneId: string): Promise<boolean> {
  if (!stagioneId) return false;

  await sql`
    DELETE FROM statistiche_personali
    WHERE stagione_id = ${stagioneId}
  `;

  await sql`
    INSERT INTO statistiche_personali (
      giocatore_id,
      stagione_id,
      presenze,
      gol,
      assist,
      autogol,
      presenze_bianchi,
      presenze_neri,
      gol_bianchi,
      gol_neri,
      assist_bianchi,
      assist_neri,
      autogol_bianchi,
      autogol_neri,
      aggiornato_il
    )
    WITH partite_giocate AS (
      SELECT id AS partita_id
      FROM partite
      WHERE stagione_id = ${stagioneId}
        AND stato = 'giocata'
    ),
    presenze_agg AS (
      SELECT
        pg.giocatore_id,
        COUNT(*)::integer AS presenze,
        COUNT(*) FILTER (WHERE pg.squadra = 'bianchi')::integer AS presenze_bianchi,
        COUNT(*) FILTER (WHERE pg.squadra = 'neri')::integer AS presenze_neri
      FROM partite_giocatori pg
      JOIN partite_giocate p ON p.partita_id = pg.partita_id
      GROUP BY pg.giocatore_id
    ),
    gol_agg AS (
      SELECT
        pe.giocatore_id,
        COUNT(*)::integer AS gol,
        COUNT(*) FILTER (WHERE pe.squadra = 'bianchi')::integer AS gol_bianchi,
        COUNT(*) FILTER (WHERE pe.squadra = 'neri')::integer AS gol_neri
      FROM partita_eventi pe
      JOIN partite_giocate p ON p.partita_id = pe.partita_id
      WHERE COALESCE(pe.is_autogol, false) = false
      GROUP BY pe.giocatore_id
    ),
    autogol_agg AS (
      SELECT
        pe.giocatore_id,
        COUNT(*)::integer AS autogol,
        COUNT(*) FILTER (WHERE pe.squadra = 'bianchi')::integer AS autogol_bianchi,
        COUNT(*) FILTER (WHERE pe.squadra = 'neri')::integer AS autogol_neri
      FROM partita_eventi pe
      JOIN partite_giocate p ON p.partita_id = pe.partita_id
      WHERE pe.is_autogol = true
      GROUP BY pe.giocatore_id
    ),
    assist_agg AS (
      SELECT
        pe.assist_man_id AS giocatore_id,
        COUNT(*)::integer AS assist,
        COUNT(*) FILTER (WHERE pe.squadra = 'bianchi')::integer AS assist_bianchi,
        COUNT(*) FILTER (WHERE pe.squadra = 'neri')::integer AS assist_neri
      FROM partita_eventi pe
      JOIN partite_giocate p ON p.partita_id = pe.partita_id
      WHERE pe.assist_man_id IS NOT NULL
      GROUP BY pe.assist_man_id
    ),
    giocatori_coinvolti AS (
      SELECT giocatore_id FROM presenze_agg
      UNION
      SELECT giocatore_id FROM gol_agg
      UNION
      SELECT giocatore_id FROM autogol_agg
      UNION
      SELECT giocatore_id FROM assist_agg
    )
    SELECT
      gc.giocatore_id,
      ${stagioneId} AS stagione_id,
      COALESCE(pr.presenze, 0) AS presenze,
      COALESCE(g.gol, 0) AS gol,
      COALESCE(a.assist, 0) AS assist,
      COALESCE(ag.autogol, 0) AS autogol,
      COALESCE(pr.presenze_bianchi, 0) AS presenze_bianchi,
      COALESCE(pr.presenze_neri, 0) AS presenze_neri,
      COALESCE(g.gol_bianchi, 0) AS gol_bianchi,
      COALESCE(g.gol_neri, 0) AS gol_neri,
      COALESCE(a.assist_bianchi, 0) AS assist_bianchi,
      COALESCE(a.assist_neri, 0) AS assist_neri,
      COALESCE(ag.autogol_bianchi, 0) AS autogol_bianchi,
      COALESCE(ag.autogol_neri, 0) AS autogol_neri,
      CURRENT_TIMESTAMP AS aggiornato_il
    FROM giocatori_coinvolti gc
    LEFT JOIN presenze_agg pr ON pr.giocatore_id = gc.giocatore_id
    LEFT JOIN gol_agg g ON g.giocatore_id = gc.giocatore_id
    LEFT JOIN assist_agg a ON a.giocatore_id = gc.giocatore_id
    LEFT JOIN autogol_agg ag ON ag.giocatore_id = gc.giocatore_id
  `;

  return true;
}

export async function getStatisticsRankingFromTable(
  stagioneId: string | null,
  tipo: 'gol' | 'assist' | 'autogol' | 'presenze',
  filtroSquadra: PersonalStatFilterTeam = 'tutto'
): Promise<{ id: string; nickname: string; avatar_url: string; valore: number }[]> {
  const defaultAvatar = '/avatars/default.jpg';
  const colSuffix =
    filtroSquadra === 'bianchi' ? '_bianchi' : filtroSquadra === 'neri' ? '_neri' : '';
  const targetCol = `${tipo}${colSuffix}`;

  const isAllSeasons = !stagioneId || stagioneId === 'all';

  const rows = isAllSeasons
    ? await sql`
        SELECT
          g.id,
          g.nickname,
          g.avatar_url,
          g.avatar_url_w,
          g.avatar_url_b,
          COALESCE(SUM(sp.gol), 0)::integer AS gol,
          COALESCE(SUM(sp.assist), 0)::integer AS assist,
          COALESCE(SUM(sp.autogol), 0)::integer AS autogol,
          COALESCE(SUM(sp.presenze), 0)::integer AS presenze,
          COALESCE(SUM(sp.gol_bianchi), 0)::integer AS gol_bianchi,
          COALESCE(SUM(sp.assist_bianchi), 0)::integer AS assist_bianchi,
          COALESCE(SUM(sp.autogol_bianchi), 0)::integer AS autogol_bianchi,
          COALESCE(SUM(sp.presenze_bianchi), 0)::integer AS presenze_bianchi,
          COALESCE(SUM(sp.gol_neri), 0)::integer AS gol_neri,
          COALESCE(SUM(sp.assist_neri), 0)::integer AS assist_neri,
          COALESCE(SUM(sp.autogol_neri), 0)::integer AS autogol_neri,
          COALESCE(SUM(sp.presenze_neri), 0)::integer AS presenze_neri
        FROM statistiche_personali sp
        JOIN giocatori g ON g.id = sp.giocatore_id
        GROUP BY g.id, g.nickname, g.avatar_url, g.avatar_url_w, g.avatar_url_b
      `
    : await sql`
        SELECT
          g.id,
          g.nickname,
          g.avatar_url,
          g.avatar_url_w,
          g.avatar_url_b,
          COALESCE(sp.gol, 0)::integer AS gol,
          COALESCE(sp.assist, 0)::integer AS assist,
          COALESCE(sp.autogol, 0)::integer AS autogol,
          COALESCE(sp.presenze, 0)::integer AS presenze,
          COALESCE(sp.gol_bianchi, 0)::integer AS gol_bianchi,
          COALESCE(sp.assist_bianchi, 0)::integer AS assist_bianchi,
          COALESCE(sp.autogol_bianchi, 0)::integer AS autogol_bianchi,
          COALESCE(sp.presenze_bianchi, 0)::integer AS presenze_bianchi,
          COALESCE(sp.gol_neri, 0)::integer AS gol_neri,
          COALESCE(sp.assist_neri, 0)::integer AS assist_neri,
          COALESCE(sp.autogol_neri, 0)::integer AS autogol_neri,
          COALESCE(sp.presenze_neri, 0)::integer AS presenze_neri
        FROM statistiche_personali sp
        JOIN giocatori g ON g.id = sp.giocatore_id
        WHERE sp.stagione_id = ${stagioneId}
      `;

  return rows
    .map((r: any) => {
      let avatarPath = r.avatar_url;
      if (filtroSquadra === 'bianchi' && r.avatar_url_w) {
        avatarPath = r.avatar_url_w;
      } else if (filtroSquadra === 'neri' && r.avatar_url_b) {
        avatarPath = r.avatar_url_b;
      }

      return {
        id: r.id,
        nickname: r.nickname || 'Giocatore',
        avatar_url: avatarPath || defaultAvatar,
        valore: Number(r[targetCol] ?? 0),
      };
    })
    .filter((item) => item.valore > 0)
    .sort((a, b) => {
      if (b.valore !== a.valore) {
        return b.valore - a.valore;
      }
      return a.nickname.localeCompare(b.nickname);
    });
}

export type PlayerMetricKey = 'gol' | 'assist' | 'autogol' | 'presenze';
export type PlayerScopeKey = 'bianchi' | 'totale' | 'neri';

export interface MetricBreakdownRank {
  bianchi: number;
  totale: number;
  neri: number;
  rankBianchi: number | null;
  rankTotale: number | null;
  rankNeri: number | null;
}

export interface PlayerDetailedStatsResponse {
  giocatore: {
    id: string;
    nickname: string;
    avatar_url: string;
    avatar_url_w?: string | null;
    avatar_url_b?: string | null;
  };
  gol: MetricBreakdownRank;
  assist: MetricBreakdownRank;
  autogol: MetricBreakdownRank;
  presenze: MetricBreakdownRank;
}

function computeDenseOrCompetitionRank(
  rows: { giocatore_id: string; value: number }[],
  targetPlayerId: string
): number | null {
  const targetEntry = rows.find((r) => r.giocatore_id === targetPlayerId);
  if (!targetEntry || targetEntry.value <= 0) {
    return null;
  }

  const sorted = [...rows]
    .filter((r) => r.value > 0)
    .sort((a, b) => b.value - a.value);

  let currentRank = 0;
  let lastValue: number | null = null;

  for (const item of sorted) {
    if (item.value !== lastValue) {
      currentRank++;
      lastValue = item.value;
    }
    if (item.giocatore_id === targetPlayerId) {
      return currentRank;
    }
  }

  return null;
}

export async function getPlayerDetailedStatsFromTable(
  giocatoreId: string,
  stagioneId?: string | null
): Promise<PlayerDetailedStatsResponse | null> {
  if (!giocatoreId) return null;

  const defaultAvatar = '/avatars/default.jpg';

  const playerRows = await sql`
    SELECT id, nickname, avatar_url, avatar_url_w, avatar_url_b
    FROM giocatori
    WHERE id = ${giocatoreId}
    LIMIT 1
  `;

  if (playerRows.length === 0) return null;
  const player = playerRows[0];

  const isAllSeasons = !stagioneId || stagioneId === 'all';

  const seasonRows = isAllSeasons
    ? await sql`
        SELECT
          giocatore_id,
          COALESCE(SUM(gol), 0)::integer AS gol_totale,
          COALESCE(SUM(gol_bianchi), 0)::integer AS gol_bianchi,
          COALESCE(SUM(gol_neri), 0)::integer AS gol_neri,
          COALESCE(SUM(assist), 0)::integer AS assist_totale,
          COALESCE(SUM(assist_bianchi), 0)::integer AS assist_bianchi,
          COALESCE(SUM(assist_neri), 0)::integer AS assist_neri,
          COALESCE(SUM(autogol), 0)::integer AS autogol_totale,
          COALESCE(SUM(autogol_bianchi), 0)::integer AS autogol_bianchi,
          COALESCE(SUM(autogol_neri), 0)::integer AS autogol_neri,
          COALESCE(SUM(presenze), 0)::integer AS presenze_totale,
          COALESCE(SUM(presenze_bianchi), 0)::integer AS presenze_bianchi,
          COALESCE(SUM(presenze_neri), 0)::integer AS presenze_neri
        FROM statistiche_personali
        GROUP BY giocatore_id
      `
    : await sql`
        SELECT
          giocatore_id,
          COALESCE(gol, 0)::integer AS gol_totale,
          COALESCE(gol_bianchi, 0)::integer AS gol_bianchi,
          COALESCE(gol_neri, 0)::integer AS gol_neri,
          COALESCE(assist, 0)::integer AS assist_totale,
          COALESCE(assist_bianchi, 0)::integer AS assist_bianchi,
          COALESCE(assist_neri, 0)::integer AS assist_neri,
          COALESCE(autogol, 0)::integer AS autogol_totale,
          COALESCE(autogol_bianchi, 0)::integer AS autogol_bianchi,
          COALESCE(autogol_neri, 0)::integer AS autogol_neri,
          COALESCE(presenze, 0)::integer AS presenze_totale,
          COALESCE(presenze_bianchi, 0)::integer AS presenze_bianchi,
          COALESCE(presenze_neri, 0)::integer AS presenze_neri
        FROM statistiche_personali
        WHERE stagione_id = ${stagioneId}
      `;

  const currentRow = seasonRows.find((r: any) => r.giocatore_id === giocatoreId);

  const buildMetric = (metric: PlayerMetricKey): MetricBreakdownRank => {
    const bianchi = Number(currentRow?.[`${metric}_bianchi`] ?? 0);
    const totale = Number(currentRow?.[`${metric}_totale`] ?? 0);
    const neri = Number(currentRow?.[`${metric}_neri`] ?? 0);

    const listBianchi = seasonRows.map((r: any) => ({
      giocatore_id: r.giocatore_id,
      value: Number(r[`${metric}_bianchi`] ?? 0),
    }));
    const listTotale = seasonRows.map((r: any) => ({
      giocatore_id: r.giocatore_id,
      value: Number(r[`${metric}_totale`] ?? 0),
    }));
    const listNeri = seasonRows.map((r: any) => ({
      giocatore_id: r.giocatore_id,
      value: Number(r[`${metric}_neri`] ?? 0),
    }));

    return {
      bianchi,
      totale,
      neri,
      rankBianchi: computeDenseOrCompetitionRank(listBianchi, giocatoreId),
      rankTotale: computeDenseOrCompetitionRank(listTotale, giocatoreId),
      rankNeri: computeDenseOrCompetitionRank(listNeri, giocatoreId),
    };
  };

  return {
    giocatore: {
      id: player.id,
      nickname: player.nickname || 'Giocatore',
      avatar_url: player.avatar_url || defaultAvatar,
      avatar_url_w: player.avatar_url_w,
      avatar_url_b: player.avatar_url_b,
    },
    gol: buildMetric('gol'),
    assist: buildMetric('assist'),
    autogol: buildMetric('autogol'),
    presenze: buildMetric('presenze'),
  };
}

// ==========================================
// FUNZIONI NON PIÙ RICHIAMATE [*] (IN ATTESA DI EVENTUALE RIMOZIONE)
// ==========================================

/*
// [*] getActiveSeasonsList
export async function getActiveSeasonsList() {
  const seasons = await sql`
    SELECT DISTINCT s.id, s.nome 
    FROM stagioni s
    JOIN partite p ON p.stagione_id = s.id
    WHERE p.stato IN ('programmata', 'giocata')
    ORDER BY s.nome DESC
  `;
  return seasons as Stagione[];
}

// [*] getPlayerStats
export async function getPlayerStats(giocatoreId: string, stagioneId?: string | null, filtroSquadra?: string) {
  let partitaIds: string[] = [];

  if (stagioneId) {
    const partite = await sql`
      SELECT id FROM partite 
      WHERE stato = 'giocata' AND stagione_id = ${stagioneId}
    `;
    partitaIds = partite.map((p) => p.id);
  } else {
    const partite = await sql`
      SELECT id FROM partite 
      WHERE stato = 'giocata'
    `;
    partitaIds = partite.map((p) => p.id);
  }

  if (partitaIds.length === 0) {
    return { gol: 0, assist: 0, presenze: 0 };
  }

  let matchPlayers;
  if (filtroSquadra && filtroSquadra !== 'tutto') {
    matchPlayers = await sql`
      SELECT squadra 
      FROM partite_giocatori 
      WHERE giocatore_id = ${giocatoreId} 
        AND partita_id = ANY(${partitaIds}) 
        AND squadra = ${filtroSquadra}
    `;
  } else {
    matchPlayers = await sql`
      SELECT squadra 
      FROM partite_giocatori 
      WHERE giocatore_id = ${giocatoreId} 
        AND partita_id = ANY(${partitaIds})
    `;
  }

  const presenze = matchPlayers ? matchPlayers.length : 0;

  const golEvents = await sql`
    SELECT squadra FROM partita_eventi 
    WHERE giocatore_id = ${giocatoreId} AND partita_id = ANY(${partitaIds}) AND (is_autogol IS NOT TRUE)
  `;
  const assistEvents = await sql`
    SELECT squadra FROM partita_eventi 
    WHERE assist_man_id = ${giocatoreId} AND partita_id = ANY(${partitaIds})
  `;

  let gol = 0;
  let assist = 0;

  if (filtroSquadra && filtroSquadra !== 'tutto') {
    gol = golEvents.filter((e) => e.squadra === filtroSquadra).length;
    assist = assistEvents.filter((e) => e.squadra === filtroSquadra).length;
  } else {
    gol = golEvents.length;
    assist = assistEvents.length;
  }

  return { gol, assist, presenze };
}

// [*] refreshAllPersonalStats
export async function refreshAllPersonalStats(): Promise<boolean> {
  const seasons = await sql`SELECT id FROM stagioni`;
  for (const s of seasons) {
    await refreshPersonalStatsForSeason(s.id);
  }
  return true;
}

// [*] getPersonalStatsFromTable
export async function getPersonalStatsFromTable(
  giocatoreId: string,
  stagioneId?: string | null,
  filtroSquadra: PersonalStatFilterTeam = 'tutto'
): Promise<{ gol: number; assist: number; autogol: number; presenze: number }> {
  const colSuffix =
    filtroSquadra === 'bianchi' ? '_bianchi' : filtroSquadra === 'neri' ? '_neri' : '';

  const golCol = `gol${colSuffix}`;
  const assistCol = `assist${colSuffix}`;
  const autogolCol = `autogol${colSuffix}`;
  const presenzeCol = `presenze${colSuffix}`;

  if (stagioneId) {
    const rows = await sql`
      SELECT
        COALESCE(gol, 0)::integer AS gol,
        COALESCE(assist, 0)::integer AS assist,
        COALESCE(autogol, 0)::integer AS autogol,
        COALESCE(presenze, 0)::integer AS presenze,
        COALESCE(gol_bianchi, 0)::integer AS gol_bianchi,
        COALESCE(assist_bianchi, 0)::integer AS assist_bianchi,
        COALESCE(autogol_bianchi, 0)::integer AS autogol_bianchi,
        COALESCE(presenze_bianchi, 0)::integer AS presenze_bianchi,
        COALESCE(gol_neri, 0)::integer AS gol_neri,
        COALESCE(assist_neri, 0)::integer AS assist_neri,
        COALESCE(autogol_neri, 0)::integer AS autogol_neri,
        COALESCE(presenze_neri, 0)::integer AS presenze_neri
      FROM statistiche_personali
      WHERE giocatore_id = ${giocatoreId}
        AND stagione_id = ${stagioneId}
      LIMIT 1
    `;
    const r = rows[0];
    if (!r) {
      return { gol: 0, assist: 0, autogol: 0, presenze: 0 };
    }
    return {
      gol: Number(r[golCol] ?? 0),
      assist: Number(r[assistCol] ?? 0),
      autogol: Number(r[autogolCol] ?? 0),
      presenze: Number(r[presenzeCol] ?? 0),
    };
  }

  const totalRows = await sql`
    SELECT
      COALESCE(SUM(gol), 0)::integer AS gol,
      COALESCE(SUM(assist), 0)::integer AS assist,
      COALESCE(SUM(autogol), 0)::integer AS autogol,
      COALESCE(SUM(presenze), 0)::integer AS presenze,
      COALESCE(SUM(gol_bianchi), 0)::integer AS gol_bianchi,
      COALESCE(SUM(assist_bianchi), 0)::integer AS assist_bianchi,
      COALESCE(SUM(autogol_bianchi), 0)::integer AS autogol_bianchi,
      COALESCE(SUM(presenze_bianchi), 0)::integer AS presenze_bianchi,
      COALESCE(SUM(gol_neri), 0)::integer AS gol_neri,
      COALESCE(SUM(assist_neri), 0)::integer AS assist_neri,
      COALESCE(SUM(autogol_neri), 0)::integer AS autogol_neri,
      COALESCE(SUM(presenze_neri), 0)::integer AS presenze_neri
    FROM statistiche_personali
    WHERE giocatore_id = ${giocatoreId}
  `;
  const r = totalRows[0];

  return {
    gol: Number(r?.[golCol] ?? 0),
    assist: Number(r?.[assistCol] ?? 0),
    autogol: Number(r?.[autogolCol] ?? 0),
    presenze: Number(r?.[presenzeCol] ?? 0),
  };
}
*/