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

registerSW({ immediate: true });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
