import { lookupLabel } from '@/i18n';

// AUTOMATICALLY GENERATED TYPES - DO NOT EDIT

export type LookupValue = { key: string; label: string };
/** A raw record URL (applookup reference). NEVER render this directly
 *  in JSX — it is a URL, not a display value. Show the enriched `*Name`
 *  field or resolve it via the entity map instead. Assignable to/from
 *  string everywhere; the `& {}` keeps the alias NAME visible in tsc
 *  error messages (a plain primitive alias gets normalized away). */
export type RecordUrl = string & {};
export type GeoLocation = { lat: number; long: number; info?: string };
/** A geo value as the REST API takes it on WRITE: `info` is required there
 *  (400 illegal_field_value "must contain the key 'info'" without it). A point
 *  nobody named — the device's position, a map click — is named by its
 *  coordinates. Every write path calls this (service, public client); anything
 *  that is not a point passes through untouched. */
export function geoForWire(v: unknown): unknown {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return v;
  const g = v as { lat?: unknown; long?: unknown; info?: unknown };
  if (typeof g.lat !== 'number' || typeof g.long !== 'number') return v;
  if (typeof g.info === 'string' && g.info.trim()) return v;
  return { ...g, info: `${g.lat.toFixed(5)}, ${g.long.toFixed(5)}` };
}

export type AttachmentType = 'file' | 'note' | 'url' | 'json';
export interface Attachment {
  id: string;
  type: AttachmentType;
  label: string | null;
  value: string | null;
  active: boolean;
  createdat?: string | null;
  updatedat?: string | null;
}

export interface AttachmentInput {
  type: AttachmentType;
  label?: string;
  value: string;
  active?: boolean;
}

export interface Handwerker {
  record_id: string;
  /** The API field. */
  created_at: string;
  updated_at: string | null;
  /** Alias of created_at, filled by the read helpers. The API sends
   *  snake_case only — reading `createdat` off a raw record yields
   *  undefined, which type-checks and then crashes at runtime. */
  createdat: string;
  updatedat: string | null;
  fields: {
    vorname?: string;
    nachname?: string;
    personalnummer?: string;
    abteilung?: string;
    telefon?: string;
    email?: string;
  };
}

export interface Werkzeuge {
  record_id: string;
  /** The API field. */
  created_at: string;
  updated_at: string | null;
  /** Alias of created_at, filled by the read helpers. The API sends
   *  snake_case only — reading `createdat` off a raw record yields
   *  undefined, which type-checks and then crashes at runtime. */
  createdat: string;
  updatedat: string | null;
  fields: {
    bezeichnung?: string;
    inventarnummer?: string;
    kategorie?: LookupValue;
    hersteller?: string;
    modell?: string;
    anschaffungsdatum?: string; // Format: YYYY-MM-DD oder ISO String
    status?: LookupValue;
    bemerkungen_werkzeug?: string;
  };
}

export interface Ausleihe {
  record_id: string;
  /** The API field. */
  created_at: string;
  updated_at: string | null;
  /** Alias of created_at, filled by the read helpers. The API sends
   *  snake_case only — reading `createdat` off a raw record yields
   *  undefined, which type-checks and then crashes at runtime. */
  createdat: string;
  updatedat: string | null;
  fields: {
    handwerker?: RecordUrl; // applookup -> URL zu 'Handwerker' Record
    werkzeug?: RecordUrl; // applookup -> URL zu 'Werkzeuge' Record
    ausleihdatum?: string; // Format: YYYY-MM-DD oder ISO String
    geplantes_rueckgabedatum?: string; // Format: YYYY-MM-DD oder ISO String
    tatsaechliches_rueckgabedatum?: string; // Format: YYYY-MM-DD oder ISO String
    zustand_ausleihe?: LookupValue;
    zustand_rueckgabe?: LookupValue;
    bemerkungen_ausleihe?: string;
  };
}

export interface ReparaturWartung {
  record_id: string;
  /** The API field. */
  created_at: string;
  updated_at: string | null;
  /** Alias of created_at, filled by the read helpers. The API sends
   *  snake_case only — reading `createdat` off a raw record yields
   *  undefined, which type-checks and then crashes at runtime. */
  createdat: string;
  updatedat: string | null;
  fields: {
    vorgangsart?: LookupValue;
    werkzeug?: RecordUrl; // applookup -> URL zu 'Werkzeuge' Record
    handwerker?: RecordUrl; // applookup -> URL zu 'Handwerker' Record
    startdatum?: string; // Format: YYYY-MM-DD oder ISO String
    geplantes_enddatum?: string; // Format: YYYY-MM-DD oder ISO String
    tatsaechliches_enddatum?: string; // Format: YYYY-MM-DD oder ISO String
    beschreibung?: string;
    status_vorgang?: LookupValue;
    kosten?: number;
    bemerkungen_rw?: string;
  };
}

export const APP_IDS = {
  HANDWERKER: '6a797f1f598eb63159e23623',
  WERKZEUGE: '6a797f62a9cc10558a59528d',
  AUSLEIHE: '6a797fa8a17838fe43f7332d',
  REPARATUR_WARTUNG: '6a797feffb22b4a0c579b844',
} as const;


export const LOOKUP_OPTIONS: Record<string, Record<string, {key: string, label: string}[]>> = {
  'werkzeuge': {
    kategorie: [{ key: "messgeraet", get label() { return lookupLabel('werkzeuge', 'kategorie', "messgeraet") ?? "Messgerät"; } }, { key: "handwerkzeug", get label() { return lookupLabel('werkzeuge', 'kategorie', "handwerkzeug") ?? "Handwerkzeug"; } }, { key: "elektrowerkzeug", get label() { return lookupLabel('werkzeuge', 'kategorie', "elektrowerkzeug") ?? "Elektrowerkzeug"; } }, { key: "pruefgeraet", get label() { return lookupLabel('werkzeuge', 'kategorie', "pruefgeraet") ?? "Prüfgerät"; } }, { key: "sonstiges", get label() { return lookupLabel('werkzeuge', 'kategorie', "sonstiges") ?? "Sonstiges"; } }],
    status: [{ key: "verfuegbar", get label() { return lookupLabel('werkzeuge', 'status', "verfuegbar") ?? "Verfügbar"; } }, { key: "ausgeliehen", get label() { return lookupLabel('werkzeuge', 'status', "ausgeliehen") ?? "Ausgeliehen"; } }, { key: "in_reparatur", get label() { return lookupLabel('werkzeuge', 'status', "in_reparatur") ?? "In Reparatur"; } }, { key: "in_wartung", get label() { return lookupLabel('werkzeuge', 'status', "in_wartung") ?? "In Wartung"; } }, { key: "ausgemustert", get label() { return lookupLabel('werkzeuge', 'status', "ausgemustert") ?? "Ausgemustert"; } }],
  },
  'ausleihe': {
    zustand_ausleihe: [{ key: "einwandfrei", get label() { return lookupLabel('ausleihe', 'zustand_ausleihe', "einwandfrei") ?? "Einwandfrei"; } }, { key: "leichte_gebrauchsspuren", get label() { return lookupLabel('ausleihe', 'zustand_ausleihe', "leichte_gebrauchsspuren") ?? "Leichte Gebrauchsspuren"; } }, { key: "starke_gebrauchsspuren", get label() { return lookupLabel('ausleihe', 'zustand_ausleihe', "starke_gebrauchsspuren") ?? "Starke Gebrauchsspuren"; } }, { key: "beschaedigt", get label() { return lookupLabel('ausleihe', 'zustand_ausleihe', "beschaedigt") ?? "Beschädigt"; } }],
    zustand_rueckgabe: [{ key: "einwandfrei", get label() { return lookupLabel('ausleihe', 'zustand_rueckgabe', "einwandfrei") ?? "Einwandfrei"; } }, { key: "leichte_gebrauchsspuren", get label() { return lookupLabel('ausleihe', 'zustand_rueckgabe', "leichte_gebrauchsspuren") ?? "Leichte Gebrauchsspuren"; } }, { key: "starke_gebrauchsspuren", get label() { return lookupLabel('ausleihe', 'zustand_rueckgabe', "starke_gebrauchsspuren") ?? "Starke Gebrauchsspuren"; } }, { key: "beschaedigt", get label() { return lookupLabel('ausleihe', 'zustand_rueckgabe', "beschaedigt") ?? "Beschädigt"; } }],
  },
  'reparatur_wartung': {
    vorgangsart: [{ key: "reparatur", get label() { return lookupLabel('reparatur_wartung', 'vorgangsart', "reparatur") ?? "Reparatur"; } }, { key: "wartung", get label() { return lookupLabel('reparatur_wartung', 'vorgangsart', "wartung") ?? "Wartung"; } }],
    status_vorgang: [{ key: "offen", get label() { return lookupLabel('reparatur_wartung', 'status_vorgang', "offen") ?? "Offen"; } }, { key: "in_bearbeitung", get label() { return lookupLabel('reparatur_wartung', 'status_vorgang', "in_bearbeitung") ?? "In Bearbeitung"; } }, { key: "abgeschlossen", get label() { return lookupLabel('reparatur_wartung', 'status_vorgang', "abgeschlossen") ?? "Abgeschlossen"; } }],
  },
};

// Optimistic LookupValue writes: never re-type a label — resolve the schema
// option instead (its label is a locale-aware getter; falls back to the key).
// WRONG: status: { key: 'offen', label: 'Offen' }   (frozen in one language)
// RIGHT: status: lookupOption('<appKey>', 'status', 'offen')
export function lookupOption(app: string, field: string, key: string): LookupValue {
  return LOOKUP_OPTIONS[app]?.[field]?.find(o => o.key === key) ?? { key, label: key };
}

export const FIELD_TYPES: Record<string, Record<string, string>> = {
  'handwerker': {
    'vorname': 'string/text',
    'nachname': 'string/text',
    'personalnummer': 'string/text',
    'abteilung': 'string/text',
    'telefon': 'string/tel',
    'email': 'string/email',
  },
  'werkzeuge': {
    'bezeichnung': 'string/text',
    'inventarnummer': 'string/text',
    'kategorie': 'lookup/select',
    'hersteller': 'string/text',
    'modell': 'string/text',
    'anschaffungsdatum': 'date/date',
    'status': 'lookup/radio',
    'bemerkungen_werkzeug': 'string/textarea',
  },
  'ausleihe': {
    'handwerker': 'applookup/select',
    'werkzeug': 'applookup/select',
    'ausleihdatum': 'date/datetimeminute',
    'geplantes_rueckgabedatum': 'date/date',
    'tatsaechliches_rueckgabedatum': 'date/date',
    'zustand_ausleihe': 'lookup/select',
    'zustand_rueckgabe': 'lookup/select',
    'bemerkungen_ausleihe': 'string/textarea',
  },
  'reparatur_wartung': {
    'vorgangsart': 'lookup/radio',
    'werkzeug': 'applookup/select',
    'handwerker': 'applookup/select',
    'startdatum': 'date/date',
    'geplantes_enddatum': 'date/date',
    'tatsaechliches_enddatum': 'date/date',
    'beschreibung': 'string/textarea',
    'status_vorgang': 'lookup/select',
    'kosten': 'number',
    'bemerkungen_rw': 'string/textarea',
  },
};

export const HUB_TOPOLOGY: Record<string, { field: string; entity: string }[]> = {
};

// Aliases for the pre-0.0.279 app keys (see 4c).
LOOKUP_OPTIONS['reparatur_&_wartung'] = LOOKUP_OPTIONS['reparatur_wartung'];
FIELD_TYPES['reparatur_&_wartung'] = FIELD_TYPES['reparatur_wartung'];

type StripLookup<T> = {
  [K in keyof T]: T[K] extends LookupValue | undefined ? string | LookupValue | undefined
    : T[K] extends LookupValue[] | undefined ? string[] | LookupValue[] | undefined
    : T[K];
};

// Helper Types for creating new records (lookup fields as plain strings for API)
export type CreateHandwerker = StripLookup<Handwerker['fields']>;
export type CreateWerkzeuge = StripLookup<Werkzeuge['fields']>;
export type CreateAusleihe = StripLookup<Ausleihe['fields']>;
export type CreateReparaturWartung = StripLookup<ReparaturWartung['fields']>;