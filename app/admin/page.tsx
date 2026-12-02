// app/admin/page.tsx
'use client';

export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const fetchCache = 'force-no-store';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Lock } from 'lucide-react';
import {
  getAdminInitialData,
  createStagione,
  saveMatch,
  deleteMatch,
  getMatchPlayersAdmin,
  saveMatchPlayers,
  getMatchEventsAdmin,
  saveMatchEvents,
  refreshAllPersonalStats,
  refreshPersonalStatsForSeason,
} from '@/app/actions/matches';
import { getFormationsForType, getDefaultFormationForType } from '@/public/lib/formations';
import AdminGeneralPanel from './components/AdminGeneralPanel';
import AdminMatchEditor from './components/AdminMatchEditor';

interface Stagione {
  id: string;
  nome: string;
}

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

export default function AdminPage() {
  const router = useRouter();
  const [session, setSession] = useState<boolean>(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);

  const [stagioni, setStagioni] = useState<Stagione[]>([]);
  const [selectedStagioneId, setSelectedStagioneId] = useState<string>('');
  const [isCreatingStagione, setIsCreatingStagione] = useState<boolean>(false);
  const [nuovaStagioneNome, setNuovaStagioneNome] = useState('');

  const [giocatori, setGiocatori] = useState<Giocatore[]>([]);
  const [partite, setPartite] = useState<Partita[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  const [selectedMatchId, setSelectedMatchId] = useState<string | 'new' | null>(null);

  const [matchForm, setMatchForm] = useState<Omit<Partita, 'id'>>({
    stagione_id: '',
    data: new Date().toISOString().split('T')[0],
    time: '20:00',
    tipologia: '5v5',
    formazione_bianchi: '1-2-1',
    formazione_neri: '1-2-1',
    stato: 'tbd',
  });

  const [matchPlayers, setMatchPlayers] = useState<PartitaGiocatore[]>([]);
  const [matchEvents, setMatchEvents] = useState<PartitaEvento[]>([]);

  useEffect(() => {
    const isAuth = sessionStorage.getItem('admin_auth') === 'true';
    if (isAuth) {
      setSession(true);
      loadBaseData();
    }
  }, []);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoginError(null);
    if (passwordInput === 'forzamilan') {
      sessionStorage.setItem('admin_auth', 'true');
      setSession(true);
      loadBaseData();
    } else {
      setLoginError('Password non errata');
    }
  }

  async function handleLogout() {
    sessionStorage.removeItem('admin_auth');
    setSession(false);
  }

  async function loadBaseData() {
    setLoading(true);
    const data = await getAdminInitialData();

    if (data.stagioni && data.stagioni.length > 0) {
      setStagioni(data.stagioni as Stagione[]);

      const initialSeasonId = (data as any).defaultSeasonId || data.stagioni[0].id;

      setSelectedStagioneId(initialSeasonId);
      setMatchForm((prev) => ({ ...prev, stagione_id: initialSeasonId }));
    }

    if (data.giocatori) setGiocatori(data.giocatori as Giocatore[]);
    if (data.partite) setPartite(data.partite as Partita[]);

    setLoading(false);
  }

  async function loadMatchDetails(partitaId: string) {
    const playersData = await getMatchPlayersAdmin(partitaId);
    if (playersData) {
      setMatchPlayers(playersData as PartitaGiocatore[]);
    }
    const eventsData = await getMatchEventsAdmin(partitaId);
    if (eventsData) {
      setMatchEvents(eventsData as PartitaEvento[]);
    }
  }

  function getActiveSeasonId(): string | undefined {
    if (matchForm.stagione_id) return matchForm.stagione_id;
    if (selectedMatchId && selectedMatchId !== 'new') {
      return partite.find((p) => p.id === selectedMatchId)?.stagione_id;
    }
    return selectedStagioneId || undefined;
  }

  function handleStagioneSelectChange(value: string) {
    if (value === 'new_season') {
      setIsCreatingStagione(true);
    } else {
      setIsCreatingStagione(false);
      setSelectedStagioneId(value);
      setMatchForm((prev) => ({ ...prev, stagione_id: value }));
      setSelectedMatchId(null);
    }
  }

  async function handleCreateStagione() {
    if (!nuovaStagioneNome.trim()) return;

    const data = await createStagione(nuovaStagioneNome.trim());

    if (data) {
      setStagioni([data, ...stagioni]);
      setSelectedStagioneId(data.id);
      setMatchForm((prev) => ({ ...prev, stagione_id: data.id }));
      setNuovaStagioneNome('');
      setIsCreatingStagione(false);
      setSelectedMatchId(null);
      router.refresh();
      alert('Nuova stagione creata e selezionata!');
    } else {
      alert('Errore creazione stagione');
    }
  }

  async function handleSelectMatch(matchId: string) {
    if (!matchId) {
      setSelectedMatchId(null);
      return;
    }

    setSelectedMatchId(matchId);
    const match = partite.find((m) => m.id === matchId);
    if (match) {
      setMatchForm({
        stagione_id: match.stagione_id,
        data: match.data || '',
        time: match.time ? match.time.slice(0, 5) : '20:00',
        tipologia: match.tipologia || '5v5',
        formazione_bianchi: match.formazione_bianchi || '1-2-1',
        formazione_neri: match.formazione_neri || '1-2-1',
        stato: match.stato || 'tbd',
      });
      loadMatchDetails(match.id);
    }
  }

  function handleStartNewMatch() {
    setSelectedMatchId('new');
    setMatchForm({
      stagione_id: selectedStagioneId || stagioni[0]?.id || '',
      data: new Date().toISOString().split('T')[0],
      time: '20:00',
      tipologia: '5v5',
      formazione_bianchi: '1-2-1',
      formazione_neri: '1-2-1',
      stato: 'tbd',
    });
    setMatchPlayers([]);
    setMatchEvents([]);
  }

  function handleTipologiaChange(newTipologia: string) {
    const validFormations = getFormationsForType(newTipologia);
    const defaultFormation = getDefaultFormationForType(newTipologia);

    setMatchForm({
      ...matchForm,
      tipologia: newTipologia,
      formazione_bianchi: validFormations.includes(matchForm.formazione_bianchi)
        ? matchForm.formazione_bianchi
        : defaultFormation,
      formazione_neri: validFormations.includes(matchForm.formazione_neri)
        ? matchForm.formazione_neri
        : defaultFormation,
    });
  }

  async function handleSaveMatch() {
    if (!selectedMatchId) {
      alert('Nessuna partita selezionata!');
      return;
    }

    if (!matchForm.stagione_id) {
      alert('Seleziona una stagione!');
      return;
    }

    const previousMatch =
      selectedMatchId !== 'new' ? partite.find((p) => p.id === selectedMatchId) : undefined;

    const data = await saveMatch(matchForm, selectedMatchId);
    if (data) {
      const seasonsToRefresh = new Set<string>();
      if (matchForm.stagione_id) seasonsToRefresh.add(matchForm.stagione_id);
      if (data.stagione_id) seasonsToRefresh.add(data.stagione_id);
      if (previousMatch?.stagione_id) seasonsToRefresh.add(previousMatch.stagione_id);

      for (const sId of Array.from(seasonsToRefresh)) {
        await refreshPersonalStatsForSeason(sId);
      }

      router.refresh();
      if (selectedMatchId === 'new') {
        setPartite([data, ...partite]);
        setSelectedMatchId(data.id);
        alert('Partita creata! Ora puoi assegnare i giocatori e inserire gli eventi.');
      } else {
        setPartite(partite.map((p) => (p.id === selectedMatchId ? { ...p, ...matchForm } : p)));
        alert('Dati partita aggiornati!');
      }
    } else {
      alert('Errore durante il salvataggio della partita.');
    }
  }

  async function handleDeleteMatch() {
    if (!selectedMatchId || selectedMatchId === 'new') return;

    if (matchForm.stato !== 'tbd') {
      alert("È possibile eliminare una partita solo se lo stato è 'tbd'.");
      return;
    }

    if (matchPlayers.length > 0 || matchEvents.length > 0) {
      alert('Non puoi eliminare una partita a cui sono stati assegnati giocatori o eventi!');
      return;
    }

    const confirmDelete = window.confirm('Sei sicuro di voler eliminare questa partita?');
    if (!confirmDelete) return;

    const deletedSeasonId =
      partite.find((p) => p.id === selectedMatchId)?.stagione_id || matchForm.stagione_id;

    await deleteMatch(selectedMatchId);
    if (deletedSeasonId) {
      await refreshPersonalStatsForSeason(deletedSeasonId);
    }

    router.refresh();
    alert('Partita eliminata con successo!');
    setPartite(partite.filter((p) => p.id !== selectedMatchId));
    setSelectedMatchId(null);
    setMatchPlayers([]);
    setMatchEvents([]);
  }

  async function handleRefreshAllStats() {
    try {
      await refreshAllPersonalStats();
      router.refresh();
      alert('Statistiche personali rigenerate per tutte le stagioni!');
    } catch (err) {
      console.error('Errore durante il refresh delle statistiche:', err);
      alert('Errore durante la rigenerazione delle statistiche.');
    }
  }

  async function handleSavePlayers(updatedPlayers: PartitaGiocatore[]) {
    if (!selectedMatchId || selectedMatchId === 'new') return;
    await saveMatchPlayers(selectedMatchId, updatedPlayers);

    const seasonId = getActiveSeasonId();
    if (seasonId) {
      await refreshPersonalStatsForSeason(seasonId);
    }

    router.refresh();
    alert('Rosa salvata con successo!');
    loadMatchDetails(selectedMatchId);
  }

  async function handleSaveEvents(updatedEvents: PartitaEvento[]) {
    if (!selectedMatchId || selectedMatchId === 'new') return;

    for (const ev of updatedEvents) {
      if (!ev.giocatore_id) {
        alert('Tutti i gol devono avere un marcatore selezionato!');
        return;
      }
    }

    await saveMatchEvents(selectedMatchId, updatedEvents);

    const seasonId = getActiveSeasonId();
    if (seasonId) {
      await refreshPersonalStatsForSeason(seasonId);
    }

    router.refresh();
    alert('Tabellino salvato con successo!');
    loadMatchDetails(selectedMatchId);
  }

  if (!session) {
    return (
      <div className="p-4 max-w-sm mx-auto my-10 space-y-4 text-slate-800 text-xs">
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center gap-2 border-b pb-3">
            <Lock size={18} className="text-slate-700" />
            <h1 className="font-bold text-sm text-slate-900">Area Riservata Admin</h1>
          </div>

          <form onSubmit={handleLogin} className="space-y-3">
            <div>
              <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Password Admin</label>
              <input
                type="password"
                required
                placeholder="••••••••"
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                className="w-full border border-slate-300 rounded-lg p-2 text-xs focus:outline-none focus:border-slate-500"
              />
            </div>

            {loginError && <div className="text-red-500 text-[11px] font-medium">{loginError}</div>}

            <button
              type="submit"
              className="w-full bg-slate-900 hover:bg-slate-800 text-white font-bold py-2 rounded-lg transition-colors shadow-xs"
            >
              Accedi al Pannello
            </button>
          </form>
        </div>
      </div>
    );
  }

  if (loading) {
    return <div className="p-4 text-center text-xs text-slate-500">Caricamento pannello admin...</div>;
  }

  return (
    <div className="p-3 max-w-lg mx-auto space-y-4 text-slate-800 text-xs">
      <AdminGeneralPanel
        stagioni={stagioni}
        selectedStagioneId={selectedStagioneId}
        isCreatingStagione={isCreatingStagione}
        nuovaStagioneNome={nuovaStagioneNome}
        partite={partite}
        selectedMatchId={selectedMatchId}
        matchForm={matchForm}
        hasMatchPlayers={matchPlayers.length > 0}
        hasMatchEvents={matchEvents.length > 0}
        onLogout={handleLogout}
        onStagioneSelectChange={handleStagioneSelectChange}
        onNuovaStagioneNomeChange={setNuovaStagioneNome}
        onCreateStagione={handleCreateStagione}
        onSelectMatch={handleSelectMatch}
        onStartNewMatch={handleStartNewMatch}
        onMatchFormChange={setMatchForm}
        onTipologiaChange={handleTipologiaChange}
        onSaveMatch={handleSaveMatch}
        onDeleteMatch={handleDeleteMatch}
        onRefreshAllStats={handleRefreshAllStats}
      />

      <AdminMatchEditor
        selectedMatchId={selectedMatchId}
        selectedStagioneId={selectedStagioneId}
        matchForm={matchForm}
        giocatori={giocatori}
        matchPlayers={matchPlayers}
        matchEvents={matchEvents}
        onMatchPlayersChange={setMatchPlayers}
        onMatchEventsChange={setMatchEvents}
        onSavePlayers={handleSavePlayers}
        onSaveEvents={handleSaveEvents}
      />
    </div>
  );
}