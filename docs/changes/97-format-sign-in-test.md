# #97 Format the sign-in test

- Issue: https://github.com/sirloinbh/mock-trading/issues/97
- Branch: `fix/97-format-sign-in-test`

The sync PR (#95) added the account fields to the `/api/me` sign-in test on one line. Prettier wants several lines, so `ci / verify` failed on main. Only the formatting of `backend/test/sign-in.test.ts` changed.

Verification: `prettier --check backend/test/sign-in.test.ts` passes.
