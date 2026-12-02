// app/statistiche/page.tsx
'use client';

export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const fetchCache = 'force-no-store';

import { useState, useEffect } from 'react';
import {
  getSeasonsList,
  getStatisticsData,
  getStatisticsRankingFromTable,
  getLatestPlayedSeasonId,
} from '@/app/actions/matches';
import { Trophy, Calendar, Footprints, Swords, RefreshCw } from 'lucide-react';
import PlayerModal from '../../public/lib/components/PlayerModal';

interface StatGiocatore {
  id: string;
  nickname: string;
  avatar_url: string;
  valore: number;
}

interface Stagione {
  id: string;
  nome: string;
}

interface TeamStats {
  vittorieBianchi: number;
  vittorieNeri: number;
  pareggi: number;
  totalePartite: number;
  serie: ('B' | 'N' | 'P')[];
}

type TipoClassifica = 'gol' | 'assist' | 'autogol' | 'presenze' | 'squadre';
type FiltroSquadra = 'tutto' | 'bianchi' | 'neri';

export default function StatistichePage() {
  const [tipo, setTipo] = useState<TipoClassifica>('gol');
  const [filtroSquadra, setFiltroSquadra] = useState<FiltroSquadra>('tutto');
  const [stagioneId, setStagioneId] = useState<string>('');
  const [stagioniDisponibili, setStagioniDisponibili] = useState<Stagione[]>([]);

  const [classifica, setClassifica] = useState<StatGiocatore[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  const [teamStats, setTeamStats] = useState<TeamStats>({
    vittorieBianchi: 0,
    vittorieNeri: 0,
    pareggi: 0,
    totalePartite: 0,
    serie: [],
  });

  const [selectedPlayer, setSelectedPlayer] = useState<StatGiocatore | null>(null);
  const [isPlayerModalOpen, setIsPlayerModalOpen] = useState<boolean>(false);

  // 1. Caricamento iniziale delle stagioni e selezione basata sull'ultima partita giocata
  useEffect(() => {
    async function loadSeasonsAndDefault() {
      const data = await getSeasonsList();
      if (data && data.length > 0) {
        setStagioniDisponibili(data);

        const latestPlayedSeasonId = await getLatestPlayedSeasonId();
        const targetSeason = data.find((st) => st.id === latestPlayedSeasonId);

        if (targetSeason) {
          setStagioneId(targetSeason.id);
        } else {
          setStagioneId(data[0].id);
        }
      } else {
        setStagioneId('all');
      }
    }
    loadSeasonsAndDefault();
  }, []);

  // 2. Caricamento dinamico dei dati delle statistiche al variare dei filtri
  useEffect(() => {
    async function loadData() {
      if (!stagioneId) return;

      const effectiveSeasonId = stagioneId === 'all' ? null : stagioneId;

      setLoading(true);
      if (tipo === 'squadre') {
        const res = await getStatisticsData(effectiveSeasonId, tipo, filtroSquadra);
        setClassifica([]);
        setTeamStats(res.teamStats);
      } else {
        const [ranking, teamRes] = await Promise.all([
          getStatisticsRankingFromTable(effectiveSeasonId, tipo, filtroSquadra),
          getStatisticsData(effectiveSeasonId, 'squadre', filtroSquadra),
        ]);
        setClassifica(ranking);
        setTeamStats(teamRes.teamStats);
      }
      setLoading(false);
    }

    loadData();
  }, [tipo, stagioneId, filtroSquadra]);

  const handleToggleFiltroSquadra = () => {
    setFiltroSquadra((prev) => {
      if (prev === 'tutto') return 'bianchi';
      if (prev === 'bianchi') return 'neri';
      return 'tutto';
    });
  };

  const handleOpenPlayerModal = (player: StatGiocatore) => {
    setSelectedPlayer(player);
    setIsPlayerModalOpen(true);
  };

  const getTitle = () => {
    switch (tipo) {
      case 'gol':
        return 'Classifica Gol ⚽';
      case 'assist':
        return 'Classifica Assist 👟';
      case 'autogol':
        return 'Classifica Autogol 🔴';
      case 'presenze':
        return 'Classifica Presenze 🏃';
      case 'squadre':
        return 'Sfida Squadre ⚔️';
    }
  };

  const getFiltroSquadraBadge = () => {
    switch (filtroSquadra) {
      case 'bianchi':
        return { label: 'Solo Bianchi ⚪', bg: 'bg-white text-slate-800 border-slate-300' };
      case 'neri':
        return { label: 'Solo Neri ⚫', bg: 'bg-slate-900 text-white border-slate-700' };
      default:
        return { label: 'Tutte le maglie 🌐', bg: 'bg-slate-100 text-slate-700 border-slate-200' };
    }
  };

  let currentRank = 0;
  let lastValue: number | null = null;

  const pctBianchi = teamStats.totalePartite
    ? Math.round((teamStats.vittorieBianchi / teamStats.totalePartite) * 100)
    : 0;
  const pctNeri = teamStats.totalePartite
    ? Math.round((teamStats.vittorieNeri / teamStats.totalePartite) * 100)
    : 0;

  const filtroInfo = getFiltroSquadraBadge();
  const modalSeasonId = stagioneId && stagioneId !== 'all' ? stagioneId : null;

  return (
    <div className="space-y-2 pb-3">
      {/* BARRA CONTROLLI: TIPO STATISTICA + STAGIONE */}
      <div className="bg-white p-3 rounded-2xl border border-slate-200 shadow-xs space-y-2.5">
        <div>
          <label
            htmlFor="stat-type-select"
            className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-1"
          >
            <Trophy size={13} className="text-slate-600" />
            <span>Tipo di Statistica</span>
          </label>
          <select
            id="stat-type-select"
            value={tipo}
            onChange={(e) => setTipo(e.target.value as TipoClassifica)}
            className="w-full px-3 py-2 text-xs font-bold text-slate-900 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-slate-400 cursor-pointer"
          >
            <option value="gol">Gol</option>
            <option value="assist">Assist</option>
            <option value="presenze">Presenze</option>
            <option value="autogol">Autogol</option>
            <option value="squadre">Sfida Squadre</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="stat-season-select"
            className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-1"
          >
            <Calendar size={13} className="text-slate-600" />
            <span>Stagione</span>
          </label>
          <select
            id="stat-season-select"
            value={stagioneId}
            onChange={(e) => setStagioneId(e.target.value)}
            disabled={!stagioneId}
            className="w-full px-3 py-2 text-xs font-bold text-slate-900 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-slate-400 cursor-pointer"
          >
            {!stagioneId ? (
              <option value="">Caricamento stagioni...</option>
            ) : (
              <>
                {stagioniDisponibili.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.nome}
                  </option>
                ))}
                <option value="all">Tutte le stagioni (Totale)</option>
              </>
            )}
          </select>
        </div>
      </div>

      {tipo === 'squadre' ? (
        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs space-y-4">
          <div className="flex justify-between items-center border-b border-slate-100 pb-2">
            <span className="text-slate-900 text-sm font-extrabold flex items-center gap-1.5">
              <Swords size={16} className="text-slate-700" />
              <span>Bianchi vs Neri</span>
            </span>
            <span className="text-xs font-bold text-slate-400">
              {teamStats.totalePartite} Partit{teamStats.totalePartite === 1 ? 'a' : 'e'}
            </span>
          </div>

          {loading ? (
            <div className="py-12 text-center text-xs text-slate-400 font-medium">
              Caricamento statistiche squadre...
            </div>
          ) : teamStats.totalePartite === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400 font-medium">
              Nessuna partita giocata in questa stagione.
            </div>
          ) : (
            <>
              <div className="grid grid-cols-3 items-center text-center py-2 bg-slate-50 rounded-xl border border-slate-100">
                <div className="flex flex-col items-center">
                  <span className="text-xs font-extrabold text-slate-700 uppercase">Bianchi</span>
                  <span className="text-2xl font-black text-slate-900">{teamStats.vittorieBianchi}</span>
                  <span className="text-[10px] font-semibold text-slate-400">{pctBianchi}% Vint.</span>
                </div>

                <div className="flex flex-col items-center border-x border-slate-200 px-1">
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Pareggi</span>
                  <span className="text-lg font-bold text-slate-600">{teamStats.pareggi}</span>
                </div>

                <div className="flex flex-col items-center">
                  <span className="text-xs font-extrabold text-slate-900 uppercase">Neri</span>
                  <span className="text-2xl font-black text-slate-900">{teamStats.vittorieNeri}</span>
                  <span className="text-[10px] font-semibold text-slate-400">{pctNeri}% Vint.</span>
                </div>
              </div>

              <div className="space-y-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase">Distribuzione Vittorie</span>
                <div className="w-full h-3 rounded-full overflow-hidden flex bg-slate-100 border border-slate-200">
                  <div
                    style={{ width: `${(teamStats.vittorieBianchi / teamStats.totalePartite) * 100}%` }}
                    className="bg-slate-300"
                    title="Vittorie Bianchi"
                  />
                  <div
                    style={{ width: `${(teamStats.pareggi / teamStats.totalePartite) * 100}%` }}
                    className="bg-slate-400"
                    title="Pareggi"
                  />
                  <div
                    style={{ width: `${(teamStats.vittorieNeri / teamStats.totalePartite) * 100}%` }}
                    className="bg-slate-900"
                    title="Vittorie Neri"
                  />
                </div>
              </div>

              {teamStats.serie.length > 0 && (
                <div className="pt-2 border-t border-slate-100 space-y-1.5">
                  <span className="text-[10px] font-bold text-slate-400 uppercase block">
                    Serie Risultati:
                  </span>
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                    {teamStats.serie.map((res, idx) => (
                      <span
                        key={idx}
                        className={`w-6 h-6 rounded-full text-xs font-black flex items-center justify-center shrink-0 shadow-2xs ${
                          res === 'B'
                            ? 'bg-slate-200 text-slate-800 border border-slate-300'
                            : res === 'N'
                            ? 'bg-slate-900 text-white'
                            : 'bg-slate-100 text-slate-500 border border-slate-200'
                        }`}
                        title={
                          res === 'B'
                            ? 'Vittoria Bianchi'
                            : res === 'N'
                            ? 'Vittoria Neri'
                            : 'Pareggio'
                        }
                      >
                        {res}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      ) : (
        <div className="bg-white p-2.5 rounded-xl border border-slate-200 shadow-xs space-y-2">
          <div className="flex justify-between items-center border-b border-slate-100 pb-1.5 px-0.5">
            <span className="text-slate-900 text-sm font-extrabold flex items-center gap-1.5">
              {getTitle()}
            </span>

            <button
              onClick={handleToggleFiltroSquadra}
              className={`px-2 py-0.5 rounded-full border text-[10px] font-bold flex items-center gap-1 transition-all shadow-2xs ${filtroInfo.bg}`}
              title="Clicca per cambiare filtro squadra"
            >
              <span>{filtroInfo.label}</span>
              <RefreshCw size={10} className="opacity-60" />
            </button>
          </div>

          {loading ? (
            <div className="py-12 text-center text-xs text-slate-400 font-medium">
              Caricamento classifica...
            </div>
          ) : classifica.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400 font-medium">
              Nessun dato registrato per questa combinazione di filtri.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {classifica.map((item) => {
                if (item.valore !== lastValue) {
                  currentRank++;
                  lastValue = item.valore;
                }

                const rank = currentRank;

                return (
                  <div
                    key={item.id}
                    onClick={() => handleOpenPlayerModal(item)}
                    className="flex items-center justify-between py-2 px-1 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="w-6 text-center text-xs font-extrabold shrink-0">
                        {rank === 1 && <span className="text-base">🥇</span>}
                        {rank === 2 && <span className="text-base">🥈</span>}
                        {rank === 3 && <span className="text-base">🥉</span>}
                        {rank > 3 && (
                          <span className="text-slate-400 font-bold">{rank}</span>
                        )}
                      </div>

                      <div className="w-8 h-10 rounded-md overflow-hidden bg-slate-100 border border-slate-200 shadow-2xs shrink-0 flex items-center justify-center">
                        <img
                          src={item.avatar_url}
                          alt={item.nickname}
                          className="w-full h-full object-cover"
                        />
                      </div>

                      <span className="text-xs font-bold text-slate-800 truncate max-w-[150px]">
                        {item.nickname}
                      </span>
                    </div>

                    <div className={`flex items-center gap-1 px-2.5 py-1 rounded-lg border ${tipo === 'autogol' ? 'bg-red-50 border-red-200 text-red-900' : 'bg-slate-100 border-slate-200 text-slate-900'}`}>
                      <span className="text-xs font-black">
                        {tipo === 'autogol' ? `⚽ ${item.valore}` : item.valore}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      <PlayerModal
        isOpen={isPlayerModalOpen}
        onClose={() => {
          setIsPlayerModalOpen(false);
          setSelectedPlayer(null);
        }}
        giocatore={selectedPlayer}
        stagioneId={modalSeasonId}
      />
    </div>
  );
}