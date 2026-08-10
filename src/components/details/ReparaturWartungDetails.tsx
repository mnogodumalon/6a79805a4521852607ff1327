import type { ReparaturWartung, Werkzeuge, Handwerker } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import {
  RecordSection, RecordField, RecordRelation, RecordAttachments,
} from '@/components/widgets/RecordView';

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
  const werkzeugTarget = werkzeugeList.find(r => r.record_id === extractRecordId(record.fields.werkzeug));
  const handwerkerTarget = handwerkerList.find(r => r.record_id === extractRecordId(record.fields.handwerker));
  return (
    <>
      <RecordSection title="Details" cols={2}>
        <RecordField label="Vorgangsart" value={record.fields.vorgangsart} format="pill" />
        <RecordField label="Startdatum" value={record.fields.startdatum} format="date" />
        <RecordField label="Geplantes Enddatum" value={record.fields.geplantes_enddatum} format="date" />
        <RecordField label="Tatsächliches Enddatum" value={record.fields.tatsaechliches_enddatum} format="date" />
        <RecordField label="Beschreibung" value={record.fields.beschreibung} format="longtext" className="md:col-span-2" />
        <RecordField label="Status" value={record.fields.status_vorgang} format="pill" />
        <RecordField label="Kosten (€)" value={record.fields.kosten} format="text" />
        <RecordField label="Bemerkungen" value={record.fields.bemerkungen_rw} format="longtext" className="md:col-span-2" />
      </RecordSection>

      {/* N:1 — verknüpfte Records: IMMER klickbar, nie eine Text-Sackgasse. */}
      <RecordSection title="Verknüpft" cols={2}>
        <RecordRelation
          label="Werkzeug"
          name={werkzeugTarget?.fields.bezeichnung ?? '—'}
          meta={[werkzeugTarget?.fields.inventarnummer, werkzeugTarget?.fields.hersteller].filter(Boolean).join(' · ') || undefined}
          onClick={werkzeugTarget && onOpenWerkzeuge ? () => onOpenWerkzeuge!(werkzeugTarget!) : undefined}
        />
        <RecordRelation
          label="Beauftragender Handwerker"
          name={handwerkerTarget?.fields.vorname ?? '—'}
          meta={[handwerkerTarget?.fields.telefon, handwerkerTarget?.fields.email].filter(Boolean).join(' · ') || undefined}
          onClick={handwerkerTarget && onOpenHandwerker ? () => onOpenHandwerker!(handwerkerTarget!) : undefined}
        />
      </RecordSection>

      <RecordAttachments appId={APP_IDS.REPARATUR_WARTUNG} recordId={record.record_id} />
    </>
  );
}
