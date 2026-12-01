import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import './index.css';
import { applyAccentTheme, loadAccentTheme, applyVisualStyle, loadVisualStyle } from './utils/themes';

applyAccentTheme(loadAccentTheme());
applyVisualStyle(loadVisualStyle());

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
