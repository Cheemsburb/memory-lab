import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { SessionProvider } from './state/SessionContext';
import { App } from './app/App';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SessionProvider>
      <App />
    </SessionProvider>
  </StrictMode>,
);
