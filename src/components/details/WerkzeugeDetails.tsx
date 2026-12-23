import type { Werkzeuge, Ausleihe, ReparaturWartung } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import {
  RecordSection, RecordField, RecordRelation, RecordAttachments,
} from '@/components/widgets/RecordView';
import { t, appLabel, fieldLabel } from '@/i18n';
import { SatelliteSection } from '@/components/SatelliteSection';
import { usePermissions } from '@/lib/permissions';
import { displayNameOf, displayPart } from '@/lib/journey/rules';

export interface WerkzeugeDetailsProps {
  /** Der Record — enriched oder roh; alle Felder werden hier gerendert. */
  record: Werkzeuge;
  /** 1:N „Ausleihe" (werkzeug): VOLLE Liste — der Block filtert auf diesen Record. */
  ausleiheList: Ausleihe[];
  /** Zeilen-Klick → overlay.push auf das Ausleihe-Detail (nie der Edit-Dialog). */
  onOpenAusleihe: (record: Ausleihe) => void;
  /** Kontextuelles „+": öffnet den Ausleihe-Dialog mit diesem Record vorgesetzt. */
  onAddAusleihe?: () => void;
  /** 1:N „Reparatur & Wartung" (werkzeug): VOLLE Liste — der Block filtert auf diesen Record. */
  reparaturWartungList: ReparaturWartung[];
  /** Zeilen-Klick → overlay.push auf das ReparaturWartung-Detail (nie der Edit-Dialog). */
  onOpenReparaturWartung: (record: ReparaturWartung) => void;
  /** Kontextuelles „+": öffnet den ReparaturWartung-Dialog mit diesem Record vorgesetzt. */
  onAddReparaturWartung?: () => void;
}

export function WerkzeugeDetails({
  record,
  ausleiheList,
  onOpenAusleihe,
  onAddAusleihe,
  reparaturWartungList,
  onOpenReparaturWartung,
  onAddReparaturWartung,
}: WerkzeugeDetailsProps) {
  // attachments are a write to this record — read-only without the platform right
  const perms = usePermissions();
  return (
    <>
      <RecordSection title={t('details')} cols={2}>
        <RecordField label={fieldLabel('werkzeuge', 'bezeichnung')} value={record.fields.bezeichnung} format="text" />
        <RecordField label={fieldLabel('werkzeuge', 'inventarnummer')} value={record.fields.inventarnummer} format="text" />
        <RecordField label={fieldLabel('werkzeuge', 'kategorie')} value={record.fields.kategorie} format="pill" />
        <RecordField label={fieldLabel('werkzeuge', 'hersteller')} value={record.fields.hersteller} format="text" />
        <RecordField label={fieldLabel('werkzeuge', 'modell')} value={record.fields.modell} format="text" />
        <RecordField label={fieldLabel('werkzeuge', 'anschaffungsdatum')} value={record.fields.anschaffungsdatum} format="date" />
        <RecordField label={fieldLabel('werkzeuge', 'status')} value={record.fields.status} format="pill" />
        <RecordField label={fieldLabel('werkzeuge', 'bemerkungen_werkzeug')} value={record.fields.bemerkungen_werkzeug} format="longtext" className="md:col-span-2" />
      </RecordSection>

      <SatelliteSection
        title={appLabel('ausleihe')}
        items={ausleiheList.filter(r => extractRecordId(r.fields.werkzeug) === record.record_id)}
        map={r => ({ name: displayNameOf('ausleihe', r.fields as Record<string, unknown>) || appLabel('ausleihe'), meta: displayPart(r.fields.ausleihdatum) })}
        onOpen={onOpenAusleihe}
        onAdd={onAddAusleihe}
        getKey={r => r.record_id}
      />

      <SatelliteSection
        title={appLabel('reparatur_wartung')}
        items={reparaturWartungList.filter(r => extractRecordId(r.fields.werkzeug) === record.record_id)}
        map={r => ({ name: displayNameOf('reparatur_wartung', r.fields as Record<string, unknown>) || appLabel('reparatur_wartung'), meta: displayPart(r.fields.startdatum) })}
        onOpen={onOpenReparaturWartung}
        onAdd={onAddReparaturWartung}
        getKey={r => r.record_id}
      />

      <RecordAttachments appId={APP_IDS.WERKZEUGE} recordId={record.record_id} readOnly={!perms.canWrite('werkzeuge')} />
    </>
  );
}
