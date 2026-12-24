import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../theme/tokens.css';
import './movil.css';
import App from './App.jsx';

// AdmisionGo Móvil: entrada propia (movil/index.html), separada de la plataforma de escritorio.
createRoot(document.getElementById('root')).render(<StrictMode><App /></StrictMode>);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {});
