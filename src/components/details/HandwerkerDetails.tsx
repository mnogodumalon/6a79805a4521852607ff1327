import type { Handwerker, Ausleihe, ReparaturWartung } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import {
  RecordSection, RecordField, RecordRelation, RecordAttachments,
} from '@/components/widgets/RecordView';
import { SatelliteSection } from '@/components/SatelliteSection';

export interface HandwerkerDetailsProps {
  /** Der Record — enriched oder roh; alle Felder werden hier gerendert. */
  record: Handwerker;
  /** 1:N „Ausleihe": VOLLE Liste — der Block filtert auf diesen Record. */
  ausleiheList: Ausleihe[];
  /** Zeilen-Klick → overlay.push auf das Ausleihe-Detail (nie der Edit-Dialog). */
  onOpenAusleihe: (record: Ausleihe) => void;
  /** Kontextuelles „+": öffnet den Ausleihe-Dialog mit diesem Record vorgesetzt. */
  onAddAusleihe: () => void;
  /** 1:N „Reparatur & Wartung": VOLLE Liste — der Block filtert auf diesen Record. */
  reparaturWartungList: ReparaturWartung[];
  /** Zeilen-Klick → overlay.push auf das ReparaturWartung-Detail (nie der Edit-Dialog). */
  onOpenReparaturWartung: (record: ReparaturWartung) => void;
  /** Kontextuelles „+": öffnet den ReparaturWartung-Dialog mit diesem Record vorgesetzt. */
  onAddReparaturWartung: () => void;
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
  return (
    <>
      <RecordSection title="Details" cols={2}>
        <RecordField label="Vorname" value={record.fields.vorname} format="text" />
        <RecordField label="Nachname" value={record.fields.nachname} format="text" />
        <RecordField label="Personalnummer" value={record.fields.personalnummer} format="text" />
        <RecordField label="Abteilung" value={record.fields.abteilung} format="text" />
        <RecordField label="Telefonnummer" value={record.fields.telefon} format="text" />
        <RecordField label="E-Mail-Adresse" value={record.fields.email} format="email" />
      </RecordSection>

      <SatelliteSection
        title="Ausleihe"
        items={ausleiheList.filter(r => extractRecordId(r.fields.handwerker) === record.record_id)}
        map={r => ({ name: 'Ausleihe', meta: r.fields.ausleihdatum })}
        onOpen={onOpenAusleihe}
        onAdd={onAddAusleihe}
        getKey={r => r.record_id}
      />

      <SatelliteSection
        title="Reparatur & Wartung"
        items={reparaturWartungList.filter(r => extractRecordId(r.fields.handwerker) === record.record_id)}
        map={r => ({ name: 'Reparatur & Wartung', meta: r.fields.startdatum })}
        onOpen={onOpenReparaturWartung}
        onAdd={onAddReparaturWartung}
        getKey={r => r.record_id}
      />

      <RecordAttachments appId={APP_IDS.HANDWERKER} recordId={record.record_id} />
    </>
  );
}
