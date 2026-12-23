/**
 * Werkzeug-Rückgabe — 2-Schritt-Wizard.
 * Steps: 1) Offene Ausleihe wählen → 2) Rückgabe bestätigen & abschließen.
 * Reads: ausleihe, handwerker, werkzeuge. Writes: ausleihe (updateAusleiheEntry), werkzeuge (updateWerkzeugeEntry).
 * Composes: IntentWizardShell, EntitySelectStep.
 */

import { useState } from 'react';
import { format } from 'date-fns';
import { IconArrowBack, IconCheck, IconTool } from '@tabler/icons-react';
import { IntentWizardShell } from '@/components/blocks/IntentWizardShell';
import { EntitySelectStep } from '@/components/blocks/EntitySelectStep';
import { StatusBadge } from '@/components/blocks/StatusBadge';
import { useDashboardData } from '@/hooks/useDashboardData';
import { enrichAusleihe } from '@/lib/enrich';
import type { EnrichedAusleihe } from '@/types/enriched';
import { LOOKUP_OPTIONS } from '@/types/app';
import { LivingAppsService, extractRecordId } from '@/services/livingAppsService';
import { formatDate } from '@/lib/formatters';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { tx } from '@/i18n';

const ZUSTAND_OPTIONS = LOOKUP_OPTIONS['ausleihe']?.['zustand_rueckgabe'] ?? [];

export default function WerkzeugRueckgabePage() {
  const { ausleihe, handwerkerMap, werkzeugeMap, loading, error, fetchAll } = useDashboardData();

  const [step, setStep] = useState(1);
  const [selectedAusleihe, setSelectedAusleihe] = useState<EnrichedAusleihe | null>(null);

  // Step 2 form state
  const [rueckgabedatum, setRueckgabedatum] = useState(() => format(new Date(), 'yyyy-MM-dd'));
  const [zustandKey, setZustandKey] = useState(ZUSTAND_OPTIONS[0]?.key ?? '');
  const [bemerkungen, setBemerkungen] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const enriched = enrichAusleihe(ausleihe, { handwerkerMap, werkzeugeMap });

  // Only show open loans (no actual return date yet)
  const openAusleihen = enriched.filter(a => !a.fields.tatsaechliches_rueckgabedatum);

  const handleSelect = (id: string) => {
    const found = openAusleihen.find(a => a.record_id === id);
    if (found) {
      setSelectedAusleihe(found);
      setStep(2);
    }
  };

  const handleSubmit = async () => {
    if (!selectedAusleihe) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const werkzeugId = extractRecordId(selectedAusleihe.fields.werkzeug);

      await LivingAppsService.updateAusleiheEntry(selectedAusleihe.record_id, {
        tatsaechliches_rueckgabedatum: rueckgabedatum,
        zustand_rueckgabe: zustandKey || undefined,
        bemerkungen_ausleihe: bemerkungen || undefined,
      });

      if (werkzeugId) {
        await LivingAppsService.updateWerkzeugeEntry(werkzeugId, {
          status: 'verfuegbar',
        });
      }

      await fetchAll();
      setDone(true);
    } catch {
      setSubmitError(tx('Die Rückgabe konnte nicht gespeichert werden. Bitte erneut versuchen.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = () => {
    setSelectedAusleihe(null);
    setRueckgabedatum(format(new Date(), 'yyyy-MM-dd'));
    setZustandKey(ZUSTAND_OPTIONS[0]?.key ?? '');
    setBemerkungen('');
    setSubmitError(null);
    setDone(false);
    setStep(1);
  };

  return (
    <IntentWizardShell
      title={tx('Werkzeug zurückgeben')}
      subtitle={tx('Ausleihe abschließen und Werkzeug als verfügbar markieren')}
      steps={[{ label: tx('Ausleihe wählen') }, { label: tx('Rückgabe bestätigen') }]}
      currentStep={step}
      onStepChange={setStep}
      loading={loading}
      error={error}
      onRetry={fetchAll}
    >
      {/* Step 1: Select open loan */}
      {step === 1 && (
        <EntitySelectStep
          items={openAusleihen.map(a => ({
            id: a.record_id,
            title: a.werkzeugName || tx('Unbekanntes Werkzeug'),
            subtitle: [
              a.handwerkerName ? tx`Ausgeliehen von: ${a.handwerkerName}` : null,
              a.fields.ausleihdatum ? tx`Seit: ${formatDate(a.fields.ausleihdatum)}` : null,
              a.fields.geplantes_rueckgabedatum
                ? tx`Geplante Rückgabe: ${formatDate(a.fields.geplantes_rueckgabedatum)}`
                : null,
            ]
              .filter(Boolean)
              .join(' · '),
            status: a.fields.zustand_ausleihe
              ? { key: a.fields.zustand_ausleihe.key, label: a.fields.zustand_ausleihe.label }
              : undefined,
            icon: <IconTool size={20} className="text-primary" />,
          }))}
          onSelect={handleSelect}
          searchPlaceholder={tx('Nach Werkzeug oder Handwerker suchen …')}
          emptyText={
            openAusleihen.length === 0
              ? tx('Keine offenen Ausleihen vorhanden.')
              : tx('Keine Ausleihe gefunden.')
          }
          emptyIcon={<IconTool size={32} className="text-muted-foreground" />}
        />
      )}

      {/* Step 2: Confirm return */}
      {step === 2 && (
        <div className="space-y-6">
          {selectedAusleihe ? (
            <>
              {/* Summary of selected loan */}
              <div className="rounded-2xl border bg-card p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <p className="font-semibold text-foreground truncate">
                      {selectedAusleihe.werkzeugName || tx('Unbekanntes Werkzeug')}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {tx('Ausgeliehen von:')}{' '}
                      <span className="text-foreground">
                        {selectedAusleihe.handwerkerName || '—'}
                      </span>
                    </p>
                    {selectedAusleihe.fields.ausleihdatum && (
                      <p className="text-sm text-muted-foreground">
                        {tx('Ausleihdatum:')}{' '}
                        <span className="text-foreground">
                          {formatDate(selectedAusleihe.fields.ausleihdatum)}
                        </span>
                      </p>
                    )}
                    {selectedAusleihe.fields.geplantes_rueckgabedatum && (
                      <p className="text-sm text-muted-foreground">
                        {tx('Geplante Rückgabe:')}{' '}
                        <span className="text-foreground">
                          {formatDate(selectedAusleihe.fields.geplantes_rueckgabedatum)}
                        </span>
                      </p>
                    )}
                  </div>
                  {selectedAusleihe.fields.zustand_ausleihe && (
                    <StatusBadge
                      statusKey={selectedAusleihe.fields.zustand_ausleihe.key}
                      label={selectedAusleihe.fields.zustand_ausleihe.label}
                    />
                  )}
                </div>
              </div>

              {/* Return form */}
              <div className="rounded-2xl border bg-card p-4 space-y-4">
                <h3 className="font-semibold text-foreground">{tx('Rückgabedetails')}</h3>

                <div className="space-y-2">
                  <Label htmlFor="rueckgabedatum">{tx('Tatsächliches Rückgabedatum')}</Label>
                  <Input
                    id="rueckgabedatum"
                    type="date"
                    value={rueckgabedatum}
                    onChange={e => setRueckgabedatum(e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="zustand">{tx('Zustand bei Rückgabe')}</Label>
                  <Select
                    value={zustandKey || 'none'}
                    onValueChange={v => setZustandKey(v === 'none' ? '' : v)}
                  >
                    <SelectTrigger id="zustand">
                      <SelectValue placeholder={tx('Zustand wählen …')} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">{tx('Kein Zustand angegeben')}</SelectItem>
                      {ZUSTAND_OPTIONS.map(opt => (
                        <SelectItem key={opt.key} value={opt.key}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="bemerkungen">{tx('Bemerkungen')}</Label>
                  <Textarea
                    id="bemerkungen"
                    value={bemerkungen}
                    onChange={e => setBemerkungen(e.target.value)}
                    placeholder={tx('Optionale Hinweise zur Rückgabe …')}
                    rows={3}
                  />
                </div>
              </div>

              {submitError && (
                <p className="text-sm text-destructive rounded-lg bg-destructive/10 px-3 py-2">
                  {submitError}
                </p>
              )}

              {/* Actions */}
              <div className="flex flex-wrap gap-3">
                <Button
                  variant="outline"
                  onClick={() => setStep(1)}
                  disabled={submitting}
                  className="flex items-center gap-2"
                >
                  <IconArrowBack size={16} className="shrink-0" />
                  {tx('Andere Ausleihe wählen')}
                </Button>
                <Button
                  onClick={handleSubmit}
                  disabled={submitting || !rueckgabedatum}
                  className="flex items-center gap-2"
                >
                  <IconCheck size={16} className="shrink-0" />
                  {submitting ? tx('Wird gespeichert …') : tx('Rückgabe abschließen')}
                </Button>
              </div>
            </>
          ) : (
            /* Fallback if arriving on step 2 without a selection */
            <div className="text-center py-12 space-y-3">
              <p className="text-sm text-muted-foreground">
                {tx('Dieser Schritt braucht eine Auswahl aus Schritt 1.')}
              </p>
              <Button variant="outline" onClick={() => setStep(1)}>
                {tx('Neu starten')}
              </Button>
            </div>
          )}
        </div>
      )}

      {/* Success state — shown after submission */}
      {done && (
        <div className="rounded-2xl border bg-card p-8 text-center space-y-4">
          <div className="flex justify-center">
            <div className="rounded-full bg-primary/10 p-4">
              <IconCheck size={32} className="text-primary" />
            </div>
          </div>
          <div className="space-y-1">
            <h3 className="font-semibold text-foreground text-lg">{tx('Rückgabe erfolgreich')}</h3>
            <p className="text-sm text-muted-foreground">
              {selectedAusleihe?.werkzeugName} {tx('wurde zurückgegeben und ist wieder verfügbar.')}
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Button variant="outline" onClick={handleReset}>
              {tx('Weitere Rückgabe erfassen')}
            </Button>
            <Button asChild>
              <a href="#/">{tx('Zurück zum Dashboard')}</a>
            </Button>
          </div>
        </div>
      )}
    </IntentWizardShell>
  );
}
