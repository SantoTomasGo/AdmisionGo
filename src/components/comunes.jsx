import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { ESTADOS_DATO } from '../lib/formato.js';

// Logo oficial servido desde el sitio institucional (no recreado). Ver docs/identidad-visual.md
export const LOGO_ST = 'https://www.santotomas.cl/web/wp-content/themes/institucional/images/logos/logo-st-horizontal.svg';

export const AppCtx = createContext(null);
export const useApp = () => useContext(AppCtx);

export function EstadoDato({ estado }) {
  const e = ESTADOS_DATO[estado] ?? ESTADOS_DATO.pendiente;
  return <span className={`badge ${e.clase}`} title="Estado de verificación del dato">{e.etiqueta}</span>;
}

export function Fuente({ url, fecha }) {
  if (!url) return <span className="suave peq">Sin fuente registrada</span>;
  let host = url;
  try { host = new URL(url).hostname.replace(/^www\./, ''); } catch { /* url no estándar */ }
  return <span className="suave peq">Fuente: <a href={url} target="_blank" rel="noreferrer">{host}</a>{fecha ? ` · consultada ${new Date(fecha + 'T12:00:00').toLocaleDateString('es-CL')}` : ''}</span>;
}

export function useCarga(fn, deps = []) {
  const [estado, setEstado] = useState({ cargando: true, datos: null, error: null });
  const recargar = useCallback(() => {
    setEstado((e) => ({ ...e, cargando: true }));
    return fn().then((datos) => setEstado({ cargando: false, datos, error: null }))
      .catch((error) => setEstado({ cargando: false, datos: null, error }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => { recargar(); }, [recargar]);
  return { ...estado, recargar };
}

export function Carga({ estado, children }) {
  if (estado.cargando && !estado.datos) return <div className="vacio">Cargando…</div>;
  if (estado.error) return <div className="aviso">Error: {estado.error.message}</div>;
  return children(estado.datos);
}

export function Campo({ label, children, ancho }) {
  return <label style={ancho ? { gridColumn: `span ${ancho}` } : undefined}>{label}{children}</label>;
}
