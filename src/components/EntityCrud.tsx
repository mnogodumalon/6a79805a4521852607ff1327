/**
 * EntityCrud — pre-generated CRUD + overlay plumbing for the dashboard.
 * Compose it; NEVER re-roll dialog state, submit handlers, an overlay stack
 * or a RecordOverlayHost in the page — this file owns all of it.
 *
 * API at a glance:
 *   const data = useDashboardData();
 *   const crud = useEntityCrud(data, {
 *     // optional — the ONE semantic slot on the overlay: the record's next
 *     // workflow step. Return undefined for types without one.
 *     footer: (top) => top.type === 'handwerker'
 *       ? { label: …, onClick: () => … }
 *       : undefined,
 *   });
 *
 *   `top.type` is the SAME camelCase key as `crud.<entity>` — one spelling
 *   per entity, everywhere in this API.
 *   …
 *   crud.handwerker.openCreate({ …defaults })   // create dialog, prefilled — defaults are
 *                                       // shape-tolerant: bare lookup keys / record ids are fine
 *   crud.handwerker.openEdit(record)            // edit dialog (recordId + defaults wired)
 *   crud.handwerker.openDetail(record)          // record overlay — pass the RAW record,
 *                                       // enrichment is resolved inside
 *   crud.overlay                         // RecordOverlayStack<OverlayItem> for drills:
 *                                       // push / pop / replace / close
 *   crud.enriched.handwerker              // the display-ready array for EVERY entity —
 *                                       // Enriched* where relations exist, the raw array
 *                                       // otherwise. Reuse these; never call enrich*()
 *                                       // in the page, and never guess which entity has
 *                                       // one: they all do.
 *   {crud.surfaces}                      // render ONCE at the end of the page JSX:
 *                                       // all entity dialogs + the overlay host
 *
 * Built in (do NOT re-implement): optimistic update + Rückgängig counter-write
 * on edit, fetchAll-on-error, edit-from-overlay, and per-entity overlay bodies
 * (RecordHeader + <{Entity}Details> with every relation reachable and the
 * contextual "+" prefilled; list-field back-references additionally get a
 * "choose existing" picker that links an EXISTING record — built in, do not
 * re-roll). Drag writes (onEventDrop/onCardMove) stay YOURS:
 * optimistic setter first, PATCH in background, undoToast with counter-write.
 *
 * Overlay content per entity (the host renders these — you never compose
 * Details blocks yourself):
 *   handwerker: vorname, nachname, personalnummer, abteilung, telefon, email  ·  ← ausleihe (list + contextual +) · ← reparatur_wartung (list + contextual +)
 *   werkzeuge: bezeichnung, inventarnummer, kategorie, hersteller, modell, anschaffungsdatum, status, bemerkungen_werkzeug  ·  ← ausleihe (list + contextual +) · ← reparatur_wartung (list + contextual +)
 *   ausleihe: handwerker, werkzeug, ausleihdatum, geplantes_rueckgabedatum, tatsaechliches_rueckgabedatum, zustand_ausleihe, zustand_rueckgabe, bemerkungen_ausleihe  ·  → handwerker · → werkzeuge
 *   reparatur_wartung: vorgangsart, werkzeug, handwerker, startdatum, geplantes_enddatum, tatsaechliches_enddatum, beschreibung, status_vorgang, …  ·  → werkzeuge · → handwerker
 */
import { useState, useMemo, type ReactNode } from 'react';
import type { Handwerker, Werkzeuge, Ausleihe, ReparaturWartung } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { LivingAppsService, createRecordUrl } from '@/services/livingAppsService';
import { enrichAusleihe, enrichReparaturWartung } from '@/lib/enrich';
import type { EnrichedAusleihe, EnrichedReparaturWartung } from '@/types/enriched';
import { useDashboardData } from '@/hooks/useDashboardData';
import {
  useRecordOverlayStack, RecordOverlayHost, RecordHeader,
  type RecordOverlayStack,
} from '@/components/widgets/RecordView';
import { HandwerkerDialog, type HandwerkerDialogDefaults } from '@/components/dialogs/HandwerkerDialog';
import { HandwerkerDetails } from '@/components/details/HandwerkerDetails';
import { WerkzeugeDialog, type WerkzeugeDialogDefaults } from '@/components/dialogs/WerkzeugeDialog';
import { WerkzeugeDetails } from '@/components/details/WerkzeugeDetails';
import { AusleiheDialog, type AusleiheDialogDefaults } from '@/components/dialogs/AusleiheDialog';
import { AusleiheDetails } from '@/components/details/AusleiheDetails';
import { ReparaturWartungDialog, type ReparaturWartungDialogDefaults } from '@/components/dialogs/ReparaturWartungDialog';
import { ReparaturWartungDetails } from '@/components/details/ReparaturWartungDetails';
import { AI_PHOTO_SCAN, AI_PHOTO_LOCATION } from '@/config/ai-features';
import { t, appLabel } from '@/i18n';
import { undoToast } from '@/lib/polish';
import { usePermissions } from '@/lib/permissions';
import { toast } from 'sonner';
import { syncDoorsAfterWrite } from '@/lib/publicDoors';
import { displayNameOf, displayPart } from '@/lib/journey/rules';
import { formatDate } from '@/lib/formatters';

// The overlay union — one branch per entity, `record` typed the way the data
// flows: Enriched* where enrichment exists, the raw record type otherwise.
// The host resolves enrichment itself; pages pass raw records everywhere.
export type OverlayItem =
  | { type: 'handwerker'; record: Handwerker }
  | { type: 'werkzeuge'; record: Werkzeuge }
  | { type: 'ausleihe'; record: EnrichedAusleihe }
  | { type: 'reparaturWartung'; record: EnrichedReparaturWartung };

/** The useDashboardData() return — pass it in, never re-fetch inside. */
export type EntityCrudData = ReturnType<typeof useDashboardData>;

export interface EntityCrudOptions {
  /** Per-type overlay footer — the record's next workflow step. */
  /** The action may return a sentence — the reason the step was NOT taken; the overlay shows it under the button. */
  footer?: (top: OverlayItem) => ReactNode | { label: ReactNode; onClick: () => void | string | Promise<void | string> } | undefined;
  placement?: 'side' | 'center';
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

export interface EntityCrudApi<TRecord, TDefaults> {
  /** Open the create dialog, optionally prefilled (shape-tolerant defaults). */
  openCreate: (defaults?: TDefaults) => void;
  /** Open the edit dialog for a record (recordId + defaults are wired). */
  openEdit: (record: TRecord) => void;
  /** Open the record overlay (raw record is fine — enrichment resolved inside). */
  openDetail: (record: TRecord) => void;
  /** May the signed-in user create/change records of this list? (the
   *  platform's rights — show a „+ Neu“ only when true; openCreate/openEdit
   *  refuse with a notice otherwise). */
  canWrite: boolean;
}

export interface EntityCrud {
  /** The overlay stack for drills: push / pop / replace / close. */
  overlay: RecordOverlayStack<OverlayItem>;
  /** Render ONCE at the end of the page JSX — all dialogs + the overlay host. */
  surfaces: ReactNode;
  handwerker: EntityCrudApi<Handwerker, HandwerkerDialogDefaults>;
  werkzeuge: EntityCrudApi<Werkzeuge, WerkzeugeDialogDefaults>;
  ausleihe: EntityCrudApi<Ausleihe, AusleiheDialogDefaults>;
  reparaturWartung: EntityCrudApi<ReparaturWartung, ReparaturWartungDialogDefaults>;
  /** The display-ready array per entity: Enriched* where an enrich function
   *  exists, the raw array otherwise. One key per entity so no page has to
   *  know which is which. Reuse these; never re-enrich in the page. */
  enriched: { handwerker: Handwerker[]; werkzeuge: Werkzeuge[]; ausleihe: EnrichedAusleihe[]; reparaturWartung: EnrichedReparaturWartung[] };
}

export function useEntityCrud(data: EntityCrudData, options?: EntityCrudOptions): EntityCrud {
  const overlay = useRecordOverlayStack<OverlayItem>();
  // the platform's rights of the signed-in user (lib/permissions.ts) — unknown = allowed
  const perms = usePermissions();
  const refuse = () => { toast.error(t('perm_denied_title'), { description: t('perm_denied_desc') }); };
  const [handwerkerDialog, setHandwerkerDialog] = useState<{ defaults?: HandwerkerDialogDefaults; editing?: Handwerker } | null>(null);
  const [werkzeugeDialog, setWerkzeugeDialog] = useState<{ defaults?: WerkzeugeDialogDefaults; editing?: Werkzeuge } | null>(null);
  const [ausleiheDialog, setAusleiheDialog] = useState<{ defaults?: AusleiheDialogDefaults; editing?: Ausleihe } | null>(null);
  const [reparaturWartungDialog, setReparaturWartungDialog] = useState<{ defaults?: ReparaturWartungDialogDefaults; editing?: ReparaturWartung } | null>(null);
  const enrichedAusleihe = useMemo(() => enrichAusleihe(data.ausleihe, { handwerkerMap: data.handwerkerMap, werkzeugeMap: data.werkzeugeMap }), [data.ausleihe, data.handwerkerMap, data.werkzeugeMap]);
  const enrichedReparaturWartung = useMemo(() => enrichReparaturWartung(data.reparaturWartung, { werkzeugeMap: data.werkzeugeMap, handwerkerMap: data.handwerkerMap }), [data.reparaturWartung, data.werkzeugeMap, data.handwerkerMap]);

  function detailHandwerker(record: Handwerker, push = false) {
    const item: OverlayItem = { type: 'handwerker', record };
    if (push) overlay.push(item); else overlay.replace(item);
  }

  async function submitHandwerker(fields: Handwerker['fields']) {
    const editing = handwerkerDialog?.editing;
    if (editing) {
      const prev = editing;
      data.setHandwerker(list => list.map(r => (r.record_id === editing.record_id ? { ...r, fields } : r)));
      try {
        await LivingAppsService.updateHandwerkerEntry(editing.record_id, fields);
      } catch (err) {
        data.fetchAll();
        throw err;
      }
      undoToast(`${appLabel('handwerker')} — ${t('crud_updated')}`, async () => {
        data.setHandwerker(list => list.map(r => (r.record_id === prev.record_id ? prev : r)));
        try { await LivingAppsService.updateHandwerkerEntry(prev.record_id, prev.fields); } catch { data.fetchAll(); }
      });
      void syncDoorsAfterWrite('handwerker', editing.record_id, fields as Record<string, unknown>);
    } else {
      const made = await LivingAppsService.createHandwerkerEntry(fields);
      undoToast(`${appLabel('handwerker')} — ${t('crud_created')}`);
      // EF-51: a new parent record gets its pair of doors right away (the record's own link)
      const madeId = (made as { id?: string; record_id?: string } | undefined)?.id ?? (made as { record_id?: string } | undefined)?.record_id;
      if (madeId) void syncDoorsAfterWrite('handwerker', madeId, fields as Record<string, unknown>).then(r => { if (!r.ok) toast.error(r.message ? `${t('door_failed')}: ${r.message}` : t('door_failed_later')); });
      data.fetchAll();
    }
  }

  function detailWerkzeuge(record: Werkzeuge, push = false) {
    const item: OverlayItem = { type: 'werkzeuge', record };
    if (push) overlay.push(item); else overlay.replace(item);
  }

  async function submitWerkzeuge(fields: Werkzeuge['fields']) {
    const editing = werkzeugeDialog?.editing;
    if (editing) {
      const prev = editing;
      data.setWerkzeuge(list => list.map(r => (r.record_id === editing.record_id ? { ...r, fields } : r)));
      try {
        await LivingAppsService.updateWerkzeugeEntry(editing.record_id, fields);
      } catch (err) {
        data.fetchAll();
        throw err;
      }
      undoToast(`${appLabel('werkzeuge')} — ${t('crud_updated')}`, async () => {
        data.setWerkzeuge(list => list.map(r => (r.record_id === prev.record_id ? prev : r)));
        try { await LivingAppsService.updateWerkzeugeEntry(prev.record_id, prev.fields); } catch { data.fetchAll(); }
      });
      void syncDoorsAfterWrite('werkzeuge', editing.record_id, fields as Record<string, unknown>);
    } else {
      const made = await LivingAppsService.createWerkzeugeEntry(fields);
      undoToast(`${appLabel('werkzeuge')} — ${t('crud_created')}`);
      // EF-51: a new parent record gets its pair of doors right away (the record's own link)
      const madeId = (made as { id?: string; record_id?: string } | undefined)?.id ?? (made as { record_id?: string } | undefined)?.record_id;
      if (madeId) void syncDoorsAfterWrite('werkzeuge', madeId, fields as Record<string, unknown>).then(r => { if (!r.ok) toast.error(r.message ? `${t('door_failed')}: ${r.message}` : t('door_failed_later')); });
      data.fetchAll();
    }
  }

  function detailAusleihe(record: Ausleihe, push = false) {
    const rec = enrichedAusleihe.find(r => r.record_id === record.record_id);
    if (!rec) return;
    const item: OverlayItem = { type: 'ausleihe', record: rec };
    if (push) overlay.push(item); else overlay.replace(item);
  }

  async function submitAusleihe(fields: Ausleihe['fields']) {
    const editing = ausleiheDialog?.editing;
    if (editing) {
      const prev = editing;
      data.setAusleihe(list => list.map(r => (r.record_id === editing.record_id ? { ...r, fields } : r)));
      try {
        await LivingAppsService.updateAusleiheEntry(editing.record_id, fields);
      } catch (err) {
        data.fetchAll();
        throw err;
      }
      undoToast(`${appLabel('ausleihe')} — ${t('crud_updated')}`, async () => {
        data.setAusleihe(list => list.map(r => (r.record_id === prev.record_id ? prev : r)));
        try { await LivingAppsService.updateAusleiheEntry(prev.record_id, prev.fields); } catch { data.fetchAll(); }
      });
      void syncDoorsAfterWrite('ausleihe', editing.record_id, fields as Record<string, unknown>);
    } else {
      const made = await LivingAppsService.createAusleiheEntry(fields);
      undoToast(`${appLabel('ausleihe')} — ${t('crud_created')}`);
      // EF-51: a new parent record gets its pair of doors right away (the record's own link)
      const madeId = (made as { id?: string; record_id?: string } | undefined)?.id ?? (made as { record_id?: string } | undefined)?.record_id;
      if (madeId) void syncDoorsAfterWrite('ausleihe', madeId, fields as Record<string, unknown>).then(r => { if (!r.ok) toast.error(r.message ? `${t('door_failed')}: ${r.message}` : t('door_failed_later')); });
      data.fetchAll();
    }
  }

  function detailReparaturWartung(record: ReparaturWartung, push = false) {
    const rec = enrichedReparaturWartung.find(r => r.record_id === record.record_id);
    if (!rec) return;
    const item: OverlayItem = { type: 'reparaturWartung', record: rec };
    if (push) overlay.push(item); else overlay.replace(item);
  }

  async function submitReparaturWartung(fields: ReparaturWartung['fields']) {
    const editing = reparaturWartungDialog?.editing;
    if (editing) {
      const prev = editing;
      data.setReparaturWartung(list => list.map(r => (r.record_id === editing.record_id ? { ...r, fields } : r)));
      try {
        await LivingAppsService.updateReparaturWartungEntry(editing.record_id, fields);
      } catch (err) {
        data.fetchAll();
        throw err;
      }
      undoToast(`${appLabel('reparatur_wartung')} — ${t('crud_updated')}`, async () => {
        data.setReparaturWartung(list => list.map(r => (r.record_id === prev.record_id ? prev : r)));
        try { await LivingAppsService.updateReparaturWartungEntry(prev.record_id, prev.fields); } catch { data.fetchAll(); }
      });
      void syncDoorsAfterWrite('reparatur_wartung', editing.record_id, fields as Record<string, unknown>);
    } else {
      const made = await LivingAppsService.createReparaturWartungEntry(fields);
      undoToast(`${appLabel('reparatur_wartung')} — ${t('crud_created')}`);
      // EF-51: a new parent record gets its pair of doors right away (the record's own link)
      const madeId = (made as { id?: string; record_id?: string } | undefined)?.id ?? (made as { record_id?: string } | undefined)?.record_id;
      if (madeId) void syncDoorsAfterWrite('reparatur_wartung', madeId, fields as Record<string, unknown>).then(r => { if (!r.ok) toast.error(r.message ? `${t('door_failed')}: ${r.message}` : t('door_failed_later')); });
      data.fetchAll();
    }
  }

  const surfaces = (
    <>
      <HandwerkerDialog
        open={handwerkerDialog !== null}
        onClose={() => setHandwerkerDialog(null)}
        onSubmit={submitHandwerker}
        defaultValues={handwerkerDialog?.defaults}
        recordId={handwerkerDialog?.editing?.record_id}
        enablePhotoScan={AI_PHOTO_SCAN['Handwerker']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Handwerker']}
      />
      <WerkzeugeDialog
        open={werkzeugeDialog !== null}
        onClose={() => setWerkzeugeDialog(null)}
        onSubmit={submitWerkzeuge}
        defaultValues={werkzeugeDialog?.defaults}
        recordId={werkzeugeDialog?.editing?.record_id}
        enablePhotoScan={AI_PHOTO_SCAN['Werkzeuge']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Werkzeuge']}
      />
      <AusleiheDialog
        open={ausleiheDialog !== null}
        onClose={() => setAusleiheDialog(null)}
        onSubmit={submitAusleihe}
        defaultValues={ausleiheDialog?.defaults}
        recordId={ausleiheDialog?.editing?.record_id}
        handwerkerList={data.handwerker}
        werkzeugeList={data.werkzeuge}
        enablePhotoScan={AI_PHOTO_SCAN['Ausleihe']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Ausleihe']}
      />
      <ReparaturWartungDialog
        open={reparaturWartungDialog !== null}
        onClose={() => setReparaturWartungDialog(null)}
        onSubmit={submitReparaturWartung}
        defaultValues={reparaturWartungDialog?.defaults}
        recordId={reparaturWartungDialog?.editing?.record_id}
        werkzeugeList={data.werkzeuge}
        handwerkerList={data.handwerker}
        enablePhotoScan={AI_PHOTO_SCAN['ReparaturWartung']}
        enablePhotoLocation={AI_PHOTO_LOCATION['ReparaturWartung']}
      />
      <RecordOverlayHost
        overlay={overlay}
        placement={options?.placement}
        size={options?.size}
        footer={options?.footer}
        render={(top) => {
          if (top.type === 'handwerker') {
            return (
              <>
                <RecordHeader title={displayNameOf('handwerker', top.record.fields as Record<string, unknown>) || appLabel('handwerker')} subtitle={undefined} />
                <HandwerkerDetails
                  record={top.record}
                  ausleiheList={data.ausleihe}
                  onOpenAusleihe={(r) => detailAusleihe(r, true)}
                  onAddAusleihe={perms.canWrite('ausleihe') ? () => setAusleiheDialog({ defaults: { handwerker: createRecordUrl(APP_IDS.HANDWERKER, top.record.record_id) } }) : undefined}
                  reparaturWartungList={data.reparaturWartung}
                  onOpenReparaturWartung={(r) => detailReparaturWartung(r, true)}
                  onAddReparaturWartung={perms.canWrite('reparatur_wartung') ? () => setReparaturWartungDialog({ defaults: { handwerker: createRecordUrl(APP_IDS.HANDWERKER, top.record.record_id) } }) : undefined}
                />
              </>
            );
          }
          if (top.type === 'werkzeuge') {
            return (
              <>
                <RecordHeader title={displayNameOf('werkzeuge', top.record.fields as Record<string, unknown>) || appLabel('werkzeuge')} subtitle={top.record.fields.anschaffungsdatum ? formatDate(top.record.fields.anschaffungsdatum) : undefined} />
                <WerkzeugeDetails
                  record={top.record}
                  ausleiheList={data.ausleihe}
                  onOpenAusleihe={(r) => detailAusleihe(r, true)}
                  onAddAusleihe={perms.canWrite('ausleihe') ? () => setAusleiheDialog({ defaults: { werkzeug: createRecordUrl(APP_IDS.WERKZEUGE, top.record.record_id) } }) : undefined}
                  reparaturWartungList={data.reparaturWartung}
                  onOpenReparaturWartung={(r) => detailReparaturWartung(r, true)}
                  onAddReparaturWartung={perms.canWrite('reparatur_wartung') ? () => setReparaturWartungDialog({ defaults: { werkzeug: createRecordUrl(APP_IDS.WERKZEUGE, top.record.record_id) } }) : undefined}
                />
              </>
            );
          }
          if (top.type === 'ausleihe') {
            return (
              <>
                <RecordHeader title={displayNameOf('ausleihe', top.record.fields as Record<string, unknown>) || appLabel('ausleihe')} subtitle={top.record.fields.ausleihdatum ? formatDate(top.record.fields.ausleihdatum) : undefined} />
                <AusleiheDetails
                  record={top.record}
                  handwerkerList={data.handwerker}
                  onOpenHandwerker={(r) => detailHandwerker(r, true)}
                  werkzeugeList={data.werkzeuge}
                  onOpenWerkzeuge={(r) => detailWerkzeuge(r, true)}
                />
              </>
            );
          }
          if (top.type === 'reparaturWartung') {
            return (
              <>
                <RecordHeader title={displayNameOf('reparatur_wartung', top.record.fields as Record<string, unknown>) || appLabel('reparatur_wartung')} subtitle={top.record.fields.startdatum ? formatDate(top.record.fields.startdatum) : undefined} />
                <ReparaturWartungDetails
                  record={top.record}
                  werkzeugeList={data.werkzeuge}
                  onOpenWerkzeuge={(r) => detailWerkzeuge(r, true)}
                  handwerkerList={data.handwerker}
                  onOpenHandwerker={(r) => detailHandwerker(r, true)}
                />
              </>
            );
          }
          return null;
        }}
        canEdit={(top) => {
          if (top.type === 'handwerker') return perms.canWrite('handwerker');
          if (top.type === 'werkzeuge') return perms.canWrite('werkzeuge');
          if (top.type === 'ausleihe') return perms.canWrite('ausleihe');
          if (top.type === 'reparaturWartung') return perms.canWrite('reparatur_wartung');
          return true;
        }}
        onEdit={(top) => {
          overlay.close();
          if (top.type === 'handwerker') setHandwerkerDialog({ editing: top.record, defaults: top.record.fields });
          if (top.type === 'werkzeuge') setWerkzeugeDialog({ editing: top.record, defaults: top.record.fields });
          if (top.type === 'ausleihe') setAusleiheDialog({ editing: top.record, defaults: top.record.fields });
          if (top.type === 'reparaturWartung') setReparaturWartungDialog({ editing: top.record, defaults: top.record.fields });
        }}
      />
    </>
  );

  return {
    overlay,
    surfaces,
    handwerker: {
      openCreate: (defaults?: HandwerkerDialogDefaults) => (perms.canWrite('handwerker') ? setHandwerkerDialog({ defaults }) : refuse()),
      openEdit: (record: Handwerker) => (perms.canWrite('handwerker') ? setHandwerkerDialog({ editing: record, defaults: record.fields }) : refuse()),
      openDetail: (record: Handwerker) => detailHandwerker(record, false),
      canWrite: perms.canWrite('handwerker'),
    },
    werkzeuge: {
      openCreate: (defaults?: WerkzeugeDialogDefaults) => (perms.canWrite('werkzeuge') ? setWerkzeugeDialog({ defaults }) : refuse()),
      openEdit: (record: Werkzeuge) => (perms.canWrite('werkzeuge') ? setWerkzeugeDialog({ editing: record, defaults: record.fields }) : refuse()),
      openDetail: (record: Werkzeuge) => detailWerkzeuge(record, false),
      canWrite: perms.canWrite('werkzeuge'),
    },
    ausleihe: {
      openCreate: (defaults?: AusleiheDialogDefaults) => (perms.canWrite('ausleihe') ? setAusleiheDialog({ defaults }) : refuse()),
      openEdit: (record: Ausleihe) => (perms.canWrite('ausleihe') ? setAusleiheDialog({ editing: record, defaults: record.fields }) : refuse()),
      openDetail: (record: Ausleihe) => detailAusleihe(record, false),
      canWrite: perms.canWrite('ausleihe'),
    },
    reparaturWartung: {
      openCreate: (defaults?: ReparaturWartungDialogDefaults) => (perms.canWrite('reparatur_wartung') ? setReparaturWartungDialog({ defaults }) : refuse()),
      openEdit: (record: ReparaturWartung) => (perms.canWrite('reparatur_wartung') ? setReparaturWartungDialog({ editing: record, defaults: record.fields }) : refuse()),
      openDetail: (record: ReparaturWartung) => detailReparaturWartung(record, false),
      canWrite: perms.canWrite('reparatur_wartung'),
    },
    enriched: { handwerker: data.handwerker, werkzeuge: data.werkzeuge, ausleihe: enrichedAusleihe, reparaturWartung: enrichedReparaturWartung },
  };
}
