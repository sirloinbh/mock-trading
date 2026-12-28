# The backup restore route is owner-only (#164)

## What changed

- `requireOwner(access)` is mounted on `/api/backup/restore`, as on the KakaoTalk routes and the pick run. The export is unchanged.

## Tests

`backend/test/user-scope.test.ts`: another user gets 403 on the restore in any letter case and nothing is read or written.
