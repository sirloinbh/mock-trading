// The shared test setup (matchers, jsdom stand-ins, cleanup after each test) is the managed standard-setup.ts.
// Put what is specific to this app below it, for example resetting the app's own module state in an afterEach.
import './standard-setup';

import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

import { forgetQueryClient } from './query';

// Each test starts with an empty query cache (#213). The screens unmount first (this hook runs before the shared
// one), so no query still on the screen reads again from a cache that was just emptied.
afterEach(() => {
  cleanup();
  forgetQueryClient();
  // #41 The return period lives in the address; the next test starts on the default.
  window.history.replaceState(null, '', '/');
});
