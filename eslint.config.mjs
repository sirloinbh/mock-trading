// Managed file. Edit it in sirloinbh/project-standards templates/app/
// The rules come from the @sirloinbh/eslint-config package. This file only passes in the plugins the app installed.
import js from '@eslint/js';
import { createConfig } from '@sirloinbh/eslint-config';
import prettier from 'eslint-config-prettier';
import jsxA11y from 'eslint-plugin-jsx-a11y-x';
import reactHooks from 'eslint-plugin-react-hooks';
import { reactRefresh } from 'eslint-plugin-react-refresh';
import importSort from 'eslint-plugin-simple-import-sort';
import globals from 'globals';
import tseslint from 'typescript-eslint';

import { iconImportConfig } from './frontend/src/lib/icon-rules.mjs';

// .standards/ holds central scripts copied as they are; the central repository checks them.
// boundaries is the registry flag features.boundaries (@sirloinbh/eslint-config 1.3.0, docs/engineering-handbook.md): routes do not
// import routes, only app.ts imports routes, features share only their index. It is off until the app has made its split.
// tsconfigRootDir turns on the type-aware rules (#244) for frontend/src and backend/src.
// iconImports is the design-system icon rule (frontend/src/lib/icon-rules.mjs): a lucide-react icon the shared icon map covers fails lint.
// lib/apps.ts is generated from the registry (the app's own `icon`), so it may import that icon directly.
// It goes through the option because ESLint keeps only the last no-restricted-imports value, so the boundary rules and the icon rule are merged.
// Input (components/ui) renders a native <input>, so a <label> wrapping it counts as labelled.
export default [
  ...createConfig(
    { js, tseslint, globals, reactHooks, reactRefresh, jsxA11y, importSort, prettier },
    { ignores: ['.standards/**'], tsconfigRootDir: import.meta.dirname, boundaries: false, iconImports: iconImportConfig({ ignores: ['**/lib/icons.ts', '**/lib/apps.ts'] }) },
  ),
  { settings: { 'jsx-a11y-x': { components: { Input: 'input' } } } },
];
