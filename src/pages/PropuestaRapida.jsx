import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { catalogo, postulantes, propuestas, interacciones } from '../lib/datos.js';
import { useApp, EstadoDato } from '../components/comunes.jsx';
import { calcular, propuestaHtml, propuestaTexto, propuestaWhatsApp } from '../lib/propuesta.js';
import { enviarWhatsApp } from '../lib/whatsapp.js';
import { elegirValor, avisoValor, duracionTexto } from '../lib/plantillas.js';
import { copiarHtml, copiarTexto } from '../lib/portapapeles.js';
import { normalizarTexto, pesos, telefonoWhatsApp } from '../lib/formato.js';
import { validarRut } from '../lib/rut.js';

const CLIENTE = { nombre: '', telefono: '', email: '', rut: '' };

// Pantalla principal: cliente → programa → ajustes → propuesta lista para Outlook, WhatsApp o PDF.
export default function PropuestaRapida() {
  const { carreras, perfil, avisar } = useApp();
  const nav = useNavigate();
  const [params] = useSearchParams();
  // Datos enviados por la extensión (?nombre=&telefono=&email=&rut=&programa=)
  const [cliente, setCliente] = useState(() => ({ ...CLIENTE, ...Object.fromEntries(Object.keys(CLIENTE).map((k) => [k, params.get(k) ?? ''])) }));
  const [existente, setExistente] = useState(null);
  const [lista, setLista] = useState([]);
  const [conValores, setConValores] = useState(new Set());
  const [q, setQ] = useState(params.get('programa') ?? '');
  const [soloOnline, setSoloOnline] = useState(!params.get('programa'));
  const [inst, setInst] = useState('');
  const [carreraId, setCarreraId] = useState(null);
  const [valores, setValores] = useState([]);
  const [cond, setCond] = useState({ descArancel: '', descMatricula: '' });
  const [mensaje, setMensaje] = useState('');
  const [guardada, setGuardada] = useState(null);

  useEffect(() => {
    postulantes.lista().then(setLista).catch(() => {});
    catalogo.todosValores().then((v) => setConValores(new Set(v.map((x) => x.carrera_id)))).catch(() => {});
  }, []);
  useEffect(() => { setGuardada(null); if (carreraId) catalogo.valores(carreraId).then(setValores); else setValores([]); }, [carreraId]);

  const carrera = carreras.find((c) => c.id === carreraId) ?? null;
  const valor = elegirValor(valores, { sede: existente?.sede, jornada: existente?.jornada });
  const k = calcular(valor, cond);
  const opciones = useMemo(() => {
    const n = normalizarTexto(q);
    return carreras.filter((c) => (!soloOnline || c.modalidades?.includes('Online')) && (!inst || c.institucion === inst)
      && (!n || normalizarTexto(`${c.nombre} ${c.titulo ?? ''} ${c.area ?? ''}`).includes(n)))
      .sort((a, b) => Number(conValores.has(b.id)) - Number(conValores.has(a.id)) || a.nombre.localeCompare(b.nombre, 'es'));
  }, [carreras, q, soloOnline, inst, conValores]);

  const ejecutivo = { nombre: perfil?.nombre, cargo: perfil?.cargo, correo: perfil?.correo };
  const datos = carrera ? { cliente, carrera, valor, condiciones: cond, mensaje, ejecutivo } : null;
  const listos = Boolean(carrera && cliente.nombre.trim());
  const set = (k2) => (e) => { setCliente({ ...cliente, [k2]: e.target.value }); setGuardada(null); };

  function elegirExistente(id) {
    const p = lista.find((x) => x.id === id);
    setExistente(p ?? null);
    setGuardada(null);
    if (!p) { setCliente(CLIENTE); return; }
    setCliente({ nombre: p.nombre ?? '', telefono: p.telefono ?? '', email: p.email ?? '', rut: p.rut ?? '' });
    if (p.carrera_id) setCarreraId(p.carrera_id);
  }

  // Guarda cliente (si es nuevo), la propuesta y el registro en el historial. Una vez por propuesta.
  async function guardar(canal) {
    if (!listos) { avisar('Falta el nombre del cliente y el programa'); return null; }
    if (cliente.rut && !validarRut(cliente.rut)) { avisar('RUT no válido'); return null; }
    let g = guardada;
    if (!g) {
      let post = existente;
      if (!post) {
        const dup = await postulantes.buscarDuplicado({ rut: cliente.rut, email: cliente.email, telefono: cliente.telefono });
        post = dup[0] ? await postulantes.uno(dup[0].id) : null;
      }
      const base = { nombre: cliente.nombre.trim(), telefono: cliente.telefono, email: cliente.email, rut: cliente.rut, carrera_id: carrera.id, institucion: carrera.institucion };
      post = post
        ? await postulantes.guardar({ ...post, ...base, estado: ['nuevo', 'contactado', 'interesado'].includes(post.estado) ? 'cotizado' : post.estado })
        : await postulantes.guardar({ ...base, estado: 'cotizado', modalidad: carrera.modalidades?.[0] ?? '', origen: 'Propuesta rápida' });
      const item = {
        carrera, aviso: avisoValor(valor),
        valor: valor && k ? { ...valor, matricula: k.matriculaFinal, arancel_anual: k.arancelFinal } : valor,
        descuento: k && (k.da || k.dm) ? { arancel: k.da, matricula: k.dm, arancel_original: k.arancel, matricula_original: k.matricula } : null,
      };
      const doc = { fecha: new Date().toISOString(), postulante: { nombre: post.nombre, rut: post.rut, email: post.email, telefono: post.telefono }, items: [item], beneficios: [], mensaje, ejecutivo: { ...ejecutivo, telefono: perfil?.whatsapp || perfil?.telefono, sede: perfil?.sede } };
      const titulo = `Propuesta ${carrera.nombre}`;
      const prop = await propuestas.guardar({ postulante_id: post.id, titulo, datos: doc });
      g = { post, prop };
      setGuardada(g);
      setExistente(post);
      postulantes.lista().then(setLista).catch(() => {});
    }
    await interacciones.registrar({ postulante_id: g.post.id, canal, tipo: 'propuesta', asunto: `Propuesta ${carrera.nombre}`, contenido: propuestaTexto(datos) });
    return g;
  }

  async function copiarOutlook() {
    const ok = await copiarHtml(propuestaHtml({ ...datos, firmaHtml: perfil?.firma_html }), propuestaTexto(datos));
    if (ok && await guardar('outlook')) avisar('Correo copiado: pégalo en Outlook (Ctrl+V)');
  }
  async function copiarWsp() {
    const ok = await copiarTexto(propuestaWhatsApp(datos));
    if (ok && await guardar('whatsapp')) avisar('Mensaje copiado para WhatsApp');
  }
  const wa = telefonoWhatsApp(cliente.telefono);
  async function abrirWsp() {
    if (!(await guardar('whatsapp'))) return;
    const r = await enviarWhatsApp(cliente.telefono, propuestaWhatsApp(datos));
    avisar(r.motivo);
  }

  return (
    <div className="rapida">
      <section className="rapida-form">
        <h1>Propuesta rápida</h1>
        <div className="paso">
          <div className="paso-tit">Cliente</div>
          <select value={existente?.id ?? ''} onChange={(e) => elegirExistente(e.target.value)}>
            <option value="">Cliente nuevo</option>
            {lista.slice(0, 60).map((p) => <option key={p.id} value={p.id}>{p.nombre}{p.carreras?.nombre ? ` · ${p.carreras.nombre}` : ''}</option>)}
          </select>
          <input value={cliente.nombre} onChange={set('nombre')} placeholder="Nombre y apellido *" />
          <div className="dos"><input value={cliente.telefono} onChange={set('telefono')} placeholder="Teléfono" /><input value={cliente.email} onChange={set('email')} placeholder="Correo" /></div>
          <input value={cliente.rut} onChange={set('rut')} placeholder="RUT (opcional)" />
        </div>

        <div className="paso">
          <div className="paso-tit">Programa</div>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar programa" />
          <div className="chips">
            <button className={`chip ${soloOnline ? 'on' : ''}`} onClick={() => setSoloOnline(!soloOnline)}>Online</button>
            {['UST', 'IP', 'CFT'].map((i) => <button key={i} className={`chip ${inst === i ? 'on' : ''}`} onClick={() => setInst(inst === i ? '' : i)}>{i}</button>)}
          </div>
          <div className="programas">
            {opciones.slice(0, 80).map((c) => (
              <button key={c.id} className={`programa ${c.id === carreraId ? 'on' : ''}`} onClick={() => setCarreraId(c.id)}>
                <span className="badge">{c.institucion}</span>
                <span className="p-nombre">{c.nombre}</span>
                <span className="p-meta">{[duracionTexto(c), c.modalidades?.join(', ')].filter(Boolean).join(' · ') || 'Ficha por leer'}{conValores.has(c.id) ? ' · con valores' : ''}</span>
              </button>
            ))}
            {!opciones.length && <div className="vacio">Sin programas con ese filtro.</div>}
          </div>
        </div>

        <div className="paso">
          <div className="paso-tit">Ajustes</div>
          <div className="dos">
            <label>Descuento arancel (%)<input type="number" min="0" max="100" value={cond.descArancel} onChange={(e) => { setCond({ ...cond, descArancel: e.target.value }); setGuardada(null); }} /></label>
            <label>Descuento matrícula (%)<input type="number" min="0" max="100" value={cond.descMatricula} onChange={(e) => { setCond({ ...cond, descMatricula: e.target.value }); setGuardada(null); }} /></label>
          </div>
          <span className="suave peq">Solo descuentos autorizados para este programa y periodo.</span>
          <textarea rows={3} value={mensaje} onChange={(e) => { setMensaje(e.target.value); setGuardada(null); }} placeholder="Mensaje personal (opcional). Ej.: como trabajas de día, la modalidad online te permite avanzar a tu ritmo." />
        </div>
      </section>

      <section className="rapida-vista">
        {carrera ? <>
          <div className="totales">
            <div><span>Matrícula</span><b>{k?.matricula != null ? pesos(k.matriculaFinal) : 'Por confirmar'}</b></div>
            <div><span>Arancel anual</span><b>{k?.arancel != null ? pesos(k.arancelFinal) : 'Por confirmar'}</b></div>
            <div className="dest"><span>Mensualidad</span><b>{k?.cuota ? `${pesos(k.cuota)} x ${k.cuotas}` : '—'}</b></div>
            {valor && <EstadoDato estado={valor.estado} />}
          </div>
          <div className="acciones">
            <button className="btn pri" disabled={!listos} onClick={copiarOutlook}>Copiar para Outlook</button>
            <button className="btn" disabled={!listos} onClick={copiarWsp}>Copiar para WhatsApp</button>
            {wa && <button className="btn wsp" disabled={!listos} onClick={abrirWsp}>Enviar a WhatsApp Web</button>}
            <button className="btn" disabled={!listos} onClick={async () => { const g = await guardar('sistema'); if (g) nav(`/propuesta/${g.prop.id}`); }}>PDF</button>
          </div>
          {!cliente.nombre.trim() && <div className="aviso">Escribe el nombre del cliente para copiar o guardar.</div>}
          {guardada && <div className="aviso info">Guardada en el historial de <Link to={`/postulantes/${guardada.post.id}`}>{guardada.post.nombre}</Link>.</div>}
          <div className="correo" dangerouslySetInnerHTML={{ __html: propuestaHtml({ ...datos, cliente: { ...cliente, nombre: cliente.nombre || 'cliente' }, firmaHtml: perfil?.firma_html }) }} />
        </> : <div className="vacio grande">Elige un programa para ver la propuesta.</div>}
      </section>
    </div>
  );
}
