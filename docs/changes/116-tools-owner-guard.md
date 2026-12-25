# #116 Apply the owner-only guard to /internal/tools while RLS is bypassed

## Why

While the database role skips row-level security, `userScope` keeps every user but the owner out of `/api`. The AI tool routes are mounted outside `/api`, so they got no such check, and `list_holdings` had no `user_id` condition of its own. With the shipped compose file the role is a superuser, so a valid shared-ai token for any `sub` with scope `mock-trading:read` listed the owner's held securities (symbol, name, market, currency; no amounts).

## Changes

| File                                                                           | Change                                                                                                                                                                                      |
| ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `backend/src/user-scope.ts`                                                    | `toolsAsCaller(list, access?)` answers 403 ("This account has no access to this yet") when `access.isolated` is false and the caller is not `access.ownerUserId`. Read and write tools both |
| `backend/src/app.ts`                                                           | Passes `options.access` to `toolsAsCaller`                                                                                                                                                  |
| `backend/src/ai-tools.ts`                                                      | `listHeldSecurities` adds `a.user_id = coalesce(nullif(current_setting('app.user_id', true), ''), 'local')`, the same default the column uses, so the tool no longer relies on RLS alone    |
| `backend/test/user-scope.test.ts`, `backend/test/ai-tools.integration.test.ts` | A non-owner is refused while the role is not isolated and runs when it is; another user's open account is not listed                                                                        |

## Notes

`CallError` in `standard/tools.ts` is not exported (a managed file), so the guard throws `HttpError(403)`; the app error handler answers it as JSON like any other route.

## Check

`npm run check` and CI. The integration test needs `TEST_DATABASE_URL`.
