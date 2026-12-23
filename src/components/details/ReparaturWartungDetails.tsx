import type { ReparaturWartung, Werkzeuge, Handwerker } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import {
  RecordSection, RecordField, RecordRelation, RecordAttachments,
} from '@/components/widgets/RecordView';
import { t, appLabel, fieldLabel } from '@/i18n';
import { usePermissions } from '@/lib/permissions';
import { displayNameOf } from '@/lib/journey/rules';

export interface ReparaturWartungDetailsProps {
  /** Der Record — enriched oder roh; alle Felder werden hier gerendert. */
  record: ReparaturWartung;
  /** N:1-Ziel „Werkzeuge": volle Liste (Hook-Array) — der Block löst Name + Schlüsselfelder selbst auf. */
  werkzeugeList: Werkzeuge[];
  /** Klick auf die Werkzeuge-Relation → overlay.push auf dessen Detail. */
  onOpenWerkzeuge?: (record: Werkzeuge) => void;
  /** N:1-Ziel „Handwerker": volle Liste (Hook-Array) — der Block löst Name + Schlüsselfelder selbst auf. */
  handwerkerList: Handwerker[];
  /** Klick auf die Handwerker-Relation → overlay.push auf dessen Detail. */
  onOpenHandwerker?: (record: Handwerker) => void;
}

export function ReparaturWartungDetails({
  record,
  werkzeugeList,
  onOpenWerkzeuge,
  handwerkerList,
  onOpenHandwerker,
}: ReparaturWartungDetailsProps) {
  // attachments are a write to this record — read-only without the platform right
  const perms = usePermissions();
  const werkzeugTarget = werkzeugeList.find(r => r.record_id === extractRecordId(record.fields.werkzeug));
  const handwerkerTarget = handwerkerList.find(r => r.record_id === extractRecordId(record.fields.handwerker));
  return (
    <>
      <RecordSection title={t('details')} cols={2}>
        <RecordField label={fieldLabel('reparatur_wartung', 'vorgangsart')} value={record.fields.vorgangsart} format="pill" />
        <RecordField label={fieldLabel('reparatur_wartung', 'startdatum')} value={record.fields.startdatum} format="date" />
        <RecordField label={fieldLabel('reparatur_wartung', 'geplantes_enddatum')} value={record.fields.geplantes_enddatum} format="date" />
        <RecordField label={fieldLabel('reparatur_wartung', 'tatsaechliches_enddatum')} value={record.fields.tatsaechliches_enddatum} format="date" />
        <RecordField label={fieldLabel('reparatur_wartung', 'beschreibung')} value={record.fields.beschreibung} format="longtext" className="md:col-span-2" />
        <RecordField label={fieldLabel('reparatur_wartung', 'status_vorgang')} value={record.fields.status_vorgang} format="pill" />
        <RecordField label={fieldLabel('reparatur_wartung', 'kosten')} value={record.fields.kosten} format="text" />
        <RecordField label={fieldLabel('reparatur_wartung', 'bemerkungen_rw')} value={record.fields.bemerkungen_rw} format="longtext" className="md:col-span-2" />
      </RecordSection>

      {/* N:1 — verknüpfte Records: IMMER klickbar, nie eine Text-Sackgasse. */}
      <RecordSection title={t('relations')} cols={2}>
        <RecordRelation
          label={fieldLabel('reparatur_wartung', 'werkzeug')}
          name={werkzeugTarget ? (displayNameOf('werkzeuge', werkzeugTarget.fields as Record<string, unknown>) || '—') : '—'}
          meta={[werkzeugTarget?.fields.inventarnummer, werkzeugTarget?.fields.hersteller].filter(Boolean).join(' · ') || undefined}
          onClick={werkzeugTarget && onOpenWerkzeuge ? () => onOpenWerkzeuge!(werkzeugTarget!) : undefined}
        />
        <RecordRelation
          label={fieldLabel('reparatur_wartung', 'handwerker')}
          name={handwerkerTarget ? (displayNameOf('handwerker', handwerkerTarget.fields as Record<string, unknown>) || '—') : '—'}
          meta={[handwerkerTarget?.fields.telefon, handwerkerTarget?.fields.email].filter(Boolean).join(' · ') || undefined}
          onClick={handwerkerTarget && onOpenHandwerker ? () => onOpenHandwerker!(handwerkerTarget!) : undefined}
        />
      </RecordSection>

      <RecordAttachments appId={APP_IDS.REPARATUR_WARTUNG} recordId={record.record_id} readOnly={!perms.canWrite('reparatur_wartung')} />
    </>
  );
}
