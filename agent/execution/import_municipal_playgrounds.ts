/**
 * import_municipal_playgrounds.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * Importa datos de parques infantiles y zonas de juego desde el portal de
 * datos abiertos del Ayuntamiento de Málaga.
 *
 * FUENTE:
 *   Portal de datos abiertos — https://datosabiertos.malaga.eu
 *   API CKAN — https://datosabiertos.malaga.eu/api/3/action/
 *   Licencia: Creative Commons CC BY 4.0
 *
 * ESTADO:
 *   No existe un dataset específico de "parques infantiles" confirmado.
 *   El script hace dos cosas:
 *     1. Exploración: consulta la API CKAN y lista los datasets que podrían
 *        contener datos relevantes (para ayudar a identificar la fuente).
 *     2. Importación: si se proporciona una URL o archivo local con GeoJSON
 *        o CSV de equipamientos municipales, lo transforma al modelo Parque.
 *
 * USO:
 *   cd agent
 *   npx tsx execution/import_municipal_playgrounds.ts
 *     → Modo exploración: busca datasets en la API CKAN y muestra candidatos
 *
 *   npx tsx execution/import_municipal_playgrounds.ts --url <URL_GEOJSON>
 *     → Descarga el GeoJSON desde la URL y normaliza los registros
 *
 *   npx tsx execution/import_municipal_playgrounds.ts --file <ruta_local.geojson>
 *     → Lee un GeoJSON o CSV local y normaliza los registros
 *
 * SALIDAS:
 *   agent/.tmp/municipal_import_raw_YYYY-MM-DD.json       — datos en crudo
 *   agent/.tmp/municipal_import_normalized_YYYY-MM-DD.json — modelo Parque[]
 *
 * DEPENDENCIAS: ninguna en runtime. tsx solo para TypeScript.
 * ─────────────────────────────────────────────────────────────────────────────
 */

import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ─── CONSTANTES ──────────────────────────────────────────────────────────────

const CKAN_BASE = 'https://datosabiertos.malaga.eu/api/3/action';
const TODAY = new Date().toISOString().slice(0, 10);
const TMP_DIR = path.join(__dirname, '..', '.tmp');
const OUT_RAW = path.join(TMP_DIR, `municipal_import_raw_${TODAY}.json`);
const OUT_NORMALIZED = path.join(TMP_DIR, `municipal_import_normalized_${TODAY}.json`);

const USER_AGENT = 'MalagaParkApp/1.0 (parques-malaga; datos-abiertos-importacion)';

/** Términos de búsqueda para filtrar equipamientos relevantes */
const TERMINOS_BUSQUEDA = [
  'parque infantil',
  'parques infantiles',
  'zona infantil',
  'zona de juegos',
  'juegos infantiles',
  'area infantil',
  'área infantil',
  'parque de mayores',
  'biosaludable',
  'parque y zona infantil',
];

/** Términos para buscar en la API CKAN */
const CKAN_SEARCH_TERMS = ['infantil', 'juegos', 'playground', 'zonas verdes'];

/** Datasets municipales conocidos relevantes (resultado de exploración 2026-05-21).
 *  No existe dataset específico de zonas infantiles.
 *  Estos son los más próximos disponibles. */
const DATASETS_CONOCIDOS = [
  {
    id: 'sistema-de-informacion-cartografica-zona-verde',
    titulo: 'SIC - Zona Verde',
    relevancia: 'ALTA — 965 polígonos de zonas verdes, 29 con nombre. Útil para nombrar parques OSM sin nombre. Actualizado 2025-04-28.',
    url4326: 'https://datosabiertos.malaga.eu/recursos/urbanismoEInfraestructura/planimetria/callejero/da_cartografiaZonaVerde-4326.geojson',
  },
  {
    id: 'instalaciones-deportivas-aparatos',
    titulo: 'Instalaciones Deportivas - Aparatos',
    relevancia: 'MEDIA — 19 instalaciones de fitness al aire libre (no son juegos infantiles). Puede co-existir con zonas infantiles.',
    url4326: 'https://datosabiertos.malaga.eu/recursos/deportes/equipamientos/da_deportesAparatos-4326.geojson',
  },
  {
    id: 'maquinas-en-zonas-de-musculacion',
    titulo: 'Máquinas en Zonas de Musculación',
    relevancia: 'BAJA — 1343 máquinas de fitness para adultos. ⚠️ Las coordenadas del fichero "4326" son realmente EPSG 25830 (en metros). Actualizado 2025-09-17.',
    url4326: null, // BUG CONFIRMADO: el fichero 4326 tiene coordenadas UTM en metros
  },
];

// ─── TIPOS ───────────────────────────────────────────────────────────────────

type TipoParque =
  | 'parque'
  | 'zona_infantil'
  | 'parque_grande'
  | 'plaza_con_juegos'
  | 'zona_verde'
  | 'zona_infantil_playa'
  | 'parque_biosaludable';

type EstadoVerificacion = 'demo' | 'importado' | 'verificado_parcial' | 'verificado_in_situ';
type EstadoGeneral = 'bueno' | 'regular' | 'malo';
type NivelTranquilidad = 'tranquilo' | 'moderado' | 'ruidoso';
type EdadRecomendada = 'bebes' | 'pequenos' | 'mayores' | 'todas';

interface Parque {
  id: string;
  nombre: string;
  tipo: TipoParque;
  barrio: string;
  direccion: string;
  latitud: number;
  longitud: number;
  descripcion: string;
  edadRecomendada: EdadRecomendada[];
  sombra: boolean;
  vallado: boolean;
  bancos: boolean;
  fuenteAgua: boolean;
  banos: boolean;
  cafeteriaCercana: boolean;
  accesibleCarrito: boolean;
  accesibleSillaRuedas: boolean;
  estadoGeneral: EstadoGeneral;
  tranquilidad: NivelTranquilidad;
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
  nombreEsGenerado: boolean;
  _raw?: Record<string, unknown>;
}

interface GeoJsonFeature {
  type: 'Feature';
  geometry: {
    type: 'Point' | 'Polygon' | 'MultiPolygon';
    coordinates: number[] | number[][][] | number[][][][];
  };
  properties: Record<string, string | number | null>;
}

interface GeoJsonCollection {
  type: 'FeatureCollection';
  features: GeoJsonFeature[];
}

interface CsvRow {
  [key: string]: string;
}

interface CkanDataset {
  name: string;
  title: string;
  notes?: string;
  resources?: Array<{ name: string; format: string; url: string }>;
}

interface CkanSearchResult {
  success: boolean;
  result: {
    count: number;
    results: CkanDataset[];
  };
}

// ─── UTILIDADES ──────────────────────────────────────────────────────────────

function log(msg: string): void {
  console.log(`[${new Date().toISOString()}] ${msg}`);
}

function warn(msg: string): void {
  console.warn(`⚠️  ${msg}`);
}

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url, {
    headers: { 'User-Agent': USER_AGENT },
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} — ${url}`);
  }
  return res.json() as Promise<T>;
}

function ensureTmpDir(): void {
  if (!fs.existsSync(TMP_DIR)) {
    fs.mkdirSync(TMP_DIR, { recursive: true });
  }
}

function writeJson(filePath: string, data: unknown): void {
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
  log(`✅ Escrito: ${filePath}`);
}

/** Comprueba si un texto contiene alguno de los términos de búsqueda */
function contieneTerminoRelevante(texto: string | null | undefined): boolean {
  if (!texto) return false;
  const lower = texto.toLowerCase();
  return TERMINOS_BUSQUEDA.some((t) => lower.includes(t));
}

/** Extrae el centroide de una geometría (Point, Polygon, MultiPolygon) */
function extraerCentroide(
  feature: GeoJsonFeature
): { lat: number; lon: number } | null {
  const geom = feature.geometry;
  if (!geom) return null;

  if (geom.type === 'Point') {
    const [lon, lat] = geom.coordinates as number[];
    return { lat, lon };
  }

  if (geom.type === 'Polygon') {
    const ring = (geom.coordinates as number[][][])[0];
    const lat = ring.reduce((s, c) => s + c[1], 0) / ring.length;
    const lon = ring.reduce((s, c) => s + c[0], 0) / ring.length;
    return { lat, lon };
  }

  if (geom.type === 'MultiPolygon') {
    const coords = geom.coordinates as number[][][][];
    const allPoints = coords.flatMap((poly) => poly[0]);
    const lat = allPoints.reduce((s, c) => s + c[1], 0) / allPoints.length;
    const lon = allPoints.reduce((s, c) => s + c[0], 0) / allPoints.length;
    return { lat, lon };
  }

  return null;
}

/** Infiere el tipo de parque a partir del nombre */
function inferirTipo(nombre: string): TipoParque {
  const n = nombre.toLowerCase();
  if (n.includes('biosaludable')) return 'parque_biosaludable';
  if (n.includes('parque') && (n.includes('grande') || n.includes('principal'))) return 'parque_grande';
  if (n.includes('plaza')) return 'plaza_con_juegos';
  if (n.includes('zona infantil') || n.includes('zona de juego') || n.includes('área infantil')) return 'zona_infantil';
  if (n.includes('parque')) return 'parque';
  return 'zona_infantil';
}

// ─── PARSING CSV ─────────────────────────────────────────────────────────────

/** Parsea un CSV simple (una línea de cabeceras + filas de datos) */
function parseCsv(raw: string): CsvRow[] {
  const lines = raw.trim().split('\n');
  if (lines.length < 2) return [];

  // Detectar separador (coma o punto y coma)
  const separator = lines[0].includes(';') ? ';' : ',';
  const headers = lines[0].split(separator).map((h) => h.trim().replace(/^"|"$/g, ''));

  return lines.slice(1).map((line) => {
    const values = line.split(separator).map((v) => v.trim().replace(/^"|"$/g, ''));
    const row: CsvRow = {};
    headers.forEach((h, i) => { row[h] = values[i] ?? ''; });
    return row;
  });
}

// ─── NORMALIZACIÓN ───────────────────────────────────────────────────────────

/** Transforma un feature GeoJSON municipal al modelo Parque */
function normalizarFeature(feature: GeoJsonFeature, index: number): Parque | null {
  const p = feature.properties;
  const nombre = (p['NOMBRE'] ?? p['TOOLTIP'] ?? p['nombre'] ?? '') as string;
  const descripcion = (p['DESCRIPCIÓN'] ?? p['DESCRIPCION'] ?? p['descripcion'] ?? '') as string;

  // Filtrar por relevancia
  if (!contieneTerminoRelevante(nombre) && !contieneTerminoRelevante(descripcion)) {
    return null;
  }

  const centroide = extraerCentroide(feature);
  if (!centroide) {
    warn(`Registro sin coordenadas válidas: ${nombre}`);
    return null;
  }

  // Coordenadas sanity check (dentro del municipio de Málaga)
  if (centroide.lat < 36.5 || centroide.lat > 36.9 || centroide.lon < -4.8 || centroide.lon > -4.2) {
    warn(`Coordenadas fuera de Málaga (¿EPSG 25830 sin convertir?): ${nombre} [${centroide.lat}, ${centroide.lon}]`);
    return null;
  }

  const idMunicipal = (p['ID_EQUIPAMIENTO'] ?? p['id'] ?? String(index + 1)) as string;
  const barrio = (p['BARRIO'] ?? p['barrio'] ?? 'Pendiente') as string;
  const direccion = (p['DIRECCIÓN'] ?? p['DIRECCION'] ?? p['direccion'] ?? 'Sin dirección') as string;

  return {
    id: `mun-${idMunicipal}`,
    nombre: nombre.trim(),
    tipo: inferirTipo(nombre),
    barrio: barrio.trim() || 'Pendiente',
    direccion: direccion.trim(),
    latitud: centroide.lat,
    longitud: centroide.lon,
    descripcion: descripcion.trim() || `Zona infantil o parque infantil en ${barrio || 'Málaga'}.`,
    edadRecomendada: [],
    sombra: false,
    vallado: false,
    bancos: false,
    fuenteAgua: false,
    banos: false,
    cafeteriaCercana: false,
    accesibleCarrito: false,
    accesibleSillaRuedas: false,
    estadoGeneral: 'regular',
    tranquilidad: 'moderado',
    equipamientoInfantil: [],
    columpios: false,
    toboganes: false,
    juegosBebes: false,
    juegosMayores: false,
    zonaDeportiva: false,
    consejosFamilias: '',
    puntuacionFamiliar: 0,
    fechaUltimaRevision: TODAY,
    esDemoData: false,
    estadoVerificacion: 'importado',
    fuenteDatos: 'Ayuntamiento de Málaga - Datos Abiertos',
    fechaImportacion: TODAY,
    notasVerificacion: 'Dato municipal importado, pendiente de revisión.',
    nombreEsGenerado: false,
    _raw: { ...p, _geometryType: feature.geometry?.type },
  };
}

/** Transforma una fila CSV municipal al modelo Parque */
function normalizarCsvRow(row: CsvRow, index: number): Parque | null {
  const nombre = row['NOMBRE'] ?? row['nombre'] ?? row['TOOLTIP'] ?? '';
  const descripcion = row['DESCRIPCIÓN'] ?? row['DESCRIPCION'] ?? row['descripcion'] ?? '';

  if (!contieneTerminoRelevante(nombre) && !contieneTerminoRelevante(descripcion)) {
    return null;
  }

  // Buscar coordenadas en campos habituales del CSV
  const latRaw = row['LATITUD'] ?? row['latitud'] ?? row['Y'] ?? row['LAT'] ?? '';
  const lonRaw = row['LONGITUD'] ?? row['longitud'] ?? row['X'] ?? row['LON'] ?? '';
  const lat = parseFloat(latRaw.replace(',', '.'));
  const lon = parseFloat(lonRaw.replace(',', '.'));

  if (!lat || !lon || isNaN(lat) || isNaN(lon)) {
    warn(`Fila CSV sin coordenadas válidas: ${nombre}`);
    return null;
  }

  if (lat < 36.5 || lat > 36.9 || lon < -4.8 || lon > -4.2) {
    warn(`Coordenadas CSV fuera de Málaga (¿EPSG 25830?): ${nombre} [${lat}, ${lon}]`);
    return null;
  }

  const idMunicipal = row['ID_EQUIPAMIENTO'] ?? row['id'] ?? String(index + 1);
  const barrio = row['BARRIO'] ?? row['barrio'] ?? 'Pendiente';
  const direccion = row['DIRECCIÓN'] ?? row['DIRECCION'] ?? row['direccion'] ?? 'Sin dirección';

  return {
    id: `mun-${idMunicipal}`,
    nombre: nombre.trim(),
    tipo: inferirTipo(nombre),
    barrio: barrio.trim() || 'Pendiente',
    direccion: direccion.trim(),
    latitud: lat,
    longitud: lon,
    descripcion: descripcion.trim() || `Zona infantil o parque infantil en ${barrio || 'Málaga'}.`,
    edadRecomendada: [],
    sombra: false,
    vallado: false,
    bancos: false,
    fuenteAgua: false,
    banos: false,
    cafeteriaCercana: false,
    accesibleCarrito: false,
    accesibleSillaRuedas: false,
    estadoGeneral: 'regular',
    tranquilidad: 'moderado',
    equipamientoInfantil: [],
    columpios: false,
    toboganes: false,
    juegosBebes: false,
    juegosMayores: false,
    zonaDeportiva: false,
    consejosFamilias: '',
    puntuacionFamiliar: 0,
    fechaUltimaRevision: TODAY,
    esDemoData: false,
    estadoVerificacion: 'importado',
    fuenteDatos: 'Ayuntamiento de Málaga - Datos Abiertos',
    fechaImportacion: TODAY,
    notasVerificacion: 'Dato municipal importado, pendiente de revisión.',
    nombreEsGenerado: false,
    _raw: row,
  };
}

// ─── MODOS DE OPERACIÓN ──────────────────────────────────────────────────────

/** Modo exploración: busca datasets relevantes en la API CKAN */
async function modoExploracion(): Promise<void> {
  log('=== MODO EXPLORACIÓN — API CKAN del Ayuntamiento de Málaga ===');
  log('Buscando datasets potencialmente relevantes...\n');

  // ── Búsqueda amplia en la API CKAN ────────────────────────────────────────
  const encontrados = new Map<string, { titulo: string; notas: string }>();

  for (const termino of CKAN_SEARCH_TERMS) {
    let data: CkanSearchResult;
    try {
      data = await fetchJson<CkanSearchResult>(
        `${CKAN_BASE}/package_search?q=${encodeURIComponent(termino)}&rows=30`
      );
    } catch (e) {
      warn(`Error buscando "${termino}": ${(e as Error).message}`);
      continue;
    }

    const count = data.result?.count ?? 0;
    const results = data.result?.results ?? [];
    log(`  "${termino}" → ${count} resultados en el portal`);

    // Mostrar todos los resultados, no solo los que pasen el filtro de playground
    for (const ds of results) {
      if (!encontrados.has(ds.name)) {
        encontrados.set(ds.name, {
          titulo: ds.title ?? ds.name,
          notas: (ds.notes ?? '').slice(0, 150),
        });
      }
    }
  }

  log('\n=== TODOS LOS DATASETS ENCONTRADOS ===');
  if (encontrados.size === 0) {
    log('⚠️  La API CKAN no devolvió resultados.');
  } else {
    log(`(${encontrados.size} datasets únicos entre todos los términos)\n`);
    for (const [name, info] of encontrados) {
      log(`  📂 [${name}]`);
      log(`     ${info.titulo}`);
      if (info.notas) log(`     ${info.notas}`);
    }
  }

  log('\n=== DATASETS CONOCIDOS DE REFERENCIA ===');
  log('(Resultado de exploración manual 2026-05-21 — NO existe dataset específico de zonas infantiles)\n');
  for (const d of DATASETS_CONOCIDOS) {
    log(`  📂 [${d.id}]`);
    log(`     ${d.titulo}`);
    log(`     Relevancia: ${d.relevancia}`);
    if (d.url4326) {
      log(`     GeoJSON 4326: ${d.url4326}`);
      log(`     Comando: npx tsx execution/import_municipal_playgrounds.ts --url "${d.url4326}"`);
    } else {
      log(`     GeoJSON 4326: no disponible (bug en el portal)`);
    }
    log('');
  }

  log('=== CONCLUSIÓN ===');
  log('No existe dataset de zonas infantiles/parques infantiles en el portal del Ayuntamiento.');
  log('Opciones:');
  log('  1. Usar SIC Zona Verde como índice espacial para nombrar parques OSM:');
  log(`     npx tsx execution/import_municipal_playgrounds.ts --url "${DATASETS_CONOCIDOS[0].url4326!}"`);
  log('  2. Revisar Geoportal manualmente: http://callejero.malaga.eu');
  log('  3. Solicitar el inventario vía portal de transparencia: https://transparencia.malaga.eu');
  log('  4. Continuar con OSM como fuente única + verificación manual de los 7 parques con nombre');
}

/** Modo importación: procesa un GeoJSON o CSV y genera los archivos de salida */
async function modoImportacion(source: { type: 'url' | 'file'; value: string }): Promise<void> {
  log(`=== MODO IMPORTACIÓN — ${source.type === 'url' ? source.value : path.basename(source.value)} ===`);
  ensureTmpDir();

  let rawContent: string;

  if (source.type === 'url') {
    log('Descargando...');
    const res = await fetch(source.value, { headers: { 'User-Agent': USER_AGENT } });
    if (!res.ok) throw new Error(`HTTP ${res.status} — ${source.value}`);
    rawContent = await res.text();
  } else {
    if (!fs.existsSync(source.value)) {
      throw new Error(`Archivo no encontrado: ${source.value}`);
    }
    rawContent = fs.readFileSync(source.value, 'utf8');
  }

  const extension = (source.type === 'file' ? source.value : source.value.split('?')[0])
    .split('.').pop()?.toLowerCase();

  let rawRecords: unknown[];
  let normalized: Parque[];

  if (extension === 'csv') {
    // ── Modo CSV ──────────────────────────────────────────────────────────────
    log('Parseando CSV...');
    const rows = parseCsv(rawContent);
    log(`  ${rows.length} filas encontradas`);

    rawRecords = rows;
    normalized = rows
      .map((row, i) => normalizarCsvRow(row, i))
      .filter((p): p is Parque => p !== null);

  } else {
    // ── Modo GeoJSON (default) ────────────────────────────────────────────────
    log('Parseando GeoJSON...');
    let geojson: GeoJsonCollection;
    try {
      geojson = JSON.parse(rawContent) as GeoJsonCollection;
    } catch {
      throw new Error('El archivo no es JSON válido. ¿Es un CSV? Usa --file con extensión .csv');
    }

    if (!geojson.features?.length) {
      throw new Error('El GeoJSON no tiene features');
    }
    log(`  ${geojson.features.length} features encontradas`);

    rawRecords = geojson.features;
    normalized = geojson.features
      .map((f, i) => normalizarFeature(f, i))
      .filter((p): p is Parque => p !== null);
  }

  // ── Guardar salidas ────────────────────────────────────────────────────────

  const rawOutput = {
    meta: {
      fuente: source.type === 'url' ? source.value : path.basename(source.value),
      fechaImportacion: TODAY,
      totalRegistrosEntrada: rawRecords.length,
      totalFiltrados: normalized.length,
      terminosBusqueda: TERMINOS_BUSQUEDA,
    },
    registros: rawRecords,
  };

  const normalizedOutput = {
    meta: {
      fuente: source.type === 'url' ? source.value : path.basename(source.value),
      fechaImportacion: TODAY,
      totalParques: normalized.length,
      fuenteDatos: 'Ayuntamiento de Málaga - Datos Abiertos',
    },
    parques: normalized,
  };

  writeJson(OUT_RAW, rawOutput);
  writeJson(OUT_NORMALIZED, normalizedOutput);

  log('');
  log('=== RESUMEN ===');
  log(`  Registros de entrada : ${rawRecords.length}`);
  log(`  Parques extraídos    : ${normalized.length}`);
  log(`  Sin coordenadas      : ${rawRecords.length - normalized.length} (ignorados)`);
  log('');
  log('SIGUIENTE PASO: revisar manualmente ' + OUT_NORMALIZED);
  log('Una vez validado, usar gen_parques_osm.js adaptado para incorporar a la app.');
}

// ─── ENTRYPOINT ──────────────────────────────────────────────────────────────

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const urlIdx = args.indexOf('--url');
  const fileIdx = args.indexOf('--file');

  if (urlIdx !== -1 && args[urlIdx + 1]) {
    await modoImportacion({ type: 'url', value: args[urlIdx + 1] });
  } else if (fileIdx !== -1 && args[fileIdx + 1]) {
    await modoImportacion({ type: 'file', value: args[fileIdx + 1] });
  } else {
    await modoExploracion();
  }
}

main().catch((err) => {
  console.error('❌ Error:', (err as Error).message);
  process.exit(1);
});
