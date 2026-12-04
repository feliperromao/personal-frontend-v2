import React from 'react';
import ReactDOM from 'react-dom/client';
import { CssBaseline, ThemeProvider } from '@mui/material';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { GlobalStateProvider } from './GlobalState';
import { PwaProvider } from './platform/PwaContext';
import { appTheme } from './theme';
import './index.css';

window.addEventListener('vite:preloadError', () => {
  if (!navigator.onLine) return;

  // Retry once per build in this tab so a missing chunk cannot cause a reload loop.
  const reloadKey = 'last-chunk-reload';
  try {
    if (sessionStorage.getItem(reloadKey) === import.meta.url) return;
    sessionStorage.setItem(reloadKey, import.meta.url);
  } catch {
    return;
  }

  window.location.reload();
});

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ThemeProvider theme={appTheme}>
      <CssBaseline />
      <PwaProvider>
        <GlobalStateProvider>
          <BrowserRouter>
            <App />
          </BrowserRouter>
        </GlobalStateProvider>
      </PwaProvider>
    </ThemeProvider>
  </React.StrictMode>,
);
