import type { Handwerker, Ausleihe, ReparaturWartung } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import {
  RecordSection, RecordField, RecordRelation, RecordAttachments,
} from '@/components/widgets/RecordView';
import { t, appLabel, fieldLabel } from '@/i18n';
import { SatelliteSection } from '@/components/SatelliteSection';
import { usePermissions } from '@/lib/permissions';
import { displayNameOf, displayPart } from '@/lib/journey/rules';

export interface HandwerkerDetailsProps {
  /** Der Record — enriched oder roh; alle Felder werden hier gerendert. */
  record: Handwerker;
  /** 1:N „Ausleihe" (handwerker): VOLLE Liste — der Block filtert auf diesen Record. */
  ausleiheList: Ausleihe[];
  /** Zeilen-Klick → overlay.push auf das Ausleihe-Detail (nie der Edit-Dialog). */
  onOpenAusleihe: (record: Ausleihe) => void;
  /** Kontextuelles „+": öffnet den Ausleihe-Dialog mit diesem Record vorgesetzt. */
  onAddAusleihe?: () => void;
  /** 1:N „Reparatur & Wartung" (handwerker): VOLLE Liste — der Block filtert auf diesen Record. */
  reparaturWartungList: ReparaturWartung[];
  /** Zeilen-Klick → overlay.push auf das ReparaturWartung-Detail (nie der Edit-Dialog). */
  onOpenReparaturWartung: (record: ReparaturWartung) => void;
  /** Kontextuelles „+": öffnet den ReparaturWartung-Dialog mit diesem Record vorgesetzt. */
  onAddReparaturWartung?: () => void;
}

export function HandwerkerDetails({
  record,
  ausleiheList,
  onOpenAusleihe,
  onAddAusleihe,
  reparaturWartungList,
  onOpenReparaturWartung,
  onAddReparaturWartung,
}: HandwerkerDetailsProps) {
  // attachments are a write to this record — read-only without the platform right
  const perms = usePermissions();
  return (
    <>
      <RecordSection title={t('details')} cols={2}>
        <RecordField label={fieldLabel('handwerker', 'vorname')} value={record.fields.vorname} format="text" />
        <RecordField label={fieldLabel('handwerker', 'nachname')} value={record.fields.nachname} format="text" />
        <RecordField label={fieldLabel('handwerker', 'personalnummer')} value={record.fields.personalnummer} format="text" />
        <RecordField label={fieldLabel('handwerker', 'abteilung')} value={record.fields.abteilung} format="text" />
        <RecordField label={fieldLabel('handwerker', 'telefon')} value={record.fields.telefon} format="text" />
        <RecordField label={fieldLabel('handwerker', 'email')} value={record.fields.email} format="email" />
      </RecordSection>

      <SatelliteSection
        title={appLabel('ausleihe')}
        items={ausleiheList.filter(r => extractRecordId(r.fields.handwerker) === record.record_id)}
        map={r => ({ name: displayNameOf('ausleihe', r.fields as Record<string, unknown>) || appLabel('ausleihe'), meta: displayPart(r.fields.ausleihdatum) })}
        onOpen={onOpenAusleihe}
        onAdd={onAddAusleihe}
        getKey={r => r.record_id}
      />

      <SatelliteSection
        title={appLabel('reparatur_wartung')}
        items={reparaturWartungList.filter(r => extractRecordId(r.fields.handwerker) === record.record_id)}
        map={r => ({ name: displayNameOf('reparatur_wartung', r.fields as Record<string, unknown>) || appLabel('reparatur_wartung'), meta: displayPart(r.fields.startdatum) })}
        onOpen={onOpenReparaturWartung}
        onAdd={onAddReparaturWartung}
        getKey={r => r.record_id}
      />

      <RecordAttachments appId={APP_IDS.HANDWERKER} recordId={record.record_id} readOnly={!perms.canWrite('handwerker')} />
    </>
  );
}
