import '@fontsource-variable/rubik';
import '@fontsource-variable/nunito';
import '@fontsource-variable/fredoka';
import '@krazy/ui/src/tokens.css';
import '@krazy/ui/src/base.css';
import '@krazy/ui/src/components.css';
import './styles/app.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import { App } from './app/App';

// Offline support for the installed app. Skipped inside the preview frame, which allows no service worker.
if (!import.meta.env.VITE_PREVIEW && 'serviceWorker' in navigator) {
  try {
    registerSW({ immediate: true });
  } catch {
    /* offline cache unavailable; the app still runs */
  }
}

// Ask the browser to keep Krazy's data even when the phone is low on space.
void navigator.storage?.persist?.().catch(() => undefined);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
