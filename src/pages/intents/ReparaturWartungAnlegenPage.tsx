/**
 * Reparatur/Wartung anlegen — 2-Schritt-Wizard.
 * Steps: 1) Werkzeug wählen (alle außer 'ausgemustert') → 2) Vorgangsdetails erfassen & anlegen.
 * Reads: werkzeuge, handwerker. Writes: reparatur_wartung (createReparaturWartungEntry), werkzeuge (updateWerkzeugeEntry).
 * Composes: IntentWizardShell, EntitySelectStep, StatusBadge.
 */
import { useState } from 'react';
import { format } from 'date-fns';
import {
  IconTool,
  IconCheck,
} from '@tabler/icons-react';
import { IntentWizardShell } from '@/components/blocks/IntentWizardShell';
import { EntitySelectStep } from '@/components/blocks/EntitySelectStep';
import { StatusBadge } from '@/components/blocks/StatusBadge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { useDashboardData } from '@/hooks/useDashboardData';
import { LivingAppsService, createRecordUrl } from '@/services/livingAppsService';
import { formatDate } from '@/lib/formatters';
import { APP_IDS, LOOKUP_OPTIONS } from '@/types/app';
import type { Werkzeuge } from '@/types/app';
import { tx } from '@/i18n';

const VORGANGSART_OPTIONS = LOOKUP_OPTIONS['reparatur_wartung']?.['vorgangsart'] ?? [];
const STATUS_VORGANG_OPTIONS = LOOKUP_OPTIONS['reparatur_wartung']?.['status_vorgang'] ?? [];
const WERKZEUG_KATEGORIE_OPTIONS = LOOKUP_OPTIONS['werkzeuge']?.['kategorie'] ?? [];

export default function ReparaturWartungAnlegenPage() {
  const { werkzeuge, handwerker, loading, error, fetchAll } = useDashboardData();

  const [step, setStep] = useState(1);
  const [selectedWerkzeug, setSelectedWerkzeug] = useState<Werkzeuge | null>(null);

  // Step 2 form state
  const [vorgangsart, setVorgangsart] = useState(VORGANGSART_OPTIONS[0]?.key ?? 'wartung');
  const [startdatum, setStartdatum] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [geplantesEnddatum, setGeplantesEnddatum] = useState('');
  const [beschreibung, setBeschreibung] = useState('');
  const [handwerkerId, setHandwerkerId] = useState('none');
  const [statusVorgang, setStatusVorgang] = useState(STATUS_VORGANG_OPTIONS[0]?.key ?? 'offen');
  const [kosten, setKosten] = useState('');
  const [bemerkungenRw, setBemerkungenRw] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  // Eligible werkzeuge: alle außer 'ausgemustert'
  const eligibleWerkzeuge = werkzeuge.filter(
    w => w.fields.status?.key !== 'ausgemustert'
  );

  const handleSelectWerkzeug = (id: string) => {
    const found = eligibleWerkzeuge.find(w => w.record_id === id) ?? null;
    setSelectedWerkzeug(found);
    setStep(2);
  };

  const handleSubmit = async () => {
    if (!selectedWerkzeug) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const newWerkzeugStatus = vorgangsart === 'reparatur' ? 'in_reparatur' : 'in_wartung';

      const handwerkerUrl =
        handwerkerId && handwerkerId !== 'none'
          ? createRecordUrl(APP_IDS.HANDWERKER, handwerkerId)
          : undefined;

      await LivingAppsService.createReparaturWartungEntry({
        vorgangsart,
        werkzeug: createRecordUrl(APP_IDS.WERKZEUGE, selectedWerkzeug.record_id),
        handwerker: handwerkerUrl,
        startdatum,
        geplantes_enddatum: geplantesEnddatum || undefined,
        beschreibung: beschreibung || undefined,
        status_vorgang: statusVorgang,
        kosten: kosten ? Number(kosten) : undefined,
        bemerkungen_rw: bemerkungenRw || undefined,
      });

      await LivingAppsService.updateWerkzeugeEntry(selectedWerkzeug.record_id, {
        status: newWerkzeugStatus,
      });

      await fetchAll();
      setDone(true);
    } catch (e) {
      setSubmitError(tx('Fehler beim Anlegen des Vorgangs. Bitte erneut versuchen.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = () => {
    setStep(1);
    setSelectedWerkzeug(null);
    setVorgangsart(VORGANGSART_OPTIONS[0]?.key ?? 'wartung');
    setStartdatum(format(new Date(), 'yyyy-MM-dd'));
    setGeplantesEnddatum('');
    setBeschreibung('');
    setHandwerkerId('none');
    setStatusVorgang(STATUS_VORGANG_OPTIONS[0]?.key ?? 'offen');
    setKosten('');
    setBemerkungenRw('');
    setSubmitError(null);
    setDone(false);
  };

  return (
    <IntentWizardShell
      title={tx('Reparatur / Wartung anlegen')}
      subtitle={tx('Werkzeug auswählen und Vorgang erfassen')}
      steps={[{ label: tx('Werkzeug') }, { label: tx('Details') }]}
      currentStep={step}
      onStepChange={setStep}
      loading={loading}
      error={error}
      onRetry={fetchAll}
    >
      {/* Step 1: Werkzeug wählen */}
      {step === 1 && (
        <EntitySelectStep
          items={eligibleWerkzeuge.map(w => ({
            id: w.record_id,
            title: w.fields.bezeichnung ?? tx('(Kein Name)'),
            subtitle: [
              w.fields.inventarnummer ? tx`Nr. ${w.fields.inventarnummer}` : null,
              w.fields.hersteller ?? null,
              WERKZEUG_KATEGORIE_OPTIONS.find(o => o.key === w.fields.kategorie?.key)?.label ?? null,
            ]
              .filter(Boolean)
              .join(' · '),
            status: w.fields.status
              ? { key: w.fields.status.key, label: w.fields.status.label }
              : undefined,
            icon: <IconTool size={20} className="text-primary" />,
          }))}
          onSelect={handleSelectWerkzeug}
          searchPlaceholder={tx('Nach Bezeichnung oder Inventarnummer suchen …')}
          emptyText={tx('Keine Werkzeuge verfügbar (alle ausgemustert)')}
          emptyIcon={<IconTool size={32} className="text-muted-foreground" />}
        />
      )}

      {/* Step 2: Vorgangsdetails */}
      {step === 2 && (
        selectedWerkzeug ? (
          <div className="space-y-6 max-w-xl mx-auto">
            {/* Ausgewähltes Werkzeug */}
            <div className="rounded-2xl border bg-card p-4 flex items-start gap-3">
              <IconTool size={20} className="text-primary mt-0.5 shrink-0" />
              <div className="min-w-0">
                <p className="font-medium truncate">{selectedWerkzeug.fields.bezeichnung ?? tx('(Kein Name)')}</p>
                <div className="flex flex-wrap gap-2 mt-1 text-sm text-muted-foreground">
                  {selectedWerkzeug.fields.inventarnummer && (
                    <span>{tx('Nr.')} {selectedWerkzeug.fields.inventarnummer}</span>
                  )}
                  {selectedWerkzeug.fields.hersteller && (
                    <span>· {selectedWerkzeug.fields.hersteller}</span>
                  )}
                  {selectedWerkzeug.fields.status && (
                    <StatusBadge
                      statusKey={selectedWerkzeug.fields.status.key}
                      label={selectedWerkzeug.fields.status.label}
                    />
                  )}
                </div>
              </div>
              <Button
                variant="ghost"
                size="sm"
                className="ml-auto shrink-0"
                onClick={() => setStep(1)}
              >
                {tx('Ändern')}
              </Button>
            </div>

            {/* Vorgangsart */}
            <div className="space-y-2">
              <Label>{tx('Vorgangsart *')}</Label>
              <div className="flex gap-3 flex-wrap">
                {VORGANGSART_OPTIONS.map(opt => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setVorgangsart(opt.key)}
                    className={`flex-1 min-w-[120px] rounded-xl border p-3 text-center text-sm font-medium transition-colors ${
                      vorgangsart === opt.key
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-border bg-card text-foreground hover:bg-secondary'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Startdatum */}
            <div className="space-y-2">
              <Label htmlFor="startdatum">{tx('Startdatum *')}</Label>
              <Input
                id="startdatum"
                type="date"
                value={startdatum}
                onChange={e => setStartdatum(e.target.value)}
              />
            </div>

            {/* Geplantes Enddatum */}
            <div className="space-y-2">
              <Label htmlFor="geplantes_enddatum">{tx('Geplantes Enddatum')}</Label>
              <Input
                id="geplantes_enddatum"
                type="date"
                value={geplantesEnddatum}
                onChange={e => setGeplantesEnddatum(e.target.value)}
                min={startdatum}
              />
            </div>

            {/* Beschreibung */}
            <div className="space-y-2">
              <Label htmlFor="beschreibung">{tx('Beschreibung')}</Label>
              <Textarea
                id="beschreibung"
                value={beschreibung}
                onChange={e => setBeschreibung(e.target.value)}
                placeholder={tx('Was soll repariert oder gewartet werden?')}
                rows={3}
              />
            </div>

            {/* Handwerker */}
            <div className="space-y-2">
              <Label htmlFor="handwerker">{tx('Zuständiger Handwerker')}</Label>
              <Select value={handwerkerId} onValueChange={setHandwerkerId}>
                <SelectTrigger id="handwerker">
                  <SelectValue placeholder={tx('Handwerker auswählen (optional)')} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">{tx('Kein Handwerker')}</SelectItem>
                  {handwerker.map(h => (
                    <SelectItem key={h.record_id} value={h.record_id}>
                      {[h.fields.vorname, h.fields.nachname].filter(Boolean).join(' ') || h.record_id}
                      {h.fields.abteilung ? ` · ${h.fields.abteilung}` : ''}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Status Vorgang */}
            <div className="space-y-2">
              <Label htmlFor="status_vorgang">{tx('Status des Vorgangs *')}</Label>
              <Select value={statusVorgang} onValueChange={setStatusVorgang}>
                <SelectTrigger id="status_vorgang">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {STATUS_VORGANG_OPTIONS.map(opt => (
                    <SelectItem key={opt.key} value={opt.key}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Kosten */}
            <div className="space-y-2">
              <Label htmlFor="kosten">{tx('Geschätzte Kosten (€)')}</Label>
              <Input
                id="kosten"
                type="number"
                min="0"
                step="0.01"
                value={kosten}
                onChange={e => setKosten(e.target.value)}
                placeholder="0,00"
              />
            </div>

            {/* Bemerkungen */}
            <div className="space-y-2">
              <Label htmlFor="bemerkungen_rw">{tx('Bemerkungen')}</Label>
              <Textarea
                id="bemerkungen_rw"
                value={bemerkungenRw}
                onChange={e => setBemerkungenRw(e.target.value)}
                placeholder={tx('Weitere Hinweise zum Vorgang …')}
                rows={2}
              />
            </div>

            {/* Statushinweis */}
            <div className="rounded-xl border border-border bg-secondary/50 px-4 py-3 text-sm text-muted-foreground">
              {tx('Nach dem Anlegen wird der Werkzeugstatus automatisch auf')}{' '}
              <span className="font-medium text-foreground">
                {vorgangsart === 'reparatur' ? tx('In Reparatur') : tx('In Wartung')}
              </span>{' '}
              {tx('gesetzt.')}
            </div>

            {submitError && (
              <p className="text-sm text-destructive">{submitError}</p>
            )}

            <div className="flex flex-wrap gap-3 pt-2">
              <Button variant="outline" onClick={() => setStep(1)} disabled={submitting}>
                {tx('Zurück')}
              </Button>
              <Button
                onClick={handleSubmit}
                disabled={submitting || !startdatum || !vorgangsart}
                className="flex-1"
              >
                {submitting ? tx('Wird angelegt …') : tx('Vorgang anlegen')}
              </Button>
            </div>
          </div>
        ) : (
          <div className="text-center py-12 space-y-3">
            <p className="text-sm text-muted-foreground">
              {tx('Dieser Schritt braucht ein ausgewähltes Werkzeug aus Schritt 1.')}
            </p>
            <Button variant="outline" onClick={() => setStep(1)}>
              {tx('Neu starten')}
            </Button>
          </div>
        )
      )}

      {/* Erfolgsanzeige */}
      {done && (
        <div className="text-center py-16 space-y-4">
          <div className="flex justify-center">
            <div className="rounded-full bg-primary/10 p-4">
              <IconCheck size={40} className="text-primary" />
            </div>
          </div>
          <h2 className="text-xl font-semibold">{tx('Vorgang angelegt')}</h2>
          <p className="text-sm text-muted-foreground max-w-xs mx-auto">
            {tx('Der')} {vorgangsart === 'reparatur' ? tx('Reparatur') : tx('Wartungs')}{tx('vorgang wurde erfolgreich erfasst und der Werkzeugstatus aktualisiert.')}
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Button variant="outline" onClick={handleReset}>
              {tx('Weiteren Vorgang anlegen')}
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
