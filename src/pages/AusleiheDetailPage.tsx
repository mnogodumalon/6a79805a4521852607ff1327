import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { LivingAppsService, extractRecordId } from '@/services/livingAppsService';
import type { Ausleihe, Handwerker, Werkzeuge } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { Button } from '@/components/ui/button';
import { IconArrowLeft, IconTrash } from '@tabler/icons-react';
import {
  RecordView, RecordHeader, RecordKeyFacts, RecordSection, RecordField,
  RecordAttachments, RecordViewSkeleton, RecordViewEmpty,
} from '@/components/widgets/RecordView';
import { AusleiheDialog } from '@/components/dialogs/AusleiheDialog';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { AI_PHOTO_SCAN, AI_PHOTO_LOCATION } from '@/config/ai-features';
import { formEnhancements } from '@/config/form-enhancements/Ausleihe';
import { evalComputed } from '@/config/form-enhancements/types';

export default function AusleiheDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [record, setRecord] = useState<Ausleihe | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [handwerkerList, setHandwerkerList] = useState<Handwerker[]>([]);
  const [werkzeugeList, setWerkzeugeList] = useState<Werkzeuge[]>([]);

  useEffect(() => { loadData(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [id]);

  async function loadData() {
    setLoading(true);
    try {
      const [mainData, handwerkerData, werkzeugeData] = await Promise.all([
        LivingAppsService.getAusleihe(),
        LivingAppsService.getHandwerker(),
        LivingAppsService.getWerkzeuge(),
      ]);
      setHandwerkerList(handwerkerData);
      setWerkzeugeList(werkzeugeData);
      setRecord(mainData.find(r => r.record_id === id) ?? null);
    } finally {
      setLoading(false);
    }
  }

  async function handleUpdate(fields: Ausleihe['fields']) {
    if (!record) return;
    await LivingAppsService.updateAusleiheEntry(record.record_id, fields);
    await loadData();
    setEditing(false);
  }

  async function handleDelete() {
    if (!record) return;
    await LivingAppsService.deleteAusleiheEntry(record.record_id);
    setDeleteOpen(false);
    navigate('/ausleihe');
  }

  function getHandwerkerDisplayName(url?: unknown) {
    if (!url) return '—';
    const refId = extractRecordId(url);
    return handwerkerList.find(r => r.record_id === refId)?.fields.vorname ?? '—';
  }

  function getWerkzeugeDisplayName(url?: unknown) {
    if (!url) return '—';
    const refId = extractRecordId(url);
    return werkzeugeList.find(r => r.record_id === refId)?.fields.bezeichnung ?? '—';
  }

  if (loading) {
    return <RecordViewSkeleton />;
  }

  if (!record) {
    return (
      <RecordViewEmpty
        title="Eintrag nicht gefunden"
        action={
          <Button variant="ghost" onClick={() => navigate('/ausleihe')}>
            <IconArrowLeft className="h-4 w-4 mr-1.5" />
            Zurück
          </Button>
        }
      />
    );
  }

  return (
    <RecordView
      onBack={() => navigate('/ausleihe')}
      onEdit={() => setEditing(true)}
      backLabel="Zurück"
      editLabel="Bearbeiten"
    >
      <RecordHeader title={'Ausleihe'} />

      {(() => {
        const lookupLists: Record<string, unknown> = {
          handwerker: handwerkerList,
          werkzeug: werkzeugeList,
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
        <RecordField label="Handwerker" value={getHandwerkerDisplayName(record.fields.handwerker)} format="text" />
        <RecordField label="Werkzeug" value={getWerkzeugeDisplayName(record.fields.werkzeug)} format="text" />
        <RecordField label="Ausleihdatum und -uhrzeit" value={record.fields.ausleihdatum} format="datetime" />
        <RecordField label="Geplantes Rückgabedatum" value={record.fields.geplantes_rueckgabedatum} format="date" />
        <RecordField label="Tatsächliches Rückgabedatum" value={record.fields.tatsaechliches_rueckgabedatum} format="date" />
        <RecordField label="Zustand bei Ausleihe" value={record.fields.zustand_ausleihe} format="pill" />
        <RecordField label="Zustand bei Rückgabe" value={record.fields.zustand_rueckgabe} format="pill" />
        <RecordField label="Bemerkungen" value={record.fields.bemerkungen_ausleihe} format="longtext" className="md:col-span-2" />
      </RecordSection>

      <RecordAttachments appId={APP_IDS.AUSLEIHE} recordId={record.record_id} />

      <div className="flex justify-end pt-2">
        <Button variant="ghost" onClick={() => setDeleteOpen(true)} className="text-destructive hover:text-destructive">
          <IconTrash className="h-4 w-4 mr-1.5" />
          Löschen
        </Button>
      </div>

      <AusleiheDialog
        open={editing}
        onClose={() => setEditing(false)}
        onSubmit={handleUpdate}
        defaultValues={record.fields}
        recordId={record.record_id}
        handwerkerList={handwerkerList}
        werkzeugeList={werkzeugeList}
        enablePhotoScan={AI_PHOTO_SCAN['Ausleihe']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Ausleihe']}
      />

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
        title="Ausleihe löschen"
        description="Soll dieser Eintrag wirklich gelöscht werden? Diese Aktion kann nicht rückgängig gemacht werden."
      />
    </RecordView>
  );
}
