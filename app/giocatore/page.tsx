// app/giocatore/page.tsx
'use client';

export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const fetchCache = 'force-no-store';

import { useState, useEffect } from 'react';
import {
  getPlayersList,
  getSeasonsList,
  getLatestPlayedSeasonId,
  getPlayerDetailedStatsFromTable,
  Giocatore,
  Stagione,
  PlayerDetailedStatsResponse,
  MetricBreakdownRank,
  PlayerMetricKey,
} from '@/app/actions/matches';
import { User, Calendar, Goal, Award, AlertCircle, Footprints } from 'lucide-react';

function formatRankBadge(
  rank: number | null,
  metric: PlayerMetricKey
): { text: string; tier: 'top1' | 'top2' | 'top3' | 'normal' | 'none' } {
  if (!rank) {
    return { text: '—', tier: 'none' };
  }

  if (rank === 1 && metric === 'gol') {
    return {
      text: '👑 Capocannoniere',
      tier: 'top1',
    };
  }

  if (rank === 1) {
    return { text: '🥇 1°', tier: 'top1' };
  }
  if (rank === 2) {
    return { text: '🥈 2°', tier: 'top2' };
  }
  if (rank === 3) {
    return { text: '🥉 3°', tier: 'top3' };
  }

  return { text: `${rank}°`, tier: 'normal' };
}

function getRankStyleClass(tier: 'top1' | 'top2' | 'top3' | 'normal' | 'none', isCenter = false): string {
  if (tier === 'none') {
    return isCenter
      ? 'bg-white/70 text-slate-400 border border-slate-200'
      : 'bg-slate-100 text-slate-400 border border-slate-200/70';
  }
  if (tier === 'top1') {
    return 'bg-amber-100 text-amber-950 border border-amber-300 font-extrabold shadow-2xs';
  }
  if (tier === 'top2') {
    return 'bg-slate-200/90 text-slate-900 border border-slate-300 font-bold';
  }
  if (tier === 'top3') {
    return 'bg-orange-100/90 text-orange-900 border border-orange-200 font-bold';
  }
  return isCenter
    ? 'bg-white/85 text-slate-600 border border-slate-200 font-semibold'
    : 'bg-slate-100 text-slate-600 border border-slate-200 font-semibold';
}

interface MetricCardProps {
  title: string;
  metricKey: PlayerMetricKey;
  data: MetricBreakdownRank;
  icon: React.ReactNode;
  accentHeaderClass: string;
  totalBoxClass: string;
}

function MetricComparisonCard({
  title,
  metricKey,
  data,
  icon,
  accentHeaderClass,
  totalBoxClass,
}: MetricCardProps) {
  const rankW = formatRankBadge(data.rankBianchi, metricKey);
  const rankT = formatRankBadge(data.rankTotale, metricKey);
  const rankB = formatRankBadge(data.rankNeri, metricKey);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
      {/* Header metrica */}
      <div className={`px-3.5 py-2 border-b border-slate-100 flex items-center justify-between ${accentHeaderClass}`}>
        <div className="flex items-center gap-2 font-extrabold text-sm text-slate-900">
          {icon}
          <span>{title}</span>
        </div>
      </div>

      {/* Griglia 3 colonne: Sinistra Bianchi | Centro Totale | Destra Neri */}
      <div className="grid grid-cols-3 divide-x divide-slate-100 items-stretch">
        {/* SINISTRA: BIANCHI */}
        <div className="p-2.5 flex flex-col items-center justify-between text-center bg-slate-50/50">
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-600 flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-white border border-slate-300 inline-block" />
            Bianchi
          </span>

          <span className="text-xl font-black text-slate-800 my-1.5">
            {data.bianchi}
          </span>

          <span
            className={`w-full max-w-[116px] truncate text-[10px] leading-4 px-1.5 py-0.5 rounded-md ${getRankStyleClass(
              rankW.tier,
              false
            )}`}
            title={rankW.text}
          >
            {rankW.text}
          </span>
        </div>

        {/* CENTRO: TOTALE */}
        <div className={`p-2.5 flex flex-col items-center justify-between text-center ${totalBoxClass}`}>
          <span className="text-[10px] font-black uppercase tracking-wider text-slate-800">
            Totale
          </span>

          <span className="text-2xl font-black text-slate-950 my-1">
            {data.totale}
          </span>

          <span
            className={`w-full max-w-[116px] truncate text-[10px] leading-4 px-1.5 py-0.5 rounded-md ${getRankStyleClass(
              rankT.tier,
              true
            )}`}
            title={rankT.text}
          >
            {rankT.text}
          </span>
        </div>

        {/* DESTRA: NERI */}
        <div className="p-2.5 flex flex-col items-center justify-between text-center bg-slate-50/50">
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-900 flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-slate-900 inline-block" />
            Neri
          </span>

          <span className="text-xl font-black text-slate-900 my-1.5">
            {data.neri}
          </span>

          <span
            className={`w-full max-w-[116px] truncate text-[10px] leading-4 px-1.5 py-0.5 rounded-md ${getRankStyleClass(
              rankB.tier,
              false
            )}`}
            title={rankB.text}
          >
            {rankB.text}
          </span>
        </div>
      </div>
    </div>
  );
}

export default function GiocatoreStatsPage() {
  const [players, setPlayers] = useState<Giocatore[]>([]);
  const [seasons, setSeasons] = useState<Stagione[]>([]);

  const [selectedPlayerId, setSelectedPlayerId] = useState<string>('');
  const [selectedSeasonId, setSelectedSeasonId] = useState<string>('all');

  const [detailData, setDetailData] = useState<PlayerDetailedStatsResponse | null>(null);
  const [loadingInit, setLoadingInit] = useState<boolean>(true);
  const [loadingStats, setLoadingStats] = useState<boolean>(false);

  const defaultAvatar = '/avatars/default.jpg';

  useEffect(() => {
    async function initPage() {
      setLoadingInit(true);
      try {
        const [playersRes, seasonsRes, latestSeasonId] = await Promise.all([
          getPlayersList(),
          getSeasonsList(),
          getLatestPlayedSeasonId(),
        ]);

        setPlayers(playersRes || []);
        setSeasons(seasonsRes || []);

        if (playersRes && playersRes.length > 0) {
          setSelectedPlayerId(playersRes[0].id);
        }

        if (latestSeasonId && seasonsRes?.some((s) => s.id === latestSeasonId)) {
          setSelectedSeasonId(latestSeasonId);
        } else if (seasonsRes && seasonsRes.length > 0) {
          setSelectedSeasonId(seasonsRes[0].id);
        } else {
          setSelectedSeasonId('all');
        }
      } catch (err) {
        console.error('Errore inizializzazione pagina giocatore:', err);
      } finally {
        setLoadingInit(false);
      }
    }

    initPage();
  }, []);

  useEffect(() => {
    async function fetchDetailed() {
      if (!selectedPlayerId) {
        setDetailData(null);
        return;
      }

      setLoadingStats(true);
      try {
        const res = await getPlayerDetailedStatsFromTable(selectedPlayerId, selectedSeasonId);
        setDetailData(res);
      } catch (err) {
        console.error('Errore caricamento statistiche giocatore:', err);
      } finally {
        setLoadingStats(false);
      }
    }

    fetchDetailed();
  }, [selectedPlayerId, selectedSeasonId]);

  const currentSeasonLabel =
    selectedSeasonId === 'all'
      ? 'Tutte le stagioni'
      : seasons.find((s) => s.id === selectedSeasonId)?.nome || 'Stagione';

  const avatarToShow =
    detailData?.giocatore?.avatar_url ||
    players.find((p) => p.id === selectedPlayerId)?.avatar_url ||
    defaultAvatar;

  return (
    <div className="space-y-2.5 pb-3">
      {/* BARRA CONTROLLI: SELETTORE GIOCATORE + SELETTORE STAGIONE */}
      <div className="bg-white p-3 rounded-2xl border border-slate-200 shadow-xs space-y-2.5">
        <div>
          <label
            htmlFor="player-select"
            className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-1"
          >
            <User size={13} className="text-slate-600" />
            <span>Giocatore</span>
          </label>
          <select
            id="player-select"
            value={selectedPlayerId}
            onChange={(e) => setSelectedPlayerId(e.target.value)}
            disabled={loadingInit || players.length === 0}
            className="w-full px-3 py-2 text-xs font-bold text-slate-900 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-slate-400 cursor-pointer"
          >
            {loadingInit ? (
              <option value="">Caricamento giocatori...</option>
            ) : players.length === 0 ? (
              <option value="">Nessun giocatore disponibile</option>
            ) : (
              players.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nickname}
                </option>
              ))
            )}
          </select>
        </div>

        <div>
          <label
            htmlFor="season-select"
            className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-1"
          >
            <Calendar size={13} className="text-slate-600" />
            <span>Stagione</span>
          </label>
          <select
            id="season-select"
            value={selectedSeasonId}
            onChange={(e) => setSelectedSeasonId(e.target.value)}
            disabled={loadingInit}
            className="w-full px-3 py-2 text-xs font-bold text-slate-900 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-slate-400 cursor-pointer"
          >
            {seasons.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nome}
              </option>
            ))}
            <option value="all">Tutte le stagioni (Totale)</option>
          </select>
        </div>
      </div>

      {/* SCHEDA PROFILO GIOCATORE */}
      {loadingInit || loadingStats ? (
        <div className="bg-white p-8 rounded-2xl border border-slate-200 shadow-xs text-center text-xs font-semibold text-slate-400">
          Caricamento scheda giocatore...
        </div>
      ) : !detailData ? (
        <div className="bg-white p-8 rounded-2xl border border-slate-200 shadow-xs text-center text-xs font-semibold text-slate-400">
          Seleziona un giocatore per visualizzare le statistiche.
        </div>
      ) : (
        <>
          <div className="bg-white p-3 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-3.5">
            <div className="w-14 h-18 rounded-xl overflow-hidden border-2 border-slate-900 bg-slate-900 shrink-0 shadow-xs">
              <img
                src={avatarToShow}
                alt={detailData.giocatore.nickname}
                onError={(e) => {
                  (e.target as HTMLImageElement).src = defaultAvatar;
                }}
                className="w-full h-full object-cover"
              />
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <h1 className="text-base font-black text-slate-900 truncate">
                  {detailData.giocatore.nickname}
                </h1>
                <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                  {currentSeasonLabel}
                </span>
              </div>

              <div className="mt-1.5 flex flex-wrap gap-1.5 text-[10px] font-bold">
                <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200">
                  ⚽ {detailData.gol.totale} Gol
                </span>
                <span className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-800 border border-blue-200">
                  👟 {detailData.assist.totale} Assist
                </span>
                <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 border border-slate-200">
                  🏃 {detailData.presenze.totale} Pres.
                </span>
                {detailData.autogol.totale > 0 && (
                  <span className="px-2 py-0.5 rounded-md bg-red-50 text-red-800 border border-red-200">
                    🔴 {detailData.autogol.totale} Aut.
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* CONFRONTI BIANCHI | TOTALE | NERI CON POSIZIONE IN CLASSIFICA */}
          <MetricComparisonCard
            title="Gol"
            metricKey="gol"
            data={detailData.gol}
            icon={<Goal size={16} className="text-emerald-600" />}
            accentHeaderClass="bg-emerald-50/60"
            totalBoxClass="bg-emerald-50/40"
          />

          <MetricComparisonCard
            title="Assist"
            metricKey="assist"
            data={detailData.assist}
            icon={<Award size={16} className="text-blue-600" />}
            accentHeaderClass="bg-blue-50/60"
            totalBoxClass="bg-blue-50/40"
          />

          <MetricComparisonCard
            title="Presenze"
            metricKey="presenze"
            data={detailData.presenze}
            icon={<Footprints size={16} className="text-slate-700" />}
            accentHeaderClass="bg-slate-50"
            totalBoxClass="bg-slate-100/60"
          />

          <MetricComparisonCard
            title="Autogol"
            metricKey="autogol"
            data={detailData.autogol}
            icon={<AlertCircle size={16} className="text-red-600" />}
            accentHeaderClass="bg-red-50/50"
            totalBoxClass="bg-red-50/30"
          />
        </>
      )}
    </div>
  );
}