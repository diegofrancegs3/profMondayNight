// app/admin/components/AdminMatchEditor.tsx
'use client';

import { Save, Plus, Trash2, Users, LayoutGrid, Clock } from 'lucide-react';
import Pitch from '@/public/lib/components/Pitch';

interface Giocatore {
  id: string;
  nickname: string;
  avatar_url?: string;
  avatar_url_w?: string;
  avatar_url_b?: string;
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

interface PartitaGiocatore {
  id?: number;
  partita_id: string;
  giocatore_id: string;
  squadra: 'bianchi' | 'neri';
  posizione: number;
  giocatori?: Giocatore;
}

interface PartitaEvento {
  id?: number;
  partita_id: string;
  orario: string; // formato "mm:ss"
  squadra: 'bianchi' | 'neri';
  giocatore_id: string; // marcatore
  assist_man_id?: string | null; // assist-man opzionale
  is_autogol?: boolean; // flag autogol
  timestamp_reale?: string; // timestamp reale dell'evento
}

interface AdminMatchEditorProps {
  selectedMatchId: string | 'new' | null;
  selectedStagioneId: string;
  matchForm: Omit<Partita, 'id'>;
  giocatori: Giocatore[];
  matchPlayers: PartitaGiocatore[];
  matchEvents: PartitaEvento[];
  onMatchPlayersChange: (players: PartitaGiocatore[]) => void;
  onMatchEventsChange: (events: PartitaEvento[]) => void;
  onSavePlayers: (players: PartitaGiocatore[]) => Promise<void> | void;
  onSaveEvents: (events: PartitaEvento[]) => Promise<void> | void;
}

export default function AdminMatchEditor({
  selectedMatchId,
  selectedStagioneId,
  matchForm,
  giocatori,
  matchPlayers,
  matchEvents,
  onMatchPlayersChange,
  onMatchEventsChange,
  onSavePlayers,
  onSaveEvents,
}: AdminMatchEditorProps) {
  if (!selectedMatchId) return null;

  const usedGiocatoriIds = new Set(matchPlayers.map((p) => p.giocatore_id));

  const whiteTeam = matchPlayers
    .filter((p) => p.squadra === 'bianchi')
    .map((p) => ({
      ...p,
      giocatore: giocatori.find((g) => g.id === p.giocatore_id),
    }));

  const blackTeam = matchPlayers
    .filter((p) => p.squadra === 'neri')
    .map((p) => ({
      ...p,
      giocatore: giocatori.find((g) => g.id === p.giocatore_id),
    }));

  function handleAddPlayerToMatch(squadra: 'bianchi' | 'neri') {
    if (selectedMatchId === 'new' || !selectedMatchId) {
      alert('Salva prima la partita per poter aggiungere i giocatori!');
      return;
    }

    const available = giocatori.find((g) => !usedGiocatoriIds.has(g.id));
    if (!available) {
      alert('Tutti i giocatori disponibili sono già stati aggiunti!');
      return;
    }

    const maxPos = matchPlayers
      .filter((p) => p.squadra === squadra)
      .reduce((max, p) => Math.max(max, p.posizione), 0);

    const newPlayer: PartitaGiocatore = {
      partita_id: selectedMatchId,
      giocatore_id: available.id,
      squadra,
      posizione: Math.min(maxPos + 1, 11),
    };

    onMatchPlayersChange([...matchPlayers, newPlayer]);
  }

  function handleUpdatePlayer(index: number, field: keyof PartitaGiocatore, value: any) {
    const updated = [...matchPlayers];
    updated[index] = { ...updated[index], [field]: value };
    onMatchPlayersChange(updated);
  }

  function handleRemovePlayer(index: number) {
    onMatchPlayersChange(matchPlayers.filter((_, i) => i !== index));
  }

  function handleAddEvent() {
    if (selectedMatchId === 'new' || !selectedMatchId) {
      alert('Salva prima la partita per poter inserire gli eventi!');
      return;
    }

    const defaultSquadra = 'bianchi';
    const firstPlayer =
      matchPlayers.find((mp) => mp.squadra === defaultSquadra)?.giocatore_id || giocatori[0]?.id || '';

    const newEvent: PartitaEvento = {
      partita_id: selectedMatchId,
      orario: '00:00',
      squadra: defaultSquadra,
      giocatore_id: firstPlayer,
      assist_man_id: null,
      is_autogol: false,
      timestamp_reale: '0001-01-01 00:00:00+00',
    };

    onMatchEventsChange([...matchEvents, newEvent]);
  }

  function handleUpdateEvent(index: number, field: keyof PartitaEvento, value: any) {
    const updated = [...matchEvents];
    updated[index] = { ...updated[index], [field]: value };
    onMatchEventsChange(updated);
  }

  function handleUpdateEventTeam(index: number, newSquadra: 'bianchi' | 'neri') {
    const updated = [...matchEvents];
    const ev = updated[index];
    const targetSquadra = ev.is_autogol ? (newSquadra === 'bianchi' ? 'neri' : 'bianchi') : newSquadra;
    const firstP = matchPlayers.find((mp) => mp.squadra === targetSquadra)?.giocatore_id || '';

    updated[index] = {
      ...ev,
      squadra: newSquadra,
      giocatore_id: firstP,
      assist_man_id: null,
    };
    onMatchEventsChange(updated);
  }

  function handleToggleAutogol(index: number) {
    const updated = [...matchEvents];
    const ev = updated[index];
    const newAutogolState = !ev.is_autogol;
    const newTargetSquadra = newAutogolState
      ? ev.squadra === 'bianchi'
        ? 'neri'
        : 'bianchi'
      : ev.squadra;
    const firstAvailablePlayer =
      matchPlayers.find((mp) => mp.squadra === newTargetSquadra)?.giocatore_id || '';

    updated[index] = {
      ...ev,
      is_autogol: newAutogolState,
      giocatore_id: firstAvailablePlayer,
      assist_man_id: newAutogolState ? null : ev.assist_man_id,
    };
    onMatchEventsChange(updated);
  }

  function handleRemoveEvent(index: number) {
    onMatchEventsChange(matchEvents.filter((_, i) => i !== index));
  }

  return (
    <>
      {selectedMatchId !== 'new' && (
        <>
          <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-2xs space-y-3">
            <div className="flex items-center justify-between border-b pb-1.5">
              <span className="font-bold text-slate-900 flex items-center gap-1.5">
                <Users size={14} className="text-emerald-600" />
                <span>Convocati (Formazioni)</span>
              </span>
              <button
                type="button"
                onClick={() => onSavePlayers(matchPlayers)}
                className="bg-slate-900 hover:bg-slate-800 text-white px-3 py-1 rounded-lg font-semibold flex items-center gap-1 text-xs"
              >
                <Save size={13} /> Salva Rosa
              </button>
            </div>

            {(['bianchi', 'neri'] as const).map((squadra) => {
              const teamPlayers = matchPlayers
                .map((p, originalIndex) => ({ ...p, originalIndex }))
                .filter((p) => p.squadra === squadra);

              const isBianchi = squadra === 'bianchi';

              return (
                <div
                  key={squadra}
                  className={`p-2.5 rounded-xl border ${
                    isBianchi ? 'bg-slate-50 border-slate-200' : 'bg-slate-900 text-white border-slate-800'
                  }`}
                >
                  <div className="flex justify-between items-center mb-2">
                    <span className="font-extrabold capitalize text-xs tracking-wide">Squadra {squadra}</span>
                    <button
                      type="button"
                      onClick={() => handleAddPlayerToMatch(squadra)}
                      className={`px-2 py-0.5 rounded text-[11px] font-bold flex items-center gap-1 ${
                        isBianchi
                          ? 'bg-slate-200 hover:bg-slate-300 text-slate-800'
                          : 'bg-slate-700 hover:bg-slate-600 text-white'
                      }`}
                    >
                      <Plus size={12} /> Aggiungi Giocatore
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    {teamPlayers.length === 0 ? (
                      <div className="text-[11px] opacity-50 italic">Nessun giocatore assegnato.</div>
                    ) : (
                      teamPlayers.map((item) => {
                        const selectableGiocatori = giocatori.filter(
                          (g) => !usedGiocatoriIds.has(g.id) || g.id === item.giocatore_id
                        );

                        return (
                          <div
                            key={item.originalIndex}
                            className={`flex items-center gap-1.5 p-1.5 rounded-lg border ${
                              isBianchi ? 'bg-white border-slate-200' : 'bg-slate-800 border-slate-700'
                            }`}
                          >
                            <select
                              value={item.giocatore_id}
                              onChange={(e) => handleUpdatePlayer(item.originalIndex, 'giocatore_id', e.target.value)}
                              className={`flex-1 rounded p-1 text-xs font-semibold ${
                                isBianchi ? 'bg-slate-50 text-slate-800' : 'bg-slate-900 text-white border-slate-700'
                              }`}
                            >
                              {selectableGiocatori.map((g) => (
                                <option key={g.id} value={g.id}>
                                  {g.nickname}
                                </option>
                              ))}
                            </select>

                            <div className="flex items-center gap-1">
                              <span className="text-[10px] opacity-70 font-medium">Pos:</span>
                              <input
                                type="number"
                                min="1"
                                max="11"
                                value={item.posizione}
                                onChange={(e) =>
                                  handleUpdatePlayer(item.originalIndex, 'posizione', parseInt(e.target.value) || 1)
                                }
                                className={`w-10 p-1 text-center rounded text-xs font-bold ${
                                  isBianchi ? 'border border-slate-200' : 'bg-slate-900 text-white border-slate-700'
                                }`}
                              />
                            </div>

                            <button
                              type="button"
                              onClick={() => handleRemovePlayer(item.originalIndex)}
                              className="p-1 text-red-500 hover:text-red-700 rounded ml-0.5"
                              title="Rimuovi giocatore"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-2xs space-y-3">
            <div className="flex items-center justify-between border-b pb-1.5 flex-nowrap gap-2">
              <span className="font-bold text-slate-900 flex items-center gap-1.5 shrink-0">
                <Clock size={14} className="text-amber-500" />
                <span>Tabellino</span>
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleAddEvent}
                  className="bg-amber-600 hover:bg-amber-700 text-white px-2 py-1 rounded-lg font-semibold flex items-center gap-1 text-[11px]"
                >
                  <Plus size={12} /> Aggiungi Gol
                </button>
                <button
                  type="button"
                  onClick={() => onSaveEvents(matchEvents)}
                  className="bg-slate-900 hover:bg-slate-800 text-white px-2.5 py-1 rounded-lg font-semibold flex items-center gap-1 text-[11px]"
                >
                  <Save size={12} /> Salva Cronaca
                </button>
              </div>
            </div>

            <div className="space-y-2">
              {matchEvents.length === 0 ? (
                <div className="text-[11px] text-slate-400 italic py-2 text-center">Nessun gol registrato per questa partita.</div>
              ) : (
                matchEvents.map((ev, index) => {
                  const targetSquadra = ev.is_autogol ? (ev.squadra === 'bianchi' ? 'neri' : 'bianchi') : ev.squadra;

                  const teamPlayerIds = matchPlayers
                    .filter((mp) => mp.squadra === targetSquadra)
                    .map((mp) => mp.giocatore_id);

                  const availableTeamPlayers = giocatori.filter((g) => teamPlayerIds.includes(g.id));

                  return (
                    <div key={index} className="flex flex-col gap-1.5 p-2 bg-slate-50 rounded-lg border border-slate-200">
                      {/* Prima riga evento: Minuto, Squadra, Marcatore, Assist, Autogol, Elimina */}
                      <div className="flex items-center gap-1.5">
                        <div className="flex items-center gap-1">
                          <span className="text-[10px] font-bold text-slate-500">Min:</span>
                          <input
                            type="text"
                            placeholder="00:00"
                            value={ev.orario}
                            onChange={(e) => handleUpdateEvent(index, 'orario', e.target.value)}
                            className="w-14 p-1 text-center font-mono rounded border border-slate-300 text-xs font-bold bg-white"
                          />
                        </div>

                        <select
                          value={ev.squadra}
                          onChange={(e) => handleUpdateEventTeam(index, e.target.value as 'bianchi' | 'neri')}
                          className="p-1 rounded border border-slate-300 text-xs font-bold bg-white capitalize"
                        >
                          <option value="bianchi">Bianchi</option>
                          <option value="neri">Neri</option>
                        </select>

                        <div className="flex-1">
                          <select
                            value={ev.giocatore_id}
                            onChange={(e) => handleUpdateEvent(index, 'giocatore_id', e.target.value)}
                            className="w-full p-1 rounded border border-slate-300 text-xs font-semibold bg-white"
                          >
                            {availableTeamPlayers.length === 0 ? (
                              <option value="">Nessun giocatore in rosa</option>
                            ) : (
                              availableTeamPlayers.map((g) => (
                                <option key={g.id} value={g.id}>
                                  {g.nickname} {ev.is_autogol ? '(AUT)' : ''}
                                </option>
                              ))
                            )}
                          </select>
                        </div>

                        <div className="flex-1">
                          <select
                            value={ev.assist_man_id || ''}
                            disabled={ev.is_autogol}
                            onChange={(e) => handleUpdateEvent(index, 'assist_man_id', e.target.value || null)}
                            className={`w-full p-1 rounded border border-slate-300 text-xs font-semibold bg-white text-slate-600 ${
                              ev.is_autogol ? 'opacity-40 cursor-not-allowed' : ''
                            }`}
                          >
                            <option value="">-- Nessun Assist --</option>
                            {availableTeamPlayers
                              .filter((g) => g.id !== ev.giocatore_id)
                              .map((g) => (
                                <option key={g.id} value={g.id}>
                                  {g.nickname}
                                </option>
                              ))}
                          </select>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleToggleAutogol(index)}
                          title={ev.is_autogol ? 'Autogol attivo (clicca per disattivare)' : 'Imposta come Autogol'}
                          className={`px-2 py-1 rounded text-[10px] font-bold border transition-colors shrink-0 ${
                            ev.is_autogol
                              ? 'bg-amber-100 text-amber-800 border-amber-300 shadow-2xs'
                              : 'bg-slate-100 text-slate-500 border-slate-200 hover:bg-slate-200'
                          }`}
                        >
                          {ev.is_autogol ? 'AUT' : 'Gol'}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleRemoveEvent(index)}
                          className="p-1 text-red-500 hover:text-red-700 rounded"
                          title="Elimina evento"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>

                      {/* Seconda riga evento: Timestamp Reale modificabile */}
                      <div className="flex items-center gap-1.5 pt-1 border-t border-slate-200/60">
                        <span className="text-[10px] font-semibold text-slate-500">Timestamp Reale:</span>
                        <input
                          type="text"
                          value={ev.timestamp_reale || '0001-01-01 00:00:00+00'}
                          onChange={(e) => handleUpdateEvent(index, 'timestamp_reale', e.target.value)}
                          className="flex-1 p-1 font-mono rounded border border-slate-300 text-[11px] bg-white text-slate-700"
                          placeholder="0001-01-01 00:00:00+00"
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </>
      )}

      <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-2xs space-y-3">
        <div className="flex items-center justify-between border-b pb-1.5">
          <span className="font-bold text-slate-900 flex items-center gap-1.5">
            <LayoutGrid size={14} className="text-emerald-600" />
            <span>Anteprima Campo da Gioco</span>
          </span>
        </div>

        <Pitch
          matchType={matchForm.tipologia}
          formationWhite={matchForm.formazione_bianchi}
          formationBlack={matchForm.formazione_neri}
          whiteTeam={whiteTeam}
          blackTeam={blackTeam}
          stagioneId={selectedStagioneId}
        />
      </div>
    </>
  );
}