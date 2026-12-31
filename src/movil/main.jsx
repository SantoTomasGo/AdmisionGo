import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../theme/tokens.css';
import './movil.css';
import './control.css';
// 31-12-2026: la app es solo el control remoto de los dos flujos (App.jsx queda guardada sin uso).
import ControlRemoto from './ControlRemoto.jsx';

// AdmisionGo Móvil: entrada propia (movil/index.html), separada de la plataforma de escritorio.
createRoot(document.getElementById('root')).render(<StrictMode><ControlRemoto /></StrictMode>);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {});
