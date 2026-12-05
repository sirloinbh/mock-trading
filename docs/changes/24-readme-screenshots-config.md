# README screenshots config (#24)

- `e2e/readme-screenshots.config.ts`: the screens (Overview, Mock trading) and a seed that opens one mock account with a fake 10,000,000 KRW. The managed spec (`e2e/readme-screenshots.spec.ts`, from the sync) reads it.
- The screenshots workflow then writes `docs/screenshots/*.png` and opens a PR; the README links two of them once they exist.
- User step: Settings > Actions > General > "Allow GitHub Actions to create and approve pull requests", then run the `screenshots` workflow once.
