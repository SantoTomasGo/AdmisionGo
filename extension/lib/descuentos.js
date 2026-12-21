// Descuentos que ofrece el cotizador MÍMIR (fuente secundaria) para Sede Online 2027.
// Solo se ofrecen como opciones cuando el valor de la carrera viene de esa misma fuente;
// en el resto el ejecutivo escribe el descuento autorizado.
const d = {
  "_procedencia": {
    "fuente": "MÍMIR – cotizador comercial (herramienta no oficial, uso interno declarado)",
    "url": "https://mimir-stol.victoracosta83.workers.dev/cotizador",
    "fecha_consulta": "2026-12-17",
    "estado": "secundario",
    "origen_declarado_por_mimir": [
      "Aranceles 2027.xlsx",
      "Cotizador_Resumido_Santo_Tomas_2027.xlsx",
      "tabla de campañas de diciembre",
      "Periodo 202732"
    ],
    "nota": "Opciones que ofrece el cotizador de MÍMIR para los 38 programas Sede Online 2027. Iguales para todas las carreras revisadas y no cambian con la fecha de simulación. MÍMIR no publica un listado de becas: solo campaña de arancel y descuento de matrícula al contado. MÍMIR advierte: aplica únicamente los descuentos autorizados para la carrera y el periodo de admisión."
  },
  "aplica_a": {
    "sede": "Sede Online",
    "anio": 2027
  },
  "campana_arancel": [
    0,
    5,
    10,
    15,
    20,
    25,
    30,
    35,
    40
  ],
  "matricula_contado": {
    "porcentaje": 50,
    "nombre": "50% de descuento en matrícula al contado"
  },
  "condiciones": "Aplica únicamente los descuentos autorizados para la carrera y el periodo de admisión.",
  "corroboraciones": [
    {
      "fuente": "Correo tipo de Admisión Online (Dirección de Admisión y Marketing, Santo Tomás Online), enviado a un postulante el 16-12-2026 y compartido por el ejecutivo",
      "fecha": "2026-12-16",
      "estado": "secundario",
      "confirma": [
        "Ingeniería en Inteligencia Artificial Aplicada (Plan Continuidad, Sede Online): matrícula $111.000 y arancel anual $2.488.000, iguales a MÍMIR",
        "Campaña vigente hasta el 18-12-2026: 25% en arancel anual y 50% en matrícula (arancel con beca $1.866.000; 11 cuotas de $169.636)",
        "Inicio de clases 15-03-2027; primera mensualidad 25-04-2027; pago por Webpay"
      ],
      "nota": "No se guardan datos del postulante ni del remitente."
    }
  ]
};

export const DESC = {
  ...d,
  aplica: (valor) => Boolean(valor && valor.sede === d.aplica_a.sede && valor.anio === d.aplica_a.anio && String(valor.id ?? '').endsWith(':mimir')),
};
