import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';
import { initYandexMetrika } from './shared/analytics/telemetry';

const container = document.getElementById('root');
if (!container) throw new Error('Root element #root not found');

// Production-only, privacy-safe analytics bootstrap (no-op in dev / without id).
// Strips the Telegram launch hash before the first sanitized `hit`.
initYandexMetrika();

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

