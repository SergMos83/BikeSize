import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';
import { initMetrika } from './shared/analytics/metrika';

const container = document.getElementById('root');
if (!container) throw new Error('Root element #root not found');

// Production-only, privacy-safe analytics bootstrap (no-op in dev / without id).
initMetrika();

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

