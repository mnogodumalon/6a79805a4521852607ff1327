import { useState, useMemo, useCallback } from 'react';
import { format, parseISO, isBefore, isToday } from 'date-fns';
import { useDashboardData } from '@/hooks/useDashboardData';
import { enrichAusleihe, enrichReparaturWartung } from '@/lib/enrich';
import type { EnrichedAusleihe, EnrichedReparaturWartung } from '@/types/enriched';
import type { Handwerker, Werkzeuge, Ausleihe, ReparaturWartung } from '@/types/app';
import { APP_IDS, LOOKUP_OPTIONS } from '@/types/app';
import { LivingAppsService, extractRecordId, createRecordUrl } from '@/services/livingAppsService';
import { formatDate } from '@/lib/formatters';
import { lookupKey } from '@/lib/formatters';
import { DashboardSkeleton, DashboardError } from '@/components/DashboardStates';
import { DashboardGrid } from '@/components/DashboardGrid';
import { WorkList } from '@/components/WorkList';
import { HeroBanner } from '@/components/HeroBanner';
import { StatStrip, StatStripItem } from '@/components/StatCard';
import { KanbanWidget } from '@/components/widgets/KanbanWidget';
import type { KanbanCard, KanbanColumn } from '@/components/widgets/KanbanWidget';
import {
  useRecordOverlayStack,
  RecordOverlayHost,
  RecordHeader,
  RecordAttachments,
} from '@/components/widgets/RecordView';
import { WerkzeugeDetails } from '@/components/details/WerkzeugeDetails';
import { AusleiheDetails } from '@/components/details/AusleiheDetails';
import { HandwerkerDetails } from '@/components/details/HandwerkerDetails';
import { ReparaturWartungDetails } from '@/components/details/ReparaturWartungDetails';
import { WerkzeugeDialog } from '@/components/dialogs/WerkzeugeDialog';
import type { WerkzeugeDialogDefaults } from '@/components/dialogs/WerkzeugeDialog';
import { AusleiheDialog } from '@/components/dialogs/AusleiheDialog';
import type { AusleiheDialogDefaults } from '@/components/dialogs/AusleiheDialog';
import { HandwerkerDialog } from '@/components/dialogs/HandwerkerDialog';
import { ReparaturWartungDialog } from '@/components/dialogs/ReparaturWartungDialog';
import type { ReparaturWartungDialogDefaults } from '@/components/dialogs/ReparaturWartungDialog';
import { AI_PHOTO_SCAN, AI_PHOTO_LOCATION } from '@/config/ai-features';
import { useClock, gruss, namen, undoToast } from '@/lib/polish';
import {
  IconTool,
  IconAlertTriangle,
  IconPlus,
  IconCheck,
  IconUsers,
} from '@tabler/icons-react';
import { tx } from '@/i18n';

// ─── Overlay union ────────────────────────────────────────────────────────────
type OverlayItem =
  | { type: 'werkzeug'; record: Werkzeuge }
  | { type: 'ausleihe'; record: Ausleihe }
  | { type: 'handwerker'; record: Handwerker }
  | { type: 'reparaturWartung'; record: ReparaturWartung };

export default function DashboardOverview() {
  const clock = useClock();

  const {
    handwerker, setHandwerker,
    werkzeuge, setWerkzeuge,
    ausleihe, setAusleihe,
    reparaturWartung, setReparaturWartung,
    handwerkerMap, werkzeugeMap,
    loading, error, fetchAll,
  } = useDashboardData();

  const enrichedAusleihe = enrichAusleihe(ausleihe, { handwerkerMap, werkzeugeMap });
  const enrichedReparaturWartung = enrichReparaturWartung(reparaturWartung, { werkzeugeMap, handwerkerMap });

  // ─── Dialog state ────────────────────────────────────────────────────────
  const [werkzeugDialog, setWerkzeugDialog] = useState<{ open: boolean; defaults?: WerkzeugeDialogDefaults; recordId?: string }>({ open: false });
  const [ausleiheDialog, setAusleiheDialog] = useState<{ open: boolean; defaults?: AusleiheDialogDefaults; recordId?: string }>({ open: false });
  const [handwerkerDialog, setHandwerkerDialog] = useState(false);
  const [reparaturDialog, setReparaturDialog] = useState<{ open: boolean; defaults?: ReparaturWartungDialogDefaults; recordId?: string }>({ open: false });

  // ─── Overlay stack ───────────────────────────────────────────────────────
  const overlay = useRecordOverlayStack<OverlayItem>();

  // ─── Derivations ────────────────────────────────────────────────────────
  const today = format(clock, 'yyyy-MM-dd');

  const verfuegbar = useMemo(() => werkzeuge.filter(w => lookupKey(w.fields.status) === 'verfuegbar'), [werkzeuge]);
  const ausgeliehen = useMemo(() => werkzeuge.filter(w => lookupKey(w.fields.status) === 'ausgeliehen'), [werkzeuge]);
  const inReparatur = useMemo(() => werkzeuge.filter(w => lookupKey(w.fields.status) === 'in_reparatur' || lookupKey(w.fields.status) === 'in_wartung'), [werkzeuge]);

  // Überfällige Ausleihen: geplantes_rueckgabedatum < heute AND kein tatsaechliches_rueckgabedatum
  const ueberfaelligeAusleihen = useMemo(() => enrichedAusleihe.filter(a => {
    const geplant = a.fields.geplantes_rueckgabedatum;
    const zurueck = a.fields.tatsaechliches_rueckgabedatum;
    if (zurueck) return false;
    if (!geplant) return false;
    return isBefore(parseISO(geplant), parseISO(today));
  }), [enrichedAusleihe, today]);

  // Aktive Ausleihen (noch nicht zurückgegeben)
  const aktiveAusleihen = useMemo(() => enrichedAusleihe.filter(a => !a.fields.tatsaechliches_rueckgabedatum), [enrichedAusleihe]);

  // Offene Reparaturen/Wartungen
  const offeneVorgaenge = useMemo(() => enrichedReparaturWartung.filter(r => {
    const s = lookupKey(r.fields.status_vorgang);
    return s === 'offen' || s === 'in_bearbeitung';
  }), [enrichedReparaturWartung]);

  // ─── Werkzeug-Status-Board ───────────────────────────────────────────────
  const kanbanColumns = useMemo<KanbanColumn[]>(() => (
    LOOKUP_OPTIONS['werkzeuge']?.['status'] ?? []
  ).map(o => ({
    key: o.key,
    label: o.label,
    tone: o.key === 'verfuegbar' ? 'success' as const
      : o.key === 'ausgeliehen' ? 'primary' as const
      : o.key === 'in_reparatur' ? 'warning' as const
      : o.key === 'in_wartung' ? 'warning' as const
      : o.key === 'ausgemustert' ? 'destructive' as const
      : 'default' as const,
  })), []);

  const kanbanCards = useMemo<KanbanCard[]>(() => werkzeuge.map(w => ({
    id: `werkzeug:${w.record_id}`,
    column: lookupKey(w.fields.status) ?? 'verfuegbar',
    title: w.fields.bezeichnung ?? '—',
    subtitle: [w.fields.inventarnummer, w.fields.kategorie?.label].filter(Boolean).join(' · '),
    tone: lookupKey(w.fields.status) === 'in_reparatur' || lookupKey(w.fields.status) === 'in_wartung' ? 'warning' as const
      : lookupKey(w.fields.status) === 'ausgemustert' ? 'destructive' as const
      : 'default' as const,
  })), [werkzeuge]);

  // ─── Write helpers ───────────────────────────────────────────────────────
  const handleCardMove = useCallback(async (cardId: string, newColumn: string) => {
    const id = cardId.split(':')[1];
    const prev = werkzeuge.find(w => w.record_id === id);
    if (!prev) return;
    const prevKey = lookupKey(prev.fields.status);
    const newLabel = (LOOKUP_OPTIONS['werkzeuge']?.['status'] ?? []).find(o => o.key === newColumn)?.label ?? newColumn;

    // Optimistic update
    setWerkzeuge(ws => ws.map(w => w.record_id === id
      ? { ...w, fields: { ...w.fields, status: { key: newColumn, label: newLabel } } }
      : w
    ));
    undoToast(tx`Status: "${newLabel}"`, async () => {
      setWerkzeuge(ws => ws.map(w => w.record_id === id
        ? { ...w, fields: { ...w.fields, status: prev.fields.status } }
        : w
      ));
      await LivingAppsService.updateWerkzeugeEntry(id, { status: prevKey ?? newColumn });
    });
    try {
      await LivingAppsService.updateWerkzeugeEntry(id, { status: newColumn });
    } catch {
      fetchAll();
    }
  }, [werkzeuge, setWerkzeuge, fetchAll]);

  const handleRueckgabe = useCallback(async (a: EnrichedAusleihe) => {
    const prev = { ...a };
    setAusleihe(list => list.map(r => r.record_id === a.record_id
      ? { ...r, fields: { ...r.fields, tatsaechliches_rueckgabedatum: today } }
      : r
    ));
    // Werkzeug auf verfügbar setzen
    const werkzeugId = extractRecordId(a.fields.werkzeug);
    if (werkzeugId) {
      const wz = werkzeugeMap.get(werkzeugId);
      const prevStatus = wz?.fields.status;
      setWerkzeuge(ws => ws.map(w => w.record_id === werkzeugId
        ? { ...w, fields: { ...w.fields, status: { key: 'verfuegbar', label: tx('Verfügbar') } } }
        : w
      ));
      undoToast(tx`Rückgabe: ${a.werkzeugName} von ${a.handwerkerName} erfasst`, async () => {
        setAusleihe(list => list.map(r => r.record_id === a.record_id
          ? { ...r, fields: { ...r.fields, tatsaechliches_rueckgabedatum: prev.fields.tatsaechliches_rueckgabedatum } }
          : r
        ));
        if (werkzeugId && prevStatus) {
          setWerkzeuge(ws => ws.map(w => w.record_id === werkzeugId
            ? { ...w, fields: { ...w.fields, status: prevStatus } }
            : w
          ));
          await LivingAppsService.updateWerkzeugeEntry(werkzeugId, { status: lookupKey(prevStatus) ?? 'verfuegbar' });
        }
        await LivingAppsService.updateAusleiheEntry(a.record_id, { tatsaechliches_rueckgabedatum: prev.fields.tatsaechliches_rueckgabedatum ?? '' });
      });
      try {
        await Promise.all([
          LivingAppsService.updateAusleiheEntry(a.record_id, { tatsaechliches_rueckgabedatum: today }),
          LivingAppsService.updateWerkzeugeEntry(werkzeugId, { status: 'verfuegbar' }),
        ]);
      } catch {
        fetchAll();
      }
    } else {
      undoToast(tx`Rückgabe: ${a.werkzeugName} von ${a.handwerkerName} erfasst`, async () => {
        setAusleihe(list => list.map(r => r.record_id === a.record_id
          ? { ...r, fields: { ...r.fields, tatsaechliches_rueckgabedatum: prev.fields.tatsaechliches_rueckgabedatum } }
          : r
        ));
        await LivingAppsService.updateAusleiheEntry(a.record_id, { tatsaechliches_rueckgabedatum: prev.fields.tatsaechliches_rueckgabedatum ?? '' });
      });
      try {
        await LivingAppsService.updateAusleiheEntry(a.record_id, { tatsaechliches_rueckgabedatum: today });
      } catch {
        fetchAll();
      }
    }
  }, [today, setAusleihe, setWerkzeuge, werkzeugeMap, fetchAll]);

  const handleVorgangAbschliessen = useCallback(async (r: EnrichedReparaturWartung) => {
    const prev = lookupKey(r.fields.status_vorgang);
    setReparaturWartung(list => list.map(v => v.record_id === r.record_id
      ? { ...v, fields: { ...v.fields, status_vorgang: { key: 'abgeschlossen', label: tx('Abgeschlossen') }, tatsaechliches_enddatum: today } }
      : v
    ));
    // Werkzeug wieder verfügbar
    const werkzeugId = extractRecordId(r.fields.werkzeug);
    if (werkzeugId) {
      const wz = werkzeugeMap.get(werkzeugId);
      const prevWzStatus = wz?.fields.status;
      setWerkzeuge(ws => ws.map(w => w.record_id === werkzeugId
        ? { ...w, fields: { ...w.fields, status: { key: 'verfuegbar', label: tx('Verfügbar') } } }
        : w
      ));
      undoToast(`${r.fields.vorgangsart?.label ?? tx('Vorgang')} abgeschlossen: ${r.werkzeugName}`, async () => {
        setReparaturWartung(list => list.map(v => v.record_id === r.record_id
          ? { ...v, fields: { ...v.fields, status_vorgang: { key: prev ?? 'offen', label: prev ?? tx('Offen') } } }
          : v
        ));
        if (werkzeugId && prevWzStatus) {
          setWerkzeuge(ws => ws.map(w => w.record_id === werkzeugId
            ? { ...w, fields: { ...w.fields, status: prevWzStatus } }
            : w
          ));
          await LivingAppsService.updateWerkzeugeEntry(werkzeugId, { status: lookupKey(prevWzStatus) ?? 'in_reparatur' });
        }
        await LivingAppsService.updateReparaturWartungEntry(r.record_id, { status_vorgang: prev ?? 'offen' });
      });
      try {
        await Promise.all([
          LivingAppsService.updateReparaturWartungEntry(r.record_id, { status_vorgang: 'abgeschlossen', tatsaechliches_enddatum: today }),
          LivingAppsService.updateWerkzeugeEntry(werkzeugId, { status: 'verfuegbar' }),
        ]);
      } catch {
        fetchAll();
      }
    } else {
      undoToast(tx`Vorgang abgeschlossen: ${r.werkzeugName}`, async () => {
        setReparaturWartung(list => list.map(v => v.record_id === r.record_id
          ? { ...v, fields: { ...v.fields, status_vorgang: { key: prev ?? 'offen', label: prev ?? tx('Offen') } } }
          : v
        ));
        await LivingAppsService.updateReparaturWartungEntry(r.record_id, { status_vorgang: prev ?? 'offen' });
      });
      try {
        await LivingAppsService.updateReparaturWartungEntry(r.record_id, { status_vorgang: 'abgeschlossen', tatsaechliches_enddatum: today });
      } catch {
        fetchAll();
      }
    }
  }, [today, setReparaturWartung, setWerkzeuge, werkzeugeMap, fetchAll]);

  // ─── Context line ────────────────────────────────────────────────────────
  const contextLine = useMemo(() => {
    const parts: string[] = [];
    if (ueberfaelligeAusleihen.length > 0) {
      parts.push(tx`${ueberfaelligeAusleihen.length} überfällige Ausleihe${ueberfaelligeAusleihen.length > 1 ? 'n' : ''} — ${namen(ueberfaelligeAusleihen.map(a => a.handwerkerName))}`);
    }
    if (offeneVorgaenge.length > 0) {
      parts.push(`${offeneVorgaenge.length} offene${offeneVorgaenge.length > 1 ? tx(' Vorgänge') : tx('r Vorgang')}`);
    }
    if (parts.length === 0 && aktiveAusleihen.length > 0) {
      parts.push(tx`${aktiveAusleihen.length} Werkzeug${aktiveAusleihen.length > 1 ? 'e' : ''} aktuell ausgeliehen — ${namen(aktiveAusleihen.map(a => a.handwerkerName))}`);
    }
    if (parts.length === 0 && werkzeuge.length > 0) {
      parts.push(tx`${verfuegbar.length} von ${werkzeuge.length} Werkzeugen verfügbar.`);
    }
    if (parts.length === 0) {
      return tx('Richte dein Werkzeugmanagement ein — leg das erste Werkzeug an.');
    }
    return parts.join(' · ');
  }, [ueberfaelligeAusleihen, offeneVorgaenge, aktiveAusleihen, werkzeuge, verfuegbar]);

  // ─── Early returns (hooks must be above!) ────────────────────────────────
  if (loading) return <DashboardSkeleton />;
  if (error) return <DashboardError error={error} onRetry={fetchAll} />;

  // ─── Empty state ──────────────────────────────────────────────────────────
  if (werkzeuge.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4 text-center">
        <IconTool size={48} className="text-muted-foreground" stroke={1.5} />
        <div>
          <h2 className="text-xl font-semibold mb-1">{tx('Werkzeugmanagement einrichten')}</h2>
          <p className="text-muted-foreground text-sm">{tx('Leg dein erstes Werkzeug an, um die Ausleihe und Wartung zu verwalten.')}</p>
        </div>
        <button
          className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90"
          onClick={() => setWerkzeugDialog({ open: true })}
        >
          <IconPlus size={16} />
          {tx('Erstes Werkzeug anlegen')}
        </button>
        <WerkzeugeDialog
          open={werkzeugDialog.open}
          onClose={() => setWerkzeugDialog({ open: false })}
          onSubmit={async (fields) => { await LivingAppsService.createWerkzeugeEntry(fields); fetchAll(); }}
          enablePhotoScan={AI_PHOTO_SCAN['Werkzeuge']}
          enablePhotoLocation={AI_PHOTO_LOCATION['Werkzeuge']}
        />
      </div>
    );
  }

  // ─── Hero signal: überfällige Ausleihen ──────────────────────────────────
  const heroEl = ueberfaelligeAusleihen.length > 0 ? (
    <HeroBanner
      icon={<IconAlertTriangle size={18} />}
      action={{
        label: tx('✓ Rückgabe erfassen'),
        onClick: () => handleRueckgabe(ueberfaelligeAusleihen[0]),
      }}
    >
      <b>{namen(ueberfaelligeAusleihen.map(a => a.handwerkerName))}</b>{' '}
      {ueberfaelligeAusleihen.length === 1 ? 'hat' : 'haben'} {tx('noch kein Werkzeug zurückgegeben —')}{' '}
      {tx('geplant war')} {formatDate(ueberfaelligeAusleihen[0].fields.geplantes_rueckgabedatum)}.
    </HeroBanner>
  ) : undefined;

  return (
    <>
      {/* Page header */}
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{gruss(clock)}</h1>
          <p className="text-sm text-muted-foreground mt-1">{contextLine}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md border text-sm font-medium hover:bg-accent"
            onClick={() => setAusleiheDialog({ open: true })}
          >
            <IconTool size={16} className="shrink-0" />
            {tx('Ausleihe erfassen')}
          </button>
          <button
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90"
            onClick={() => setWerkzeugDialog({ open: true })}
          >
            <IconPlus size={16} className="shrink-0" />
            {tx('Werkzeug anlegen')}
          </button>
        </div>
      </div>

      <DashboardGrid
        variant="wide"
        hero={heroEl}
        kpis={
          <StatStrip>
            <StatStripItem
              title={tx('Verfügbar')}
              value={verfuegbar.length}
              icon={<IconCheck size={16} />}
              tone={verfuegbar.length > 0 ? 'success' : 'default'}
            />
            <StatStripItem
              title={tx('Ausgeliehen')}
              value={ausgeliehen.length}
              icon={<IconTool size={16} />}
              tone={ausgeliehen.length > 0 ? 'primary' : 'default'}
            />
            <StatStripItem
              title={tx('In Reparatur / Wartung')}
              value={inReparatur.length}
              icon={<IconTool size={16} />}
              tone={inReparatur.length > 0 ? 'warning' : 'default'}
            />
            <StatStripItem
              title={tx('Handwerker')}
              value={handwerker.length}
              icon={<IconUsers size={16} />}
              tone="default"
            />
          </StatStrip>
        }
        primary={
          <KanbanWidget
            columns={kanbanColumns}
            cards={kanbanCards}
            defaultCollapsed={['ausgemustert']}
            onCardClick={(card) => {
              const id = card.id.split(':')[1];
              const w = werkzeuge.find(x => x.record_id === id);
              if (w) overlay.replace({ type: 'werkzeug', record: w });
            }}
            onCardMove={handleCardMove}
            onAddCard={(column) => setWerkzeugDialog({ open: true, defaults: { status: column } })}
          />
        }
        aside={
          <>
            <WorkList
              title={tx('Überfällige & aktive Ausleihen')}
              items={aktiveAusleihen
                .sort((a, b) => {
                  const ag = a.fields.geplantes_rueckgabedatum ?? '9999';
                  const bg = b.fields.geplantes_rueckgabedatum ?? '9999';
                  return ag.localeCompare(bg);
                })
                .slice(0, 8)
                .map(a => {
                  const istUeberfaellig = ueberfaelligeAusleihen.some(u => u.record_id === a.record_id);
                  const istHeuteGeplant = a.fields.geplantes_rueckgabedatum && isToday(parseISO(a.fields.geplantes_rueckgabedatum));
                  return {
                    id: a.record_id,
                    title: `${a.werkzeugName || '—'} → ${a.handwerkerName || '—'}`,
                    secondLine: (
                      <>
                        {istUeberfaellig && <span className="font-medium text-destructive">{tx('Überfällig')}</span>}
                        {istHeuteGeplant && !istUeberfaellig && <span className="font-medium text-warning">{tx('Heute fällig')}</span>}
                        {!istUeberfaellig && !istHeuteGeplant && <span className="text-muted-foreground">{tx('Fällig')}</span>}
                        {a.fields.geplantes_rueckgabedatum && (
                          <span className="text-muted-foreground"> · {formatDate(a.fields.geplantes_rueckgabedatum)}</span>
                        )}
                      </>
                    ),
                    action: {
                      label: tx('✓ Zurück'),
                      onClick: () => handleRueckgabe(a),
                    },
                  };
                })}
              onItemClick={(id) => {
                const a = ausleihe.find(x => x.record_id === id);
                if (a) overlay.replace({ type: 'ausleihe', record: a });
              }}
              empty={{
                text: aktiveAusleihen.length === 0 ? tx('Keine aktiven Ausleihen — alles zurückgegeben.') : tx('Alle angezeigt.'),
                action: { label: tx('Ausleihe erfassen'), onClick: () => setAusleiheDialog({ open: true }) },
              }}
            />
            <WorkList
              title={tx('Offene Reparaturen & Wartungen')}
              items={offeneVorgaenge
                .sort((a, b) => (a.fields.startdatum ?? '').localeCompare(b.fields.startdatum ?? ''))
                .slice(0, 6)
                .map(r => ({
                  id: r.record_id,
                  title: `${r.fields.vorgangsart?.label ?? '—'}: ${r.werkzeugName || '—'}`,
                  secondLine: (
                    <>
                      <span className={lookupKey(r.fields.status_vorgang) === 'in_bearbeitung' ? 'font-medium text-warning' : 'text-muted-foreground'}>
                        {r.fields.status_vorgang?.label ?? '—'}
                      </span>
                      {r.handwerkerName && (
                        <span className="text-muted-foreground"> · {r.handwerkerName}</span>
                      )}
                      {r.fields.startdatum && (
                        <span className="text-muted-foreground"> {tx('· seit')} {formatDate(r.fields.startdatum)}</span>
                      )}
                    </>
                  ),
                  action: {
                    label: tx('✓ Abschließen'),
                    onClick: () => handleVorgangAbschliessen(r),
                  },
                }))}
              onItemClick={(id) => {
                const r = reparaturWartung.find(x => x.record_id === id);
                if (r) overlay.replace({ type: 'reparaturWartung', record: r });
              }}
              empty={{
                text: tx('Keine offenen Vorgänge — alle Werkzeuge gewartet.'),
                action: { label: tx('Vorgang erfassen'), onClick: () => setReparaturDialog({ open: true }) },
              }}
            />
          </>
        }
      />

      {/* ─── Overlay stack ───────────────────────────────────────────────── */}
      <RecordOverlayHost
        overlay={overlay}
        render={(top) => {
          if (top.type === 'werkzeug') {
            const w = top.record;
            return (
              <>
                <RecordHeader
                  title={w.fields.bezeichnung ?? '—'}
                  subtitle={[w.fields.hersteller, w.fields.modell].filter(Boolean).join(' · ')}
                  badges={w.fields.status ? (
                    <span className="inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium bg-primary/10 text-primary">
                      {w.fields.status.label}
                    </span>
                  ) : undefined}
                />
                <WerkzeugeDetails
                  record={w}
                  ausleiheList={ausleihe}
                  onOpenAusleihe={(a) => overlay.push({ type: 'ausleihe', record: a })}
                  onAddAusleihe={() => {
                    setAusleiheDialog({ open: true, defaults: { werkzeug: w.record_id } });
                  }}
                  reparaturWartungList={reparaturWartung}
                  onOpenReparaturWartung={(r) => overlay.push({ type: 'reparaturWartung', record: r })}
                  onAddReparaturWartung={() => {
                    setReparaturDialog({ open: true, defaults: { werkzeug: w.record_id } });
                  }}
                />
              </>
            );
          }
          if (top.type === 'ausleihe') {
            const a = top.record;
            return (
              <>
                <RecordHeader
                  title={[
                    enrichedAusleihe.find(e => e.record_id === a.record_id)?.werkzeugName ?? '—',
                    '→',
                    enrichedAusleihe.find(e => e.record_id === a.record_id)?.handwerkerName ?? '—',
                  ].join(' ')}
                  subtitle={a.fields.ausleihdatum ? tx`Ausgeliehen: ${formatDate(a.fields.ausleihdatum)}` : undefined}
                />
                <AusleiheDetails
                  record={a}
                  handwerkerList={handwerker}
                  onOpenHandwerker={(h) => overlay.push({ type: 'handwerker', record: h })}
                  werkzeugeList={werkzeuge}
                  onOpenWerkzeuge={(w) => overlay.push({ type: 'werkzeug', record: w })}
                />
              </>
            );
          }
          if (top.type === 'handwerker') {
            const h = top.record;
            return (
              <>
                <RecordHeader
                  title={[h.fields.vorname, h.fields.nachname].filter(Boolean).join(' ')}
                  subtitle={h.fields.abteilung}
                />
                <HandwerkerDetails
                  record={h}
                  ausleiheList={ausleihe}
                  onOpenAusleihe={(a) => overlay.push({ type: 'ausleihe', record: a })}
                  onAddAusleihe={() => {
                    setAusleiheDialog({ open: true, defaults: { handwerker: h.record_id } });
                  }}
                  reparaturWartungList={reparaturWartung}
                  onOpenReparaturWartung={(r) => overlay.push({ type: 'reparaturWartung', record: r })}
                  onAddReparaturWartung={() => {
                    setReparaturDialog({ open: true, defaults: { handwerker: h.record_id } });
                  }}
                />
              </>
            );
          }
          if (top.type === 'reparaturWartung') {
            const r = top.record;
            return (
              <>
                <RecordHeader
                  title={[r.fields.vorgangsart?.label, enrichedReparaturWartung.find(e => e.record_id === r.record_id)?.werkzeugName].filter(Boolean).join(': ')}
                  subtitle={r.fields.startdatum ? tx`Start: ${formatDate(r.fields.startdatum)}` : undefined}
                  badges={r.fields.status_vorgang ? (
                    <span className="inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium bg-primary/10 text-primary">
                      {r.fields.status_vorgang.label}
                    </span>
                  ) : undefined}
                />
                <ReparaturWartungDetails
                  record={r}
                  werkzeugeList={werkzeuge}
                  onOpenWerkzeuge={(w) => overlay.push({ type: 'werkzeug', record: w })}
                  handwerkerList={handwerker}
                  onOpenHandwerker={(h) => overlay.push({ type: 'handwerker', record: h })}
                />
              </>
            );
          }
          return null;
        }}
        footer={(top) => {
          if (top.type === 'ausleihe') {
            const a = top.record;
            const enriched = enrichedAusleihe.find(e => e.record_id === a.record_id);
            if (!a.fields.tatsaechliches_rueckgabedatum && enriched) {
              return { label: tx('✓ Rückgabe erfassen'), onClick: () => { handleRueckgabe(enriched); overlay.close(); } };
            }
          }
          if (top.type === 'reparaturWartung') {
            const r = top.record;
            const enriched = enrichedReparaturWartung.find(e => e.record_id === r.record_id);
            const s = lookupKey(r.fields.status_vorgang);
            if ((s === 'offen' || s === 'in_bearbeitung') && enriched) {
              return { label: tx('✓ Vorgang abschließen'), onClick: () => { handleVorgangAbschliessen(enriched); overlay.close(); } };
            }
          }
          return undefined;
        }}
        onEdit={(top) => {
          if (top.type === 'werkzeug') {
            setWerkzeugDialog({ open: true, defaults: top.record.fields as WerkzeugeDialogDefaults, recordId: top.record.record_id });
            overlay.close();
          } else if (top.type === 'ausleihe') {
            setAusleiheDialog({ open: true, defaults: top.record.fields as AusleiheDialogDefaults, recordId: top.record.record_id });
            overlay.close();
          } else if (top.type === 'handwerker') {
            setHandwerkerDialog(true);
            overlay.close();
          } else if (top.type === 'reparaturWartung') {
            setReparaturDialog({ open: true, defaults: top.record.fields as ReparaturWartungDialogDefaults, recordId: top.record.record_id });
            overlay.close();
          }
        }}
      />

      {/* ─── Dialoge ──────────────────────────────────────────────────────── */}
      <WerkzeugeDialog
        open={werkzeugDialog.open}
        onClose={() => setWerkzeugDialog({ open: false })}
        onSubmit={async (fields) => {
          if (werkzeugDialog.recordId) {
            await LivingAppsService.updateWerkzeugeEntry(werkzeugDialog.recordId, fields);
          } else {
            await LivingAppsService.createWerkzeugeEntry(fields);
          }
          fetchAll();
        }}
        defaultValues={werkzeugDialog.defaults}
        recordId={werkzeugDialog.recordId}
        enablePhotoScan={AI_PHOTO_SCAN['Werkzeuge']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Werkzeuge']}
      />

      <AusleiheDialog
        open={ausleiheDialog.open}
        onClose={() => setAusleiheDialog({ open: false })}
        onSubmit={async (fields) => {
          if (ausleiheDialog.recordId) {
            await LivingAppsService.updateAusleiheEntry(ausleiheDialog.recordId, fields);
          } else {
            await LivingAppsService.createAusleiheEntry(fields);
          }
          fetchAll();
        }}
        defaultValues={ausleiheDialog.defaults}
        recordId={ausleiheDialog.recordId}
        handwerkerList={handwerker}
        werkzeugeList={werkzeuge}
        enablePhotoScan={AI_PHOTO_SCAN['Ausleihe']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Ausleihe']}
      />

      <HandwerkerDialog
        open={handwerkerDialog}
        onClose={() => setHandwerkerDialog(false)}
        onSubmit={async (fields) => {
          await LivingAppsService.createHandwerkerEntry(fields);
          fetchAll();
        }}
        enablePhotoScan={AI_PHOTO_SCAN['Handwerker']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Handwerker']}
      />

      <ReparaturWartungDialog
        open={reparaturDialog.open}
        onClose={() => setReparaturDialog({ open: false })}
        onSubmit={async (fields) => {
          if (reparaturDialog.recordId) {
            await LivingAppsService.updateReparaturWartungEntry(reparaturDialog.recordId, fields);
          } else {
            await LivingAppsService.createReparaturWartungEntry(fields);
          }
          fetchAll();
        }}
        defaultValues={reparaturDialog.defaults}
        recordId={reparaturDialog.recordId}
        werkzeugeList={werkzeuge}
        handwerkerList={handwerker}
        enablePhotoScan={AI_PHOTO_SCAN['ReparaturWartung']}
        enablePhotoLocation={AI_PHOTO_LOCATION['ReparaturWartung']}
      />
    </>
  );
}
