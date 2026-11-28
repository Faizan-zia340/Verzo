import React from 'react';
import ReactDOM from 'react-dom/client';
import { HelmetProvider } from 'react-helmet-async';
import App from './App.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import './styles/index.css';

// Theme read is guarded: a storage throw (private mode) must not blank
// the page before React mounts (the index.html inline script has the
// same guard).
let prefersDark = false;
try {
  const savedTheme = localStorage.getItem('penlix-theme');
  prefersDark = savedTheme === 'dark' || (!savedTheme && window.matchMedia('(prefers-color-scheme: dark)').matches);
} catch {
  prefersDark = false;
}
document.documentElement.classList.toggle('dark', prefersDark);

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <HelmetProvider>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </HelmetProvider>
  </React.StrictMode>
);
