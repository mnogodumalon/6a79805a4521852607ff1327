import type { EnrichedAusleihe, EnrichedReparaturWartung } from '@/types/enriched';
import type { Ausleihe, Handwerker, ReparaturWartung, Werkzeuge } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import { displayPart } from '@/lib/journey/rules';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function resolveDisplay(url: unknown, map: Map<string, any>, ...fields: string[]): string {
  if (!url) return '';
  const id = extractRecordId(url);
  if (!id) return '';
  const r = map.get(id);
  if (!r) return '';
  return fields.map(f => displayPart(r.fields[f])).filter(Boolean).join(' ').trim();
}

interface AusleiheMaps {
  handwerkerMap: Map<string, Handwerker>;
  werkzeugeMap: Map<string, Werkzeuge>;
}

export function enrichAusleihe(
  ausleihe: Ausleihe[],
  maps: AusleiheMaps
): EnrichedAusleihe[] {
  return ausleihe.map(r => ({
    ...r,
    handwerkerName: resolveDisplay(r.fields.handwerker, maps.handwerkerMap, 'vorname', 'nachname'),
    werkzeugName: resolveDisplay(r.fields.werkzeug, maps.werkzeugeMap, 'bezeichnung'),
  }));
}

interface ReparaturWartungMaps {
  werkzeugeMap: Map<string, Werkzeuge>;
  handwerkerMap: Map<string, Handwerker>;
}

export function enrichReparaturWartung(
  reparaturWartung: ReparaturWartung[],
  maps: ReparaturWartungMaps
): EnrichedReparaturWartung[] {
  return reparaturWartung.map(r => ({
    ...r,
    werkzeugName: resolveDisplay(r.fields.werkzeug, maps.werkzeugeMap, 'bezeichnung'),
    handwerkerName: resolveDisplay(r.fields.handwerker, maps.handwerkerMap, 'vorname', 'nachname'),
  }));
}
