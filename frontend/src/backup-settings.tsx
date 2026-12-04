import { useQueryClient } from '@tanstack/react-query';

import { BackupSection } from './components/backup-section/backup-section';
import { Card, CardContent } from './components/ui/card';
import { requestJson } from './lib/api';

// #29 Settings: download everything as one JSON file, and restore such a file into an empty database (a new install
// or the target of a move). The server refuses a restore when trading data already exists or the file is newer.

const exportName = () => `mock-trading-backup-${new Date().toISOString().slice(0, 10)}.json`;

export function BackupSettings() {
  const client = useQueryClient();

  const onExport = async () => JSON.stringify(await requestJson<unknown>('/api/backup'), null, 2);

  const onImport = async (file: File) => {
    let body: unknown;
    try {
      body = JSON.parse(await file.text());
    } catch {
      throw new Error('This file is not a valid JSON backup');
    }
    await requestJson('/api/backup/restore', { method: 'POST', body });
    // Every screen shows the restored data now.
    await client.invalidateQueries();
  };

  return (
    <Card>
      <CardContent>
        <BackupSection
          title="Backup"
          description="Download accounts, orders, positions, notes and picks as one file, or restore such a file. A restore works only on a database with no trading data yet."
          fileName={exportName()}
          onExport={onExport}
          onImport={onImport}
          exportLabel="Download backup"
          importLabel="Restore backup"
          confirmTitle="Restore this backup?"
          confirmDescription="The file's accounts, orders, positions, notes and picks are added. This only works when nothing is stored yet; otherwise the server refuses."
          confirmLabel="Restore"
          exportedText="Backup downloaded."
          importedText="Backup restored."
        />
      </CardContent>
    </Card>
  );
}
