import '@fontsource-variable/rubik';
import '@fontsource-variable/nunito';
import '@fontsource-variable/fredoka';
import '@krazy/ui/src/tokens.css';
import '@krazy/ui/src/base.css';
import '@krazy/ui/src/components.css';
import './styles/app.css';
import './styles/pixel.css';
import './styles/arcade.css';
import './styles/city.css';
import './styles/me.css';
import './styles/heat.css';
import './styles/meta.css';
import './styles/profile.css';
import './styles/games.css';
import './styles/hall.css';
import './styles/desktop.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { enterEra } from './app/era';
import { applyTheme } from './app/settings';
import { startUpdates } from './app/update';

// Offline support and update checks for the installed app (none inside the preview frame).
// Before the first paint, so a dark-mode page never flashes light.
applyTheme();
startUpdates();

// Ask the browser to keep Krazy's data even when the phone is low on space.
void navigator.storage?.persist?.().catch(() => undefined);

// The old progress goes before anything reads it.
void enterEra().then(() => {
  applyTheme();
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
});
