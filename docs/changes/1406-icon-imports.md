# Import icons from the shared icon map (sirloinbh/project-standards#1406)

The central ESLint config is about to turn on the design-system icon rule (`iconImportConfig()`): importing a `lucide-react` icon that `lib/icons.ts` already covers fails lint. This app had imports the rule flags, so they now come from `lib/icons`:

- `frontend/src/app.tsx`

Same glyphs where the map points at the same icon; no behaviour change. Checked with the new config: eslint and `npm run typecheck` pass.
