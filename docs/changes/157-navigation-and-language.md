# #157 Reset scroll, set the page title and declare English on navigation

## Why

The app changes pages without a page load, so the next page opened at the old scroll position, a screen reader heard nothing, and every history entry had the same title. `<html lang="ko">` made a screen reader read the English interface with a Korean voice.

## Changes

- New `frontend/src/page-arrival.tsx`, rendered before the routes. Each page has the title `<page> · Mock Trading`. A page opened from a link or the menu starts at the top with the focus on its heading. Back and forward keep the browser's own scroll position.
- "Answer now" still ends on the keep-or-sell card: the card moves the focus after the page does.
- `frontend/index.html` declares `en`. Server text with Korean letters (security names, news titles and publishers, the pick's story and reasoning) gets `lang="ko"` from `langOf` in `format.ts`. It looks at the letters, because the same fields also hold English names such as `Apple Inc`.

## Limits

Korean names inside a sentence that is one string (a dialog title, an `aria-label`, a status message) are not marked: an attribute cannot carry a language for a part of its text.

## Check

`page-arrival.test.tsx`, the tests of the changed screens, ESLint, Prettier and typecheck. The e2e spec checks the language and the title in CI. See the PR for the browser check.

Browser check with mocked API data in headless Chrome, at 390×844 and 1440×900: from 3,000px down on Mock trading, the menu opens Overview at 0px with the focus on its heading; "Answer now" ends with the focus on "Keep or sell"; going back twice returns to 3,000px. The title was right at each step and the page did not overflow.
