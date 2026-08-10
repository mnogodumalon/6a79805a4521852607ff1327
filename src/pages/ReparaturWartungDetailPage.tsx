import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { LivingAppsService, extractRecordId } from '@/services/livingAppsService';
import type { ReparaturWartung, Werkzeuge, Handwerker } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { Button } from '@/components/ui/button';
import { IconArrowLeft, IconTrash } from '@tabler/icons-react';
import {
  RecordView, RecordHeader, RecordKeyFacts, RecordSection, RecordField,
  RecordAttachments, RecordViewSkeleton, RecordViewEmpty,
} from '@/components/widgets/RecordView';
import { ReparaturWartungDialog } from '@/components/dialogs/ReparaturWartungDialog';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { AI_PHOTO_SCAN, AI_PHOTO_LOCATION } from '@/config/ai-features';
import { formEnhancements } from '@/config/form-enhancements/ReparaturWartung';
import { evalComputed } from '@/config/form-enhancements/types';

export default function ReparaturWartungDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [record, setRecord] = useState<ReparaturWartung | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [werkzeugeList, setWerkzeugeList] = useState<Werkzeuge[]>([]);
  const [handwerkerList, setHandwerkerList] = useState<Handwerker[]>([]);

  useEffect(() => { loadData(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [id]);

  async function loadData() {
    setLoading(true);
    try {
      const [mainData, werkzeugeData, handwerkerData] = await Promise.all([
        LivingAppsService.getReparaturWartung(),
        LivingAppsService.getWerkzeuge(),
        LivingAppsService.getHandwerker(),
      ]);
      setWerkzeugeList(werkzeugeData);
      setHandwerkerList(handwerkerData);
      setRecord(mainData.find(r => r.record_id === id) ?? null);
    } finally {
      setLoading(false);
    }
  }

  async function handleUpdate(fields: ReparaturWartung['fields']) {
    if (!record) return;
    await LivingAppsService.updateReparaturWartungEntry(record.record_id, fields);
    await loadData();
    setEditing(false);
  }

  async function handleDelete() {
    if (!record) return;
    await LivingAppsService.deleteReparaturWartungEntry(record.record_id);
    setDeleteOpen(false);
    navigate('/reparatur-wartung');
  }

  function getWerkzeugeDisplayName(url?: unknown) {
    if (!url) return '—';
    const refId = extractRecordId(url);
    return werkzeugeList.find(r => r.record_id === refId)?.fields.bezeichnung ?? '—';
  }

  function getHandwerkerDisplayName(url?: unknown) {
    if (!url) return '—';
    const refId = extractRecordId(url);
    return handwerkerList.find(r => r.record_id === refId)?.fields.vorname ?? '—';
  }

  if (loading) {
    return <RecordViewSkeleton />;
  }

  if (!record) {
    return (
      <RecordViewEmpty
        title="Eintrag nicht gefunden"
        action={
          <Button variant="ghost" onClick={() => navigate('/reparatur-wartung')}>
            <IconArrowLeft className="h-4 w-4 mr-1.5" />
            Zurück
          </Button>
        }
      />
    );
  }

  return (
    <RecordView
      onBack={() => navigate('/reparatur-wartung')}
      onEdit={() => setEditing(true)}
      backLabel="Zurück"
      editLabel="Bearbeiten"
    >
      <RecordHeader title={'Reparatur & Wartung'} />

      {(() => {
        const lookupLists: Record<string, unknown> = {
          werkzeug: werkzeugeList,
          handwerker: handwerkerList,
        };
        const fmtComputed = (k: string, n: number) =>
          /(?:kosten|preis|betrag|gesamt|netto|brutto|summe|mwst|rabatt|anzahlung|umsatz|saldo)/i.test(k)
            ? n.toLocaleString('de-DE', { style: 'currency', currency: 'EUR', minimumFractionDigits: 2, maximumFractionDigits: 2 })
            : n.toLocaleString('de-DE', { maximumFractionDigits: 2 });
        const computedFacts = Object.entries(formEnhancements.computed)
          .map(([key, formula]) => {
            const v = evalComputed(formula, record!.fields as Record<string, unknown>, { lookupLists });
            return v != null
              ? { label: key.charAt(0).toUpperCase() + key.slice(1).replace(/_/g, ' '), value: fmtComputed(key, v) }
              : null;
          })
          .filter((f): f is { label: string; value: string } => f !== null);
        return computedFacts.length > 0 ? <RecordKeyFacts items={computedFacts} /> : null;
      })()}

      <RecordSection title="Details" cols={2}>
        <RecordField label="Vorgangsart" value={record.fields.vorgangsart} format="pill" />
        <RecordField label="Werkzeug" value={getWerkzeugeDisplayName(record.fields.werkzeug)} format="text" />
        <RecordField label="Beauftragender Handwerker" value={getHandwerkerDisplayName(record.fields.handwerker)} format="text" />
        <RecordField label="Startdatum" value={record.fields.startdatum} format="date" />
        <RecordField label="Geplantes Enddatum" value={record.fields.geplantes_enddatum} format="date" />
        <RecordField label="Tatsächliches Enddatum" value={record.fields.tatsaechliches_enddatum} format="date" />
        <RecordField label="Beschreibung" value={record.fields.beschreibung} format="longtext" className="md:col-span-2" />
        <RecordField label="Status" value={record.fields.status_vorgang} format="pill" />
        <RecordField label="Kosten (€)" value={record.fields.kosten} format="text" />
        <RecordField label="Bemerkungen" value={record.fields.bemerkungen_rw} format="longtext" className="md:col-span-2" />
      </RecordSection>

      <RecordAttachments appId={APP_IDS.REPARATUR_WARTUNG} recordId={record.record_id} />

      <div className="flex justify-end pt-2">
        <Button variant="ghost" onClick={() => setDeleteOpen(true)} className="text-destructive hover:text-destructive">
          <IconTrash className="h-4 w-4 mr-1.5" />
          Löschen
        </Button>
      </div>

      <ReparaturWartungDialog
        open={editing}
        onClose={() => setEditing(false)}
        onSubmit={handleUpdate}
        defaultValues={record.fields}
        recordId={record.record_id}
        werkzeugeList={werkzeugeList}
        handwerkerList={handwerkerList}
        enablePhotoScan={AI_PHOTO_SCAN['ReparaturWartung']}
        enablePhotoLocation={AI_PHOTO_LOCATION['ReparaturWartung']}
      />

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
        title="Reparatur & Wartung löschen"
        description="Soll dieser Eintrag wirklich gelöscht werden? Diese Aktion kann nicht rückgängig gemacht werden."
      />
    </RecordView>
  );
}
