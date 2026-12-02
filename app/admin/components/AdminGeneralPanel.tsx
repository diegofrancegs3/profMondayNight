// app/admin/components/AdminGeneralPanel.tsx
'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Save, Plus, Trash2, Calendar, Users, Shield, LogOut, RefreshCw } from 'lucide-react';
import { FORMATIONS, getFormationsForType } from '@/public/lib/formations';

interface Stagione {
  id: string;
  nome: string;
}

interface Partita {
  id: string;
  stagione_id: string;
  data: string;
  time?: string;
  tipologia: string;
  formazione_bianchi: string;
  formazione_neri: string;
  stato: string;
}

interface AdminGeneralPanelProps {
  stagioni: Stagione[];
  selectedStagioneId: string;
  isCreatingStagione: boolean;
  nuovaStagioneNome: string;
  partite: Partita[];
  selectedMatchId: string | 'new' | null;
  matchForm: Omit<Partita, 'id'>;
  hasMatchPlayers: boolean;
  hasMatchEvents: boolean;
  onLogout: () => void;
  onStagioneSelectChange: (value: string) => void;
  onNuovaStagioneNomeChange: (value: string) => void;
  onCreateStagione: () => void;
  onSelectMatch: (matchId: string) => void;
  onStartNewMatch: () => void;
  onMatchFormChange: (updatedForm: Omit<Partita, 'id'>) => void;
  onTipologiaChange: (newTipologia: string) => void;
  onSaveMatch: () => Promise<void> | void;
  onDeleteMatch: () => Promise<void> | void;
  onRefreshAllStats?: () => Promise<void> | void;
}

export default function AdminGeneralPanel({
  stagioni,
  selectedStagioneId,
  isCreatingStagione,
  nuovaStagioneNome,
  partite,
  selectedMatchId,
  matchForm,
  hasMatchPlayers,
  hasMatchEvents,
  onLogout,
  onStagioneSelectChange,
  onNuovaStagioneNomeChange,
  onCreateStagione,
  onSelectMatch,
  onStartNewMatch,
  onMatchFormChange,
  onTipologiaChange,
  onSaveMatch,
  onDeleteMatch,
  onRefreshAllStats,
}: AdminGeneralPanelProps) {
  const [isRefreshingStats, setIsRefreshingStats] = useState(false);

  const filteredPartite = partite.filter((p) => p.stagione_id === selectedStagioneId);
  const availableFormations = getFormationsForType(matchForm.tipologia);
  const canDeleteMatch =
    selectedMatchId !== null &&
    selectedMatchId !== 'new' &&
    matchForm.stato === 'tbd' &&
    !hasMatchPlayers &&
    !hasMatchEvents;

  function formatDate(dateStr?: string, timeStr?: string) {
    if (!dateStr) return '';
    const dateObj = new Date(`${dateStr}T${timeStr || '00:00'}`);
    if (!isNaN(dateObj.getTime())) {
      return dateObj.toLocaleDateString('it-IT', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
      });
    }
    return dateStr;
  }

  async function handleClickRefreshStats() {
    if (!onRefreshAllStats || isRefreshingStats) return;
    setIsRefreshingStats(true);
    try {
      await onRefreshAllStats();
    } finally {
      setIsRefreshingStats(false);
    }
  }

  return (
    <>
      <div className="flex items-center justify-between bg-slate-900 text-white p-3 rounded-xl shadow-xs">
        <div className="flex items-center gap-2">
          <Shield size={18} className="text-emerald-400" />
          <h1 className="font-bold text-sm tracking-wide">Pannello Admin Partite</h1>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white p-1.5 rounded-lg transition-colors flex items-center gap-1 text-[11px]"
          title="Disconnetti"
        >
          <LogOut size={14} /> Esci
        </button>
      </div>

      <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-2xs space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[10px] font-semibold text-slate-500 mb-1">Stagione</label>
            <select
              value={isCreatingStagione ? 'new_season' : selectedStagioneId}
              onChange={(e) => onStagioneSelectChange(e.target.value)}
              className="w-full border border-slate-300 rounded-lg p-2 text-xs bg-white font-medium text-slate-800 focus:outline-none focus:border-slate-500"
            >
              {stagioni.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nome}
                </option>
              ))}
              <option value="new_season">+ Inserisci nuova stagione</option>
            </select>

            {isCreatingStagione && (
              <div className="flex gap-1.5 mt-2">
                <input
                  type="text"
                  placeholder="Nome nuova stagione"
                  value={nuovaStagioneNome}
                  onChange={(e) => onNuovaStagioneNomeChange(e.target.value)}
                  className="flex-1 border border-slate-300 rounded-lg px-2 py-1 text-xs focus:outline-none"
                />
                <button
                  type="button"
                  onClick={onCreateStagione}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold px-2.5 py-1 rounded-lg flex items-center gap-1 text-[11px] shrink-0"
                >
                  <Plus size={12} /> Salva
                </button>
              </div>
            )}
          </div>

          <div>
            <label className="block text-[10px] font-semibold text-slate-500 mb-1">Seleziona Partita</label>
            <select
              value={selectedMatchId === 'new' ? '' : selectedMatchId || ''}
              onChange={(e) => onSelectMatch(e.target.value)}
              className="w-full border border-slate-300 rounded-lg p-2 text-xs bg-slate-50 font-medium text-slate-800 focus:outline-none focus:border-slate-500 capitalize"
            >
              <option value="">-- Nessuna partita selezionata --</option>
              {filteredPartite.map((m) => {
                const isPlayed = m.stato === 'finita' || m.stato === 'giocata';
                const labelStato = isPlayed ? 'Giocata' : m.stato === 'tbd' ? 'TBD' : 'Programmata';
                const formattedDate = formatDate(m.data, m.time);
                const timeStr = m.time ? ` ${m.time.slice(0, 5)}` : '';

                return (
                  <option key={m.id} value={m.id}>
                    [{labelStato}] {formattedDate}{timeStr} - {m.tipologia}
                  </option>
                );
              })}
            </select>
          </div>
        </div>

        <div className="pt-1 border-t border-slate-100 flex items-center justify-between gap-2 flex-wrap">
          <Link
            href="/admin/giocatori"
            className="px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-300 flex items-center gap-1.5 transition-colors"
          >
            <Users size={14} /> Lista Giocatori
          </Link>

          <div className="flex items-center gap-2">
            {onRefreshAllStats && (
              <button
                type="button"
                onClick={handleClickRefreshStats}
                disabled={isRefreshingStats}
                className="px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-200 flex items-center gap-1.5 transition-colors disabled:opacity-60"
                title="Ricalcola tutte le statistiche personali"
              >
                <RefreshCw size={13} className={isRefreshingStats ? 'animate-spin' : ''} />
                {isRefreshingStats ? 'Aggiornamento...' : 'Refresh Statistiche'}
              </button>
            )}

            <button
              type="button"
              onClick={onStartNewMatch}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors ${
                selectedMatchId === 'new'
                  ? 'bg-blue-700 text-white'
                  : 'bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200'
              }`}
            >
              <Plus size={14} /> Crea Nuova Partita
            </button>
          </div>
        </div>
      </div>

      {selectedMatchId && (
        <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-2xs space-y-3">
          <div className="flex items-center justify-between border-b pb-1.5">
            <span className="font-bold text-slate-900 flex items-center gap-1.5">
              <Calendar size={14} className="text-blue-500" />
              <span>Dettagli Partita {selectedMatchId === 'new' ? '(Nuova)' : ''}</span>
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Stato Partita</label>
              <select
                value={matchForm.stato}
                onChange={(e) => onMatchFormChange({ ...matchForm, stato: e.target.value })}
                className="w-full border border-slate-300 rounded-lg p-1.5 text-xs bg-white"
              >
                <option value="programmata">Programmata</option>
                <option value="giocata">Giocata</option>
                <option value="tbd">Tbd</option>
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Tipologia</label>
              <select
                value={matchForm.tipologia}
                onChange={(e) => onTipologiaChange(e.target.value)}
                className="w-full border border-slate-300 rounded-lg p-1.5 text-xs bg-white"
              >
                {Object.keys(FORMATIONS).map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Data</label>
              <input
                type="date"
                value={matchForm.data}
                onChange={(e) => onMatchFormChange({ ...matchForm, data: e.target.value })}
                className="w-full border border-slate-300 rounded-lg p-1.5 text-xs"
              />
            </div>

            <div>
              <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Ora</label>
              <input
                type="time"
                value={matchForm.time}
                onChange={(e) => onMatchFormChange({ ...matchForm, time: e.target.value })}
                className="w-full border border-slate-300 rounded-lg p-1.5 text-xs"
              />
            </div>

            <div>
              <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Modulo Bianchi</label>
              <select
                value={matchForm.formazione_bianchi}
                onChange={(e) => onMatchFormChange({ ...matchForm, formazione_bianchi: e.target.value })}
                className="w-full border border-slate-300 rounded-lg p-1.5 text-xs bg-white font-semibold text-slate-800"
              >
                {availableFormations.map((fmt) => (
                  <option key={`white-${fmt}`} value={fmt}>
                    {fmt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Modulo Neri</label>
              <select
                value={matchForm.formazione_neri}
                onChange={(e) => onMatchFormChange({ ...matchForm, formazione_neri: e.target.value })}
                className="w-full border border-slate-300 rounded-lg p-1.5 text-xs bg-white font-semibold text-slate-800"
              >
                {availableFormations.map((fmt) => (
                  <option key={`black-${fmt}`} value={fmt}>
                    {fmt}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={onSaveMatch}
              className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2 rounded-lg flex items-center justify-center gap-1.5 transition-colors shadow-xs"
            >
              <Save size={15} />
              {selectedMatchId === 'new' ? 'Crea Partita' : 'Salva Modifiche'}
            </button>

            {selectedMatchId !== 'new' && (
              <button
                type="button"
                onClick={onDeleteMatch}
                disabled={!canDeleteMatch}
                className={`px-3 py-2 rounded-lg font-bold flex items-center gap-1.5 transition-colors shadow-xs ${
                  canDeleteMatch
                    ? 'bg-red-600 hover:bg-red-700 text-white cursor-pointer'
                    : 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed opacity-60'
                }`}
              >
                <Trash2 size={15} />
                Elimina
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );
}