import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { postulantes } from '../lib/datos.js';
import BuscadorEnviar from './BuscadorEnviar.jsx';

// Buscador de clientes en la barra de arriba, en el mismo lugar en todas las secciones (Eduardo, 29-12-2026).
// En Enviar información la página pone el suyo (carga al cliente); en las demás, elegir abre su ficha e historial.
export default function BuscadorGlobal() {
  const { pathname } = useLocation();
  const navegar = useNavigate();
  const [lista, setLista] = useState([]);
  useEffect(() => {
    let vivo = true;
    const cargar = () => postulantes.lista().then((l) => { if (vivo) setLista(l); }).catch(() => {});
    cargar();
    window.addEventListener('st-datos-cambio', cargar);
    return () => { vivo = false; window.removeEventListener('st-datos-cambio', cargar); };
  }, [pathname]);
  if (pathname.startsWith('/atender')) return null;
  return <BuscadorEnviar lista={lista} elegir={(p) => navegar(`/postulantes/${p.id}`)} textoElegir="Abrir ficha" />;
}
