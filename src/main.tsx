import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { App } from './App';
import {
  initInstallPromptListener,
  registerProductionServiceWorker,
} from './utils/pwa';

initInstallPromptListener();
registerProductionServiceWorker();

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Elemen #root tidak ditemukan.');
}

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>
);
