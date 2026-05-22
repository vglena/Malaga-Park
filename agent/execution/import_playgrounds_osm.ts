/**
 * import_playgrounds_osm.ts
 * ─────────────────────────────────────────────────────────────────────────
 * Script de importación de zonas infantiles desde OpenStreetMap (OSM)
 * usando la Overpass API.
 *
 * PROPÓSITO:
 *   Generar un fichero JSON con registros de tipo `Parque` listos para
 *   revisar y pegar en `app/mobile/database/parques.ts`.
 *
 * ESTADO: listo para ejecutar (requiere Node 18+, usa fetch nativo).
 *
 * PARA EJECUTAR (desde la raíz del proyecto malagapark/):
 *   cd agent
 *   npm install
 *   npm run import:osm
 *
 *   O directamente desde la raíz:
 *   npx tsx agent/execution/import_playgrounds_osm.ts
 *
 * DEPENDENCIAS: ninguna en runtime. tsx solo para compilar TypeScript.
 *
 * SALIDA:
 *   agent/.tmp/import_output_YYYY-MM-DD.json
 *   Revisar manualmente antes de incorporar a parques.ts.
 * ─────────────────────────────────────────────────────────────────────────
 */

// ─── IMPORTS ────────────────────────────────────────────────────────────────
// fetch está disponible de forma nativa en Node 18+. No se necesita node-fetch.
import * as fs from 'fs';
import * as path from 'path';

// ─── TIPOS (espejo del modelo en app/mobile/database/types.ts) ───────────────
// Se duplican aquí para que el script sea autónomo y no dependa del bundler.

type TipoParque =
  | 'parque'
  | 'zona_infantil'
  | 'parque_grande'
  | 'plaza_con_juegos'
  | 'zona_verde'
  | 'zona_infantil_playa'
  | 'parque_biosaludable';

type EstadoVerificacion =
  | 'demo'
  | 'importado'
  | 'verificado_parcial'
  | 'verificado_in_situ';

interface ParqueImportado {
  id: string;
  nombre: string;
  tipo: TipoParque;
  barrio: string;
  direccion: string;
  latitud: number;
  longitud: number;
  descripcion: string;
  edadRecomendada: string[];
  sombra: boolean;
  vallado: boolean;
  bancos: boolean;
  fuenteAgua: boolean;
  banos: boolean;
  cafeteriaCercana: boolean;
  accesibleCarrito: boolean;
  accesibleSillaRuedas: boolean;
  estadoGeneral: 'bueno' | 'regular' | 'malo';
  tranquilidad: 'tranquilo' | 'moderado' | 'ruidoso';
  equipamientoInfantil: string[];
  columpios: boolean;
  toboganes: boolean;
  juegosBebes: boolean;
  juegosMayores: boolean;
  zonaDeportiva: boolean;
  consejosFamilias: string;
  puntuacionFamiliar: number;
  fechaUltimaRevision: string;
  esDemoData: boolean;
  estadoVerificacion: EstadoVerificacion;
  fuenteDatos: string;
  fechaImportacion: string;
  notasVerificacion: string;
  fotos: string[];
  precio?: string;
  horario?: string;
}

// ─── CONFIGURACIÓN ───────────────────────────────────────────────────────────

/**
 * Bounding box de Málaga capital.
 * Ajustar si se quiere ampliar a municipios limítrofes.
 */
const BBOX = {
  sur: 36.6800,
  norte: 36.7600,
  oeste: -4.5600,
  este: -4.3500,
};

// lz4.overpass-api.de es el mirror que acepta peticiones con User-Agent personalizado.
// overpass-api.de (sin subdominio) devuelve 406 a clientes que no pasan headers estándar.
const OVERPASS_ENDPOINT = 'https://lz4.overpass-api.de/api/interpreter';

const FECHA_IMPORTACION = new Date().toISOString().split('T')[0]; // YYYY-MM-DD

const OUTPUT_PATH = path.resolve(
  __dirname,
  '../.tmp',
  `import_output_${FECHA_IMPORTACION}.json`
);

// ─── IDs DE PARQUES YA EXISTENTES (para deduplicación por ID OSM) ─────────────
/**
 * Cuando un parque fue importado de OSM previamente, su id tiene el formato
 * 'osm-{osmId}'. Añadir aquí los IDs ya presentes en parques.ts para evitar
 * duplicados en reimportaciones.
 *
 * ACTUALIZAR esta lista antes de cada ejecución consultando parques.ts.
 */
const IDS_OSM_EXISTENTES: Set<string> = new Set([
  // Ejemplo: 'osm-123456789',
]);

// ─── CONSULTA OVERPASS ────────────────────────────────────────────────────────

/**
 * Construye la consulta Overpass QL para obtener todos los elementos
 * con leisure=playground dentro del bounding box de Málaga capital.
 *
 * Se solicitan nodos, ways y relations.
 * `out center` devuelve el centroide de ways y relations, lo que simplifica
 * la extracción de coordenadas.
 */
function buildOverpassQuery(): string {
  const { sur, oeste, norte, este } = BBOX;
  return `
[out:json][timeout:60];
(
  node["leisure"="playground"](${sur},${oeste},${norte},${este});
  way["leisure"="playground"](${sur},${oeste},${norte},${este});
  relation["leisure"="playground"](${sur},${oeste},${norte},${este});
);
out center;
  `.trim();
}

/**
 * Llama a la Overpass API y devuelve el JSON bruto.
 * Usa fetch nativo de Node 18+ — sin dependencias externas.
 */
async function fetchFromOverpass(query: string): Promise<any> {
  console.log('[OSM] Consultando Overpass API...');
  console.log(`[OSM] Endpoint: ${OVERPASS_ENDPOINT}`);

  // GET request con query como parámetro URL + User-Agent requerido por el mirror
  const url = `${OVERPASS_ENDPOINT}?data=${encodeURIComponent(query)}`;
  const response = await fetch(url, {
    method: 'GET',
    headers: {
      'Accept': 'application/json',
      'User-Agent': 'MalagaParkApp/1.0 (importador de zonas infantiles)',
    },
  });

  if (!response.ok) {
    throw new Error(
      `Overpass API error: ${response.status} ${response.statusText}\n` +
      `URL: ${OVERPASS_ENDPOINT}`
    );
  }

  const data = await response.json();
  return data;
}

// ─── TRANSFORMACIÓN OSM → PARQUE ─────────────────────────────────────────────

/**
 * Extrae las coordenadas de un elemento OSM.
 * - Nodos tienen lat/lon directamente.
 * - Ways y relations tienen un objeto `center` con lat/lon (gracias a `out center`).
 */
function extraerCoordenadas(element: any): { lat: number; lon: number } | null {
  if (element.type === 'node') {
    return { lat: element.lat, lon: element.lon };
  }
  if (element.center) {
    return { lat: element.center.lat, lon: element.center.lon };
  }
  return null; // Elemento sin coordenadas utilizables — descartar
}

/**
 * Normaliza un nombre para la comparación de duplicados.
 * Minúsculas, sin tildes, sin espacios extra.
 */
function normalizarNombre(nombre: string): string {
  return nombre
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Convierte un elemento OSM en un objeto ParqueImportado.
 */
function transformarElemento(element: any): ParqueImportado | null {
  const coords = extraerCoordenadas(element);
  if (!coords) {
    console.warn(`[SKIP] Elemento ${element.id} sin coordenadas utilizables.`);
    return null;
  }

  const tags = element.tags ?? {};
  const osmId = String(element.id);
  const parqueId = `osm-${osmId}`;

  // ── Nombre ──────────────────────────────────────────────────────────────
  const nombre = tags.name ?? tags['name:es'] ?? 'Zona infantil sin nombre';

  // ── Dirección ───────────────────────────────────────────────────────────
  const calle = tags['addr:street'] ?? '';
  const numero = tags['addr:housenumber'] ?? '';
  const direccion =
    calle
      ? `${calle}${numero ? ` ${numero}` : ''}`
      : 'Sin dirección registrada';

  // ── Precio y horario ────────────────────────────────────────────────────
  const precio =
    tags.fee === 'no' || tags.access === 'yes' || !tags.fee
      ? 'Gratuito'
      : tags.fee;

  const horario = tags.opening_hours ?? undefined;

  // ── Nota de verificación ────────────────────────────────────────────────
  const notaOsmId = `OSM ID: ${osmId} (https://www.openstreetmap.org/${element.type}/${osmId})`;
  const notaSinNombre = !tags.name
    ? ' Elemento sin nombre en OSM.'
    : '';

  return {
    id: parqueId,
    nombre,
    tipo: 'zona_infantil',
    barrio: 'Pendiente',       // ← Requiere geocodificación inversa o revisión manual
    direccion,
    latitud: coords.lat,
    longitud: coords.lon,
    descripcion: 'Zona infantil importada de OpenStreetMap.',
    edadRecomendada: ['todas'],

    // Infraestructura — desconocida hasta verificación in situ
    sombra: false,
    vallado: false,
    bancos: false,
    fuenteAgua: false,
    banos: false,
    cafeteriaCercana: false,
    accesibleCarrito: false,
    accesibleSillaRuedas: false,

    // Estado — valores neutros
    estadoGeneral: 'regular',
    tranquilidad: 'moderado',

    // Equipamiento — desconocido
    equipamientoInfantil: [],
    columpios: false,
    toboganes: false,
    juegosBebes: false,
    juegosMayores: false,
    zonaDeportiva: false,

    // Para familias
    consejosFamilias: 'Pendiente de verificación.',
    puntuacionFamiliar: 3.0, // valor neutro
    fechaUltimaRevision: FECHA_IMPORTACION,

    // Control de calidad — OBLIGATORIO en importaciones
    esDemoData: false,
    estadoVerificacion: 'importado',
    fuenteDatos: 'OpenStreetMap',
    fechaImportacion: FECHA_IMPORTACION,
    notasVerificacion: `Datos importados automáticamente, pendientes de verificación. ${notaOsmId}.${notaSinNombre}`,

    fotos: [],
    ...(precio ? { precio } : {}),
    ...(horario ? { horario } : {}),
  };
}

// ─── DEDUPLICACIÓN ────────────────────────────────────────────────────────────

/**
 * Calcula la distancia en metros entre dos coordenadas (Haversine simplificado).
 * Suficientemente preciso para distancias cortas (<1 km).
 */
function distanciaMetros(
  lat1: number, lon1: number,
  lat2: number, lon2: number
): number {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Elimina duplicados de la lista de parques importados.
 *
 * Criterios (en orden):
 * 1. Si el ID OSM ya está en IDS_OSM_EXISTENTES → duplicado con importación anterior.
 * 2. Si hay otro parque nuevo a menos de UMBRAL_METROS → posible duplicado geográfico.
 * 3. Si el nombre normalizado coincide exactamente con otro → duplicado por nombre.
 *
 * En caso de duda se conserva el primer elemento y se descarta el segundo.
 */
const UMBRAL_METROS = 50;

function deduplicar(parques: ParqueImportado[]): {
  unicos: ParqueImportado[];
  descartados: Array<{ parque: ParqueImportado; motivo: string }>;
} {
  const unicos: ParqueImportado[] = [];
  const descartados: Array<{ parque: ParqueImportado; motivo: string }> = [];
  const nombresVistos = new Set<string>();

  for (const parque of parques) {
    // 1. ID OSM ya importado previamente
    const osmId = parque.id.replace('osm-', '');
    if (IDS_OSM_EXISTENTES.has(`osm-${osmId}`)) {
      descartados.push({ parque, motivo: 'ID OSM ya existe en parques.ts' });
      continue;
    }

    // 2. Duplicado geográfico dentro del lote actual
    const duplicadoGeo = unicos.find(
      (u) => distanciaMetros(parque.latitud, parque.longitud, u.latitud, u.longitud) < UMBRAL_METROS
    );
    if (duplicadoGeo) {
      descartados.push({
        parque,
        motivo: `Demasiado cerca de ${duplicadoGeo.id} (< ${UMBRAL_METROS}m)`,
      });
      continue;
    }

    // 3. Duplicado por nombre
    const nombreNorm = normalizarNombre(parque.nombre);
    if (nombreNorm !== normalizarNombre('Zona infantil sin nombre') && nombresVistos.has(nombreNorm)) {
      descartados.push({ parque, motivo: `Nombre duplicado: "${parque.nombre}"` });
      continue;
    }

    nombresVistos.add(nombreNorm);
    unicos.push(parque);
  }

  return { unicos, descartados };
}

// ─── EXPORTACIÓN ─────────────────────────────────────────────────────────────

/**
 * Escribe el resultado en .tmp/import_output_YYYY-MM-DD.json.
 *
 * El JSON incluye:
 * - `parques`: array de ParqueImportado listos para pegar en parques.ts
 * - `stats`: resumen del proceso
 * - `descartados`: lista de elementos descartados con motivo
 *
 * IMPORTANTE: Revisar `descartados` antes de dar por bueno el resultado.
 */
function exportarResultado(
  unicos: ParqueImportado[],
  descartados: Array<{ parque: ParqueImportado; motivo: string }>
): void {
  const dir = path.dirname(OUTPUT_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

  const output = {
    generadoEl: new Date().toISOString(),
    fuente: 'OpenStreetMap / Overpass API',
    bboxUsado: BBOX,
    stats: {
      totalImportados: unicos.length,
      totalDescartados: descartados.length,
    },
    parques: unicos,
    descartados,
  };

  fs.writeFileSync(OUTPUT_PATH, JSON.stringify(output, null, 2), 'utf-8');
  console.log(`[OK] Resultado exportado en: ${OUTPUT_PATH}`);
  console.log(`     Parques únicos: ${unicos.length}`);
  console.log(`     Descartados: ${descartados.length}`);
}

// ─── MAIN ─────────────────────────────────────────────────────────────────────

async function main(): Promise<void> {
  console.log('=== Importador de zonas infantiles — OpenStreetMap ===');
  console.log(`Fecha: ${FECHA_IMPORTACION}`);
  console.log(`Bounding box: ${JSON.stringify(BBOX)}`);
  console.log('');

  // 1. Consultar Overpass API
  const query = buildOverpassQuery();
  const data = await fetchFromOverpass(query);

  const elements: any[] = data.elements ?? [];
  console.log(`[OSM] Elementos recibidos: ${elements.length}`);

  if (elements.length === 0) {
    console.warn('[WARN] No se recibieron elementos. Verifica la conexión o instala node-fetch.');
    exportarResultado([], []);
    return;
  }

  // 2. Transformar al modelo Parque
  const transformados: ParqueImportado[] = [];
  for (const el of elements) {
    const parque = transformarElemento(el);
    if (parque) transformados.push(parque);
  }
  console.log(`[Transform] Elementos transformados: ${transformados.length}`);

  // 3. Deduplicar
  const { unicos, descartados } = deduplicar(transformados);
  console.log(`[Dedup] Únicos: ${unicos.length} | Descartados: ${descartados.length}`);

  // 4. Exportar resultado
  exportarResultado(unicos, descartados);

  console.log('');
  console.log('=== PRÓXIMOS PASOS ===');
  console.log('1. Abre .tmp/import_output_YYYY-MM-DD.json');
  console.log('2. Revisa coordenadas en Google Maps / QGIS');
  console.log('3. Rellena el campo "barrio" manualmente o con geocodificación inversa');
  console.log('4. Cambia estadoVerificacion a "verificado_parcial" cuando compruebes el parque');
  console.log('5. Pega los registros validados en app/mobile/database/parques.ts');
  console.log('6. Ejecuta npx tsc --noEmit para verificar que el TypeScript sigue limpio');
}

main().catch((err) => {
  console.error('[ERROR]', err);
  process.exit(1);
});
