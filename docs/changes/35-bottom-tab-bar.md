# Use a bottom tab bar on the phone (#35)

## Why

Overview, Mock trading and Settings sat behind a top-bar menu button on a phone. They are the app's three top-level places, so they belong in a bottom tab bar where the thumb is (UI Pattern Atlas: bottom navigation).

## Changes

- `frontend/src/app.tsx`: the app shell uses `navigation="adaptive"` (design-system 1.3.0): a bottom tab bar under 768px, a navigation rail from 768px, the sidebar from 1280px. Three pages fit in the bar, so it has no "More" tab and the top bar's menu button is hidden.
- `e2e/support/main-menu.ts`: the helper opens the "More" tab only when it is visible; otherwise it returns the visible "Main menu" landmark (the tab bar on a phone).
- `frontend/src/app.test.tsx`: a test for the three tabs and the current page mark.

## Checks

- `npm run check` (see the PR). The browser tests run in CI; this PC has no local Playwright.
