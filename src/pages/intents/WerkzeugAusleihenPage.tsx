/**
 * Werkzeug Ausleihen — 3-Schritt-Wizard.
 * Steps: 1) Handwerker wählen → 2) Werkzeug wählen (nur verfügbare) → 3) Ausleihdetails erfassen & bestätigen.
 * Reads: handwerker, werkzeuge. Writes: ausleihe (createAusleiheEntry), werkzeuge (updateWerkzeugeEntry).
 * Composes: IntentWizardShell, EntitySelectStep.
 */
import { useState } from 'react';
import { format } from 'date-fns';
import { IconUser, IconTool, IconClipboardCheck, IconCheck } from '@tabler/icons-react';
import { IntentWizardShell } from '@/components/blocks/IntentWizardShell';
import { EntitySelectStep } from '@/components/blocks/EntitySelectStep';
import { StatusBadge } from '@/components/blocks/StatusBadge';
import { useDashboardData } from '@/hooks/useDashboardData';
import { LivingAppsService, createRecordUrl } from '@/services/livingAppsService';
import { APP_IDS, LOOKUP_OPTIONS } from '@/types/app';
import type { Handwerker, Werkzeuge } from '@/types/app';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent } from '@/components/ui/card';
import { tx } from '@/i18n';

const ZUSTAND_OPTIONS = LOOKUP_OPTIONS['ausleihe']?.['zustand_ausleihe'] ?? [];

export default function WerkzeugAusleihenPage() {
  const { handwerker, werkzeuge, loading, error, fetchAll } = useDashboardData();

  const [step, setStep] = useState(1);
  const [selectedHandwerker, setSelectedHandwerker] = useState<Handwerker | null>(null);
  const [selectedWerkzeug, setSelectedWerkzeug] = useState<Werkzeuge | null>(null);

  // Step 3 form state
  const [ausleihdatum, setAusleihdatum] = useState(
    format(new Date(), "yyyy-MM-dd'T'HH:mm")
  );
  const [geplanteRueckgabe, setGeplanteRueckgabe] = useState('');
  const [zustandKey, setZustandKey] = useState('none');
  const [bemerkungen, setBemerkungen] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const verfuegbareWerkzeuge = werkzeuge.filter(
    (w) => w.fields.status?.key === 'verfuegbar'
  );

  const handleHandwerkerSelect = (id: string) => {
    const found = handwerker.find((h) => h.record_id === id) ?? null;
    setSelectedHandwerker(found);
    setStep(2);
  };

  const handleWerkzeugSelect = (id: string) => {
    const found = werkzeuge.find((w) => w.record_id === id) ?? null;
    setSelectedWerkzeug(found);
    setStep(3);
  };

  const handleSubmit = async () => {
    if (!selectedHandwerker || !selectedWerkzeug) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      await LivingAppsService.createAusleiheEntry({
        handwerker: createRecordUrl(APP_IDS.HANDWERKER, selectedHandwerker.record_id),
        werkzeug: createRecordUrl(APP_IDS.WERKZEUGE, selectedWerkzeug.record_id),
        ausleihdatum,
        geplantes_rueckgabedatum: geplanteRueckgabe || undefined,
        zustand_ausleihe: zustandKey !== 'none' ? zustandKey : undefined,
        bemerkungen_ausleihe: bemerkungen || undefined,
      });
      await LivingAppsService.updateWerkzeugeEntry(selectedWerkzeug.record_id, {
        status: 'ausgeliehen',
      });
      await fetchAll();
      setDone(true);
    } catch (e) {
      setSubmitError(tx('Fehler beim Speichern. Bitte erneut versuchen.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = () => {
    setStep(1);
    setSelectedHandwerker(null);
    setSelectedWerkzeug(null);
    setAusleihdatum(format(new Date(), "yyyy-MM-dd'T'HH:mm"));
    setGeplanteRueckgabe('');
    setZustandKey('none');
    setBemerkungen('');
    setSubmitError(null);
    setDone(false);
  };

  return (
    <IntentWizardShell
      title={tx('Werkzeug ausleihen')}
      subtitle={tx('Handwerker und Werkzeug auswählen, Ausleihe anlegen')}
      steps={[
        { label: tx('Handwerker') },
        { label: tx('Werkzeug') },
        { label: tx('Details') },
      ]}
      currentStep={step}
      onStepChange={setStep}
      loading={loading}
      error={error}
      onRetry={fetchAll}
    >
      {/* Step 1: Handwerker wählen */}
      {step === 1 && (
        <EntitySelectStep
          items={handwerker.map((h) => ({
            id: h.record_id,
            title: [h.fields.vorname, h.fields.nachname].filter(Boolean).join(' ') || tx('(Kein Name)'),
            subtitle: [h.fields.personalnummer ? tx`Nr. ${h.fields.personalnummer}` : null, h.fields.abteilung]
              .filter(Boolean)
              .join(' · '),
            icon: <IconUser size={20} className="text-primary" />,
          }))}
          onSelect={handleHandwerkerSelect}
          searchPlaceholder={tx('Nach Name oder Personalnummer suchen …')}
          emptyText={tx('Kein Handwerker gefunden.')}
        />
      )}

      {/* Step 2: Werkzeug wählen */}
      {step === 2 && (
        <div className="space-y-4">
          {selectedHandwerker ? (
            <div className="flex items-center gap-2 px-1 text-sm text-muted-foreground">
              <IconUser size={14} className="shrink-0" />
              <span>
                {tx('Ausleihender:')}{' '}
                <span className="font-medium text-foreground">
                  {[selectedHandwerker.fields.vorname, selectedHandwerker.fields.nachname]
                    .filter(Boolean)
                    .join(' ')}
                </span>
              </span>
            </div>
          ) : (
            <div className="text-center py-12 space-y-3">
              <p className="text-sm text-muted-foreground">{tx('Dieser Schritt braucht die Auswahl aus Schritt 1.')}</p>
              <Button variant="outline" onClick={() => setStep(1)}>{tx('Neu starten')}</Button>
            </div>
          )}

          {selectedHandwerker && (
            <EntitySelectStep
              items={verfuegbareWerkzeuge.map((w) => ({
                id: w.record_id,
                title: w.fields.bezeichnung ?? tx('(Kein Name)'),
                subtitle: [
                  w.fields.inventarnummer ? tx`Nr. ${w.fields.inventarnummer}` : null,
                  w.fields.hersteller,
                  w.fields.modell,
                ]
                  .filter(Boolean)
                  .join(' · '),
                status: w.fields.status
                  ? { key: w.fields.status.key, label: w.fields.status.label }
                  : undefined,
                stats: w.fields.kategorie
                  ? [{ label: tx('Kategorie'), value: w.fields.kategorie.label }]
                  : undefined,
                icon: <IconTool size={20} className="text-primary" />,
              }))}
              onSelect={handleWerkzeugSelect}
              searchPlaceholder={tx('Nach Bezeichnung oder Inventarnummer suchen …')}
              emptyText={tx('Kein verfügbares Werkzeug gefunden.')}
            />
          )}
        </div>
      )}

      {/* Step 3: Ausleihdetails */}
      {step === 3 && (
        <div className="space-y-4">
          {selectedHandwerker && selectedWerkzeug ? (
            done ? (
              /* Success state */
              <div className="flex flex-col items-center gap-6 py-10 text-center">
                <div className="rounded-full bg-primary/10 p-4">
                  <IconCheck size={40} className="text-primary" />
                </div>
                <div className="space-y-1">
                  <h2 className="text-lg font-semibold">{tx('Ausleihe erfolgreich angelegt')}</h2>
                  <p className="text-sm text-muted-foreground">
                    <span className="font-medium">{selectedWerkzeug.fields.bezeichnung}</span> {tx('wurde an')}{' '}
                    <span className="font-medium">
                      {[selectedHandwerker.fields.vorname, selectedHandwerker.fields.nachname]
                        .filter(Boolean)
                        .join(' ')}
                    </span>{' '}
                    {tx('ausgeliehen und als „Ausgeliehen" markiert.')}
                  </p>
                </div>
                <div className="flex flex-wrap gap-3 justify-center">
                  <Button onClick={handleReset}>{tx('Neue Ausleihe anlegen')}</Button>
                  <Button variant="outline" asChild>
                    <a href="#/">{tx('Zurück zum Dashboard')}</a>
                  </Button>
                </div>
              </div>
            ) : (
              /* Details form */
              <div className="space-y-6">
                {/* Summary cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Card>
                    <CardContent className="p-4 flex items-start gap-3">
                      <IconUser size={18} className="shrink-0 mt-0.5 text-muted-foreground" />
                      <div className="min-w-0">
                        <p className="text-xs text-muted-foreground">{tx('Handwerker')}</p>
                        <p className="font-medium truncate">
                          {[selectedHandwerker.fields.vorname, selectedHandwerker.fields.nachname]
                            .filter(Boolean)
                            .join(' ')}
                        </p>
                        {selectedHandwerker.fields.abteilung && (
                          <p className="text-xs text-muted-foreground truncate">
                            {selectedHandwerker.fields.abteilung}
                          </p>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="p-4 flex items-start gap-3">
                      <IconTool size={18} className="shrink-0 mt-0.5 text-muted-foreground" />
                      <div className="min-w-0">
                        <p className="text-xs text-muted-foreground">{tx('Werkzeug')}</p>
                        <p className="font-medium truncate">{selectedWerkzeug.fields.bezeichnung}</p>
                        <div className="flex items-center gap-2 mt-0.5">
                          {selectedWerkzeug.fields.inventarnummer && (
                            <span className="text-xs text-muted-foreground">
                              {tx('Nr.')} {selectedWerkzeug.fields.inventarnummer}
                            </span>
                          )}
                          {selectedWerkzeug.fields.status && (
                            <StatusBadge
                              statusKey={selectedWerkzeug.fields.status.key}
                              label={selectedWerkzeug.fields.status.label}
                            />
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </div>

                {/* Detail fields */}
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-sm font-medium">
                    <IconClipboardCheck size={16} className="shrink-0 text-primary" />
                    {tx('Ausleihdetails')}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-sm font-medium" htmlFor="ausleihdatum">
                        {tx('Ausleihdatum')} <span className="text-destructive">*</span>
                      </label>
                      <Input
                        id="ausleihdatum"
                        type="datetime-local"
                        value={ausleihdatum}
                        onChange={(e) => setAusleihdatum(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-sm font-medium" htmlFor="rueckgabe">
                        {tx('Geplante Rückgabe')}
                      </label>
                      <Input
                        id="rueckgabe"
                        type="date"
                        value={geplanteRueckgabe}
                        onChange={(e) => setGeplanteRueckgabe(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-sm font-medium" htmlFor="zustand">
                      {tx('Zustand bei Ausleihe')}
                    </label>
                    <Select value={zustandKey} onValueChange={setZustandKey}>
                      <SelectTrigger id="zustand">
                        <SelectValue placeholder={tx('Zustand auswählen …')} />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">{tx('Kein Zustand angegeben')}</SelectItem>
                        {ZUSTAND_OPTIONS.map((opt) => (
                          <SelectItem key={opt.key} value={opt.key}>
                            {opt.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-sm font-medium" htmlFor="bemerkungen">
                      {tx('Bemerkungen')}
                    </label>
                    <Textarea
                      id="bemerkungen"
                      value={bemerkungen}
                      onChange={(e) => setBemerkungen(e.target.value)}
                      placeholder={tx('Optionale Hinweise zur Ausleihe …')}
                      rows={3}
                    />
                  </div>
                </div>

                {submitError && (
                  <p className="text-sm text-destructive">{submitError}</p>
                )}

                <div className="flex flex-wrap gap-3 pt-2">
                  <Button
                    onClick={handleSubmit}
                    disabled={submitting || !ausleihdatum}
                  >
                    {submitting ? tx('Wird gespeichert …') : tx('Ausleihe anlegen')}
                  </Button>
                  <Button variant="outline" onClick={() => setStep(2)} disabled={submitting}>
                    {tx('Zurück')}
                  </Button>
                </div>
              </div>
            )
          ) : (
            <div className="text-center py-12 space-y-3">
              <p className="text-sm text-muted-foreground">{tx('Dieser Schritt braucht die Auswahl aus Schritt 1 und 2.')}</p>
              <Button variant="outline" onClick={() => setStep(1)}>{tx('Neu starten')}</Button>
            </div>
          )}
        </div>
      )}
    </IntentWizardShell>
  );
}
