// AUTOMATICALLY GENERATED TYPES - DO NOT EDIT

export type LookupValue = { key: string; label: string };
export type GeoLocation = { lat: number; long: number; info?: string };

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
    handwerker?: string; // applookup -> URL zu 'Handwerker' Record
    werkzeug?: string; // applookup -> URL zu 'Werkzeuge' Record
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
    werkzeug?: string; // applookup -> URL zu 'Werkzeuge' Record
    handwerker?: string; // applookup -> URL zu 'Handwerker' Record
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
    kategorie: [{ key: "messgeraet", label: "Messgerät" }, { key: "handwerkzeug", label: "Handwerkzeug" }, { key: "elektrowerkzeug", label: "Elektrowerkzeug" }, { key: "pruefgeraet", label: "Prüfgerät" }, { key: "sonstiges", label: "Sonstiges" }],
    status: [{ key: "verfuegbar", label: "Verfügbar" }, { key: "ausgeliehen", label: "Ausgeliehen" }, { key: "in_reparatur", label: "In Reparatur" }, { key: "in_wartung", label: "In Wartung" }, { key: "ausgemustert", label: "Ausgemustert" }],
  },
  'ausleihe': {
    zustand_ausleihe: [{ key: "einwandfrei", label: "Einwandfrei" }, { key: "leichte_gebrauchsspuren", label: "Leichte Gebrauchsspuren" }, { key: "starke_gebrauchsspuren", label: "Starke Gebrauchsspuren" }, { key: "beschaedigt", label: "Beschädigt" }],
    zustand_rueckgabe: [{ key: "einwandfrei", label: "Einwandfrei" }, { key: "leichte_gebrauchsspuren", label: "Leichte Gebrauchsspuren" }, { key: "starke_gebrauchsspuren", label: "Starke Gebrauchsspuren" }, { key: "beschaedigt", label: "Beschädigt" }],
  },
  'reparatur_wartung': {
    vorgangsart: [{ key: "wartung", label: "Wartung" }, { key: "reparatur", label: "Reparatur" }],
    status_vorgang: [{ key: "offen", label: "Offen" }, { key: "in_bearbeitung", label: "In Bearbeitung" }, { key: "abgeschlossen", label: "Abgeschlossen" }],
  },
};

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