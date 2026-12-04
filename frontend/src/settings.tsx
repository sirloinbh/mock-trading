import { BackupSettings } from './backup-settings';
import type { Health } from './health';
import { KakaoSettings } from './kakao-settings';
import { Page } from './page';

// The Kakao login returns here (`/settings?kakao=connected|failed`, backend/src/kakao/router.ts).
export function SettingsPage({ health }: { health: Health }) {
  return (
    <Page title="Settings" health={health}>
      <KakaoSettings />
      <BackupSettings />
    </Page>
  );
}
