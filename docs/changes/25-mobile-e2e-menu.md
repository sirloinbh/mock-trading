# #25 Open the main menu sheet in the phone-width e2e run

## Why

The phone-width Playwright project (project-standards#1349) failed one spec: on a phone the main menu is a sheet behind "Open menu", so the spec could not find the Overview link in the hidden sidebar.

## Changes

| File                       | Change                                                                              |
| -------------------------- | ----------------------------------------------------------------------------------- |
| `e2e/support/main-menu.ts` | `openMainMenu(page)`: opens the sheet on a phone, uses the sidebar on a wide screen |
| `e2e/mock-trading.spec.ts` | Uses the helper                                                                     |

## Notes

The other mobile specs already pass. `features.mobileE2e` stays off until the design-system 1.2.2 pin (AppShell top bar at 320px) reaches the app; then it is turned on in the registry and #25 is closed.
