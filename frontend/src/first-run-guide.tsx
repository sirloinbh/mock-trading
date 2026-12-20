import { type FormEvent, type ReactNode, useEffect, useState } from 'react';

import { WelcomeScreen } from './components/onboarding/welcome-screen';
import { Button } from './components/ui/button';
import { Input } from './components/ui/input';
import { Label } from './components/ui/label';
import { getSettings, saveSettings, suggestSettings, type UserSettings } from './lib/user-settings';

// The first-run guide (#1327): until a person has saved their settings, show what Mock Trading does, then the settings
// form with the browser's time zone filled in. The server says `saved: false` for a user who has chosen nothing.
// "Skip for now" is remembered in this browser only, so the person is not asked on every visit; the owner's
// defaults stay in force. A failed load never blocks the app: the guide only shows on a clear `saved: false`.
export const SKIPPED_KEY = 'mock-trading:first-run-skipped';

type Step = 'checking' | 'welcome' | 'form' | 'done';

function skipped(): boolean {
  try {
    return localStorage.getItem(SKIPPED_KEY) === '1';
  } catch {
    return false;
  }
}

export function FirstRunGuide({ children }: { children: ReactNode }) {
  const [step, setStep] = useState<Step>('checking');
  useEffect(() => {
    let live = true;
    getSettings()
      .then(({ saved }) => {
        if (live) setStep(saved || skipped() ? 'done' : 'welcome');
      })
      .catch(() => {
        if (live) setStep('done');
      });
    return () => {
      live = false;
    };
  }, []);

  // While the first answer is on its way the app shows as usual: most people have saved their settings, so they
  // never see a blank screen, and a new person sees the guide as soon as the server says `saved: false`.
  if (step === 'done' || step === 'checking') return children;
  if (step === 'welcome') {
    return (
      <WelcomeScreen
        title="Welcome to Mock Trading"
        description="Practice trading with a mock account and see how your picks would have done."
        highlights={[
          'Place mock buy and sell orders',
          'Follow your positions and daily picks',
          'Back up your accounts in Settings',
        ]}
        onStart={() => setStep('form')}
        onSkip={() => {
          try {
            localStorage.setItem(SKIPPED_KEY, '1');
          } catch {
            // The guide may show again next visit.
          }
          setStep('done');
        }}
      />
    );
  }
  return <SettingsForm onSaved={() => setStep('done')} />;
}

function SettingsForm({ onSaved }: { onSaved: () => void }) {
  const [values, setValues] = useState<UserSettings>(() => suggestSettings());
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await saveSettings({ ...values, currency: values.currency.trim().toUpperCase() });
      onSaved();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'The settings could not be saved.');
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={(event) => void submit(event)}
      className="mx-auto flex max-w-md flex-col gap-4 py-8"
    >
      <h1 className="text-title font-semibold">Your settings</h1>
      <div className="flex flex-col gap-1">
        <Label htmlFor="settings-time-zone">Time zone</Label>
        <Input
          id="settings-time-zone"
          value={values.timeZone}
          onChange={(event) => setValues({ ...values, timeZone: event.target.value })}
        />
      </div>
      <div className="flex flex-col gap-1">
        <Label htmlFor="settings-currency">Currency</Label>
        <Input
          id="settings-currency"
          value={values.currency}
          maxLength={3}
          onChange={(event) => setValues({ ...values, currency: event.target.value })}
        />
      </div>
      {error ? (
        <p role="alert" className="text-body-sm text-destructive">
          {error}
        </p>
      ) : null}
      <Button type="submit" disabled={busy}>
        Save and continue
      </Button>
    </form>
  );
}
