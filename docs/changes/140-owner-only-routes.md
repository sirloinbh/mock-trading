# The KakaoTalk routes and the pick run are guarded as owner-only (#140)

## What changed

- `requireOwner(access)` in `backend/src/user-scope.ts` is mounted on `/api/kakao` and on `POST /api/picks/run`, in every database mode. It replaces the path-prefix list in `userScope`.

## Tests

`backend/test/user-scope.test.ts`: another user gets 403 on both routes in any letter case and nothing is read or written; the owner still reaches them.
