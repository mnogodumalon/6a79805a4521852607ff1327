import type { Werkzeuge, Ausleihe, ReparaturWartung } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import {
  RecordSection, RecordField, RecordRelation, RecordAttachments,
} from '@/components/widgets/RecordView';
import { SatelliteSection } from '@/components/SatelliteSection';

export interface WerkzeugeDetailsProps {
  /** Der Record — enriched oder roh; alle Felder werden hier gerendert. */
  record: Werkzeuge;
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

export function WerkzeugeDetails({
  record,
  ausleiheList,
  onOpenAusleihe,
  onAddAusleihe,
  reparaturWartungList,
  onOpenReparaturWartung,
  onAddReparaturWartung,
}: WerkzeugeDetailsProps) {
  return (
    <>
      <RecordSection title="Details" cols={2}>
        <RecordField label="Bezeichnung" value={record.fields.bezeichnung} format="text" />
        <RecordField label="Inventarnummer" value={record.fields.inventarnummer} format="text" />
        <RecordField label="Kategorie" value={record.fields.kategorie} format="pill" />
        <RecordField label="Hersteller" value={record.fields.hersteller} format="text" />
        <RecordField label="Modell" value={record.fields.modell} format="text" />
        <RecordField label="Anschaffungsdatum" value={record.fields.anschaffungsdatum} format="date" />
        <RecordField label="Status" value={record.fields.status} format="pill" />
        <RecordField label="Bemerkungen" value={record.fields.bemerkungen_werkzeug} format="longtext" className="md:col-span-2" />
      </RecordSection>

      <SatelliteSection
        title="Ausleihe"
        items={ausleiheList.filter(r => extractRecordId(r.fields.werkzeug) === record.record_id)}
        map={r => ({ name: 'Ausleihe', meta: r.fields.ausleihdatum })}
        onOpen={onOpenAusleihe}
        onAdd={onAddAusleihe}
        getKey={r => r.record_id}
      />

      <SatelliteSection
        title="Reparatur & Wartung"
        items={reparaturWartungList.filter(r => extractRecordId(r.fields.werkzeug) === record.record_id)}
        map={r => ({ name: 'Reparatur & Wartung', meta: r.fields.startdatum })}
        onOpen={onOpenReparaturWartung}
        onAdd={onAddReparaturWartung}
        getKey={r => r.record_id}
      />

      <RecordAttachments appId={APP_IDS.WERKZEUGE} recordId={record.record_id} />
    </>
  );
}
