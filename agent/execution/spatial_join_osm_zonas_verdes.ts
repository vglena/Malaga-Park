/**
 * spatial_join_osm_zonas_verdes.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * Cruza los puntos OSM de zonas infantiles con los polígonos municipales del
 * dataset "SIC Zona Verde" del Ayuntamiento de Málaga para enriquecer fichas
 * que no tienen nombre real.
 *
 * REGLAS:
 *   - No marca nada como verificado.
 *   - No inventa nombres.
 *   - Solo asigna nombre municipal si el punto cae dentro del polígono Y el
 *     polígono tiene NOMZONAVERDE no vacío.
 *   - Conserva trazabilidad completa de la fuente en cada registro.
 *
 * FUENTES:
 *   - Puntos OSM: agent/.tmp/import_enriched_2026-05-21.json
 *   - Polígonos municipales: agent/.tmp/sic_zona_verde.geojson
 *     (descargar desde: https://datosabiertos.malaga.eu/recursos/
 *      urbanismoEInfraestructura/planimetria/callejero/da_cartografiaZonaVerde-4326.geojson)
 *
 * SALIDAS:
 *   - agent/.tmp/osm_zonas_verdes_join_YYYY-MM-DD.json
 *   - agent/.tmp/osm_zonas_verdes_join_summary_YYYY-MM-DD.md
 *
 * USO:
 *   cd agent
 *   npx tsx execution/spatial_join_osm_zonas_verdes.ts
 *
 *   Con rutas personalizadas:
 *   npx tsx execution/spatial_join_osm_zonas_verdes.ts \
 *     --osm-file .tmp/import_enriched_2026-05-21.json \
 *     --municipal-file .tmp/sic_zona_verde.geojson
 *
 * DEPENDENCIAS: ninguna. Ray casting puro en TypeScript.
 * ─────────────────────────────────────────────────────────────────────────────
 */

import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ─── CONSTANTES ──────────────────────────────────────────────────────────────

const TODAY = new Date().toISOString().slice(0, 10);
const TMP_DIR = path.join(__dirname, '..', '.tmp');

const DEFAULT_OSM_FILE = path.join(TMP_DIR, 'import_enriched_2026-05-21.json');
const DEFAULT_MUNICIPAL_FILE = path.join(TMP_DIR, 'sic_zona_verde.geojson');

const OUT_JOIN = path.join(TMP_DIR, `osm_zonas_verdes_join_${TODAY}.json`);
const OUT_SUMMARY = path.join(TMP_DIR, `osm_zonas_verdes_join_summary_${TODAY}.md`);

const FUENTE_MUNICIPAL = 'Ayuntamiento de Málaga - SIC Zona Verde';
const MUNICIPAL_DOWNLOAD_URL =
  'https://datosabiertos.malaga.eu/recursos/urbanismoEInfraestructura/planimetria/callejero/da_cartografiaZonaVerde-4326.geojson';

// ─── TIPOS ───────────────────────────────────────────────────────────────────

type MatchTipo = 'dentro_poligono' | 'sin_match';
type NombreSugeridoFuente = 'osm' | 'municipal_sic' | 'generado';

interface OsmParque {
  id: string;
  nombre: string;
  nombreEsGenerado: boolean;
  latitud: number;
  longitud: number;
  barrio: string;
  estadoVerificacion: string;
  nombreGenerado?: string;
  [key: string]: unknown;
}

interface ZonaVerdeProperties {
  ID_ZONAVERDE: number | string | null;
  NOMZONAVERDE: string | null;
  CODFACTORESCALA?: number | null;
}

interface GeoJsonFeature {
  type: 'Feature';
  geometry: {
    type: 'Polygon' | 'MultiPolygon';
    coordinates: number[][][] | number[][][][];
  };
  properties: ZonaVerdeProperties;
}

interface GeoJsonCollection {
  type: 'FeatureCollection';
  features: GeoJsonFeature[];
}

interface ZonaVerde {
  id: string | number;
  nombre: string | null;
  tieneNombre: boolean;
  bbox: { minLon: number; maxLon: number; minLat: number; maxLat: number };
  rings: number[][][]; // list of rings: [exterior, hole1, hole2, ...]  indexed as [polygon_index][ring_index][coordinate]
  isMulti: boolean;
  multiRings: number[][][][]; // for MultiPolygon: [polygon][ring][point]
}

interface JoinRecord extends OsmParque {
  zonaVerdeMunicipalId: string | number | null;
  zonaVerdeMunicipalNombre: string | null;
  zonaVerdeMunicipalTieneNombre: boolean;
  fuenteMunicipalCruce: string;
  matchTipo: MatchTipo;
  nombreSugerido: string;
  nombreSugeridoFuente: NombreSugeridoFuente;
  puedeMejorarFicha: boolean;
  motivoMejora: string;
}

// ─── LOGGING ─────────────────────────────────────────────────────────────────

function log(msg: string): void {
  console.log(`[${new Date().toISOString()}] ${msg}`);
}

function warn(msg: string): void {
  console.warn(`⚠️  ${msg}`);
}

// ─── GEOMETRÍA — RAY CASTING ─────────────────────────────────────────────────

/**
 * Test si el punto [lon, lat] está dentro de un anillo (ring) de coordenadas.
 * Usa el algoritmo de ray casting (even-odd rule).
 * @param lon longitud del punto (eje X en GeoJSON)
 * @param lat latitud del punto (eje Y en GeoJSON)
 * @param ring array de [lon, lat] que forman el anillo cerrado
 */
function pointInRing(lon: number, lat: number, ring: number[][]): boolean {
  let inside = false;
  const n = ring.length;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    // Cruce horizontal: el punto está entre las latitudes de los vértices i y j
    const intersects =
      yi > lat !== yj > lat &&
      lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
}

/**
 * Test si el punto está dentro de un Polygon GeoJSON.
 * El primer ring es el exterior; los siguientes son agujeros (holes).
 * El punto está dentro si: está en el ring exterior Y NO está en ningún agujero.
 */
function pointInPolygon(lon: number, lat: number, rings: number[][][]): boolean {
  if (!rings || rings.length === 0) return false;
  const exterior = rings[0];
  if (!pointInRing(lon, lat, exterior)) return false;
  // Verificar que no cae en un agujero
  for (let h = 1; h < rings.length; h++) {
    if (pointInRing(lon, lat, rings[h])) return false;
  }
  return true;
}

/**
 * Test rápido de bounding box antes del ray casting.
 * Retorna false si el punto está claramente fuera del bbox.
 */
function pointInBbox(
  lon: number,
  lat: number,
  bbox: { minLon: number; maxLon: number; minLat: number; maxLat: number }
): boolean {
  return lon >= bbox.minLon && lon <= bbox.maxLon && lat >= bbox.minLat && lat <= bbox.maxLat;
}

/**
 * Calcula el bounding box de un conjunto de rings de un polígono (o multipolígono).
 */
function calcBbox(allCoords: number[][]): {
  minLon: number;
  maxLon: number;
  minLat: number;
  maxLat: number;
} {
  let minLon = Infinity, maxLon = -Infinity;
  let minLat = Infinity, maxLat = -Infinity;
  for (const [lon, lat] of allCoords) {
    if (lon < minLon) minLon = lon;
    if (lon > maxLon) maxLon = lon;
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
  }
  return { minLon, maxLon, minLat, maxLat };
}

// ─── PREPARAR POLÍGONOS ───────────────────────────────────────────────────────

/**
 * Parsea las features GeoJSON de zonas verdes y prepara la estructura interna
 * optimizada para búsqueda (bbox + rings).
 */
function prepararZonasVerdes(features: GeoJsonFeature[]): ZonaVerde[] {
  const zonas: ZonaVerde[] = [];

  for (const f of features) {
    const props = f.properties;
    const id = props.ID_ZONAVERDE ?? 'unknown';
    const nombre = props.NOMZONAVERDE?.trim() || null;
    const tieneNombre = Boolean(nombre && nombre.length > 0);

    if (!f.geometry) continue;

    if (f.geometry.type === 'Polygon') {
      const rings = f.geometry.coordinates as number[][][];
      const allCoords = rings.flat();
      zonas.push({
        id,
        nombre,
        tieneNombre,
        bbox: calcBbox(allCoords),
        rings,
        isMulti: false,
        multiRings: [],
      });
    } else if (f.geometry.type === 'MultiPolygon') {
      const multiRings = f.geometry.coordinates as number[][][][];
      const allCoords = multiRings.flatMap((poly) => poly.flat());
      zonas.push({
        id,
        nombre,
        tieneNombre,
        bbox: calcBbox(allCoords),
        rings: [],
        isMulti: true,
        multiRings,
      });
    } else {
      // GeometryType no esperado para zonas verdes
      warn(`Geometría inesperada en ID_ZONAVERDE=${id}: ${(f.geometry as { type: string }).type}`);
    }
  }

  return zonas;
}

/**
 * Busca la primera zona verde que contiene el punto [lon, lat].
 * Usa bbox como filtro rápido antes del ray casting.
 */
function encontrarZonaVerde(
  lon: number,
  lat: number,
  zonas: ZonaVerde[]
): ZonaVerde | null {
  for (const zona of zonas) {
    // Pre-filtro bbox
    if (!pointInBbox(lon, lat, zona.bbox)) continue;

    // Test real point-in-polygon
    if (!zona.isMulti) {
      if (pointInPolygon(lon, lat, zona.rings)) return zona;
    } else {
      // MultiPolygon: el punto está dentro si está dentro de cualquier sub-polígono
      for (const polyRings of zona.multiRings) {
        if (pointInPolygon(lon, lat, polyRings)) return zona;
      }
    }
  }
  return null;
}

// ─── LÓGICA DE NOMBRES ────────────────────────────────────────────────────────

function construirNombreSugerido(
  parque: OsmParque,
  zona: ZonaVerde | null
): { nombreSugerido: string; nombreSugeridoFuente: NombreSugeridoFuente } {
  // Caso 1: el parque ya tiene nombre real → respetarlo siempre
  if (!parque.nombreEsGenerado) {
    return { nombreSugerido: parque.nombre, nombreSugeridoFuente: 'osm' };
  }

  // Caso 2: sin nombre real, pero cae en polígono municipal con nombre
  if (zona && zona.tieneNombre && zona.nombre) {
    // Formatear el nombre municipal: poner en formato título
    const nombreZona = zona.nombre
      .toLowerCase()
      .split(' ')
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ');
    return {
      nombreSugerido: `Zona infantil en ${nombreZona}`,
      nombreSugeridoFuente: 'municipal_sic',
    };
  }

  // Caso 3: sin nombre real, sin match o polígono sin nombre → mantener generado
  const nombreFallback = parque.nombreGenerado ?? parque.nombre;
  return { nombreSugerido: nombreFallback, nombreSugeridoFuente: 'generado' };
}

function construirMotivo(parque: OsmParque, zona: ZonaVerde | null): string {
  if (!zona) return '';
  if (!parque.nombreEsGenerado && zona.tieneNombre) {
    return `El punto tiene nombre OSM propio. La zona verde municipal "${zona.nombre}" puede confirmar ubicación.`;
  }
  if (parque.nombreEsGenerado && zona.tieneNombre) {
    return `El punto no tiene nombre real. La zona verde "${zona.nombre}" puede usarse como nombre sugerido pendiente de verificación humana.`;
  }
  if (parque.nombreEsGenerado && !zona.tieneNombre) {
    return `El punto cae dentro de una zona verde municipal (ID ${zona.id}) pero sin nombre asignado. No aporta mejora de nombre.`;
  }
  return '';
}

// ─── MAIN ────────────────────────────────────────────────────────────────────

async function main(): Promise<void> {
  // ── Parsear argumentos ─────────────────────────────────────────────────────
  const args = process.argv.slice(2);
  const osmFileIdx = args.indexOf('--osm-file');
  const municipalFileIdx = args.indexOf('--municipal-file');

  const osmFilePath = osmFileIdx !== -1 && args[osmFileIdx + 1]
    ? path.resolve(args[osmFileIdx + 1])
    : DEFAULT_OSM_FILE;

  const municipalFilePath = municipalFileIdx !== -1 && args[municipalFileIdx + 1]
    ? path.resolve(args[municipalFileIdx + 1])
    : DEFAULT_MUNICIPAL_FILE;

  log('=== CRUCE ESPACIAL OSM × SIC ZONA VERDE ===');
  log(`Puntos OSM     : ${osmFilePath}`);
  log(`Polígonos SIC  : ${municipalFilePath}`);
  log('');

  // ── Verificar archivo OSM ──────────────────────────────────────────────────
  if (!fs.existsSync(osmFilePath)) {
    console.error(`❌ Archivo OSM no encontrado: ${osmFilePath}`);
    console.error('   Genera el archivo con: npx tsx execution/enrich_imported_playgrounds.ts');
    process.exit(1);
  }

  // ── Verificar archivo municipal ────────────────────────────────────────────
  if (!fs.existsSync(municipalFilePath)) {
    console.error('❌ Archivo de polígonos municipales no encontrado.');
    console.error('');
    console.error('   Dónde debe guardarse:');
    console.error(`   ${municipalFilePath}`);
    console.error('');
    console.error('   Cómo obtenerlo (PowerShell):');
    console.error('   Invoke-WebRequest \\');
    console.error(`     -Uri "${MUNICIPAL_DOWNLOAD_URL}" \\`);
    console.error('     -OutFile ".tmp/sic_zona_verde.geojson" \\');
    console.error('     -Headers @{"User-Agent"="MalagaParkApp/1.0"}');
    console.error('');
    console.error('   O con curl:');
    console.error(`   curl -o "${municipalFilePath}" "${MUNICIPAL_DOWNLOAD_URL}"`);
    console.error('');
    console.error('   Formato esperado: GeoJSON FeatureCollection');
    console.error('   Sistema de referencia: EPSG 4326');
    console.error('   Campos: ID_ZONAVERDE, NOMZONAVERDE, CODFACTORESCALA');
    process.exit(1);
  }

  // ── Leer datos ─────────────────────────────────────────────────────────────
  log('Leyendo archivos...');
  const osmData = JSON.parse(fs.readFileSync(osmFilePath, 'utf8'));
  const municipalData = JSON.parse(fs.readFileSync(municipalFilePath, 'utf8')) as GeoJsonCollection;

  const parques: OsmParque[] = osmData.parques ?? osmData;
  const features: GeoJsonFeature[] = municipalData.features ?? [];

  log(`  Puntos OSM cargados   : ${parques.length}`);
  log(`  Polígonos municipales : ${features.length}`);

  // Validación básica de coordenadas del GeoJSON
  if (features.length > 0) {
    const sample = features[0];
    if (sample.geometry?.type === 'Polygon') {
      const coords = (sample.geometry.coordinates as number[][][])[0][0];
      if (coords[0] > 1000 || coords[1] > 1000) {
        console.error('❌ Las coordenadas del GeoJSON municipal parecen estar en EPSG 25830 (UTM en metros).');
        console.error('   El script requiere EPSG 4326 (grados decimales, valores ~-4.x / ~36.x).');
        console.error(`   Coordenada de muestra: [${coords[0]}, ${coords[1]}]`);
        console.error(`   Descarga el fichero EPSG 4326 desde: ${MUNICIPAL_DOWNLOAD_URL}`);
        process.exit(1);
      }
    }
  }

  // ── Preparar polígonos ─────────────────────────────────────────────────────
  log('Preparando polígonos...');
  const zonas = prepararZonasVerdes(features);
  const zonasConNombre = zonas.filter((z) => z.tieneNombre);
  log(`  Polígonos válidos     : ${zonas.length}`);
  log(`  Con nombre            : ${zonasConNombre.length}`);
  log('');

  // ── Cruce espacial ─────────────────────────────────────────────────────────
  log('Ejecutando cruce espacial (point-in-polygon)...');
  const t0 = Date.now();

  const results: JoinRecord[] = [];
  let contDentro = 0;
  let contConNombre = 0;
  let contMejora = 0;

  for (const parque of parques) {
    const lon = typeof parque.longitud === 'string'
      ? parseFloat((parque.longitud as string).replace(',', '.'))
      : parque.longitud;
    const lat = typeof parque.latitud === 'string'
      ? parseFloat((parque.latitud as string).replace(',', '.'))
      : parque.latitud;

    // Validación básica de coordenadas del punto OSM
    if (isNaN(lat) || isNaN(lon) || lat < 36.5 || lat > 36.9 || lon < -4.8 || lon > -4.2) {
      warn(`Punto OSM con coordenadas inválidas: ${parque.id} [lat=${lat}, lon=${lon}]`);
      results.push({
        ...parque,
        latitud: lat,
        longitud: lon,
        zonaVerdeMunicipalId: null,
        zonaVerdeMunicipalNombre: null,
        zonaVerdeMunicipalTieneNombre: false,
        fuenteMunicipalCruce: FUENTE_MUNICIPAL,
        matchTipo: 'sin_match',
        nombreSugerido: parque.nombreGenerado ?? parque.nombre,
        nombreSugeridoFuente: 'generado',
        puedeMejorarFicha: false,
        motivoMejora: 'Coordenadas inválidas — no se pudo ejecutar el cruce.',
      });
      continue;
    }

    const zona = encontrarZonaVerde(lon, lat, zonas);
    const matchTipo: MatchTipo = zona ? 'dentro_poligono' : 'sin_match';
    const { nombreSugerido, nombreSugeridoFuente } = construirNombreSugerido(parque, zona);

    // puedeMejorarFicha: solo cuando el punto no tiene nombre real y el polígono tiene nombre
    const puedeMejorarFicha =
      parque.nombreEsGenerado === true && zona !== null && zona.tieneNombre;

    const motivoMejora = construirMotivo(parque, zona);

    if (zona) contDentro++;
    if (zona?.tieneNombre) contConNombre++;
    if (puedeMejorarFicha) contMejora++;

    results.push({
      ...parque,
      latitud: lat,
      longitud: lon,
      zonaVerdeMunicipalId: zona?.id ?? null,
      zonaVerdeMunicipalNombre: zona?.nombre ?? null,
      zonaVerdeMunicipalTieneNombre: zona?.tieneNombre ?? false,
      fuenteMunicipalCruce: FUENTE_MUNICIPAL,
      matchTipo,
      nombreSugerido,
      nombreSugeridoFuente,
      puedeMejorarFicha,
      motivoMejora,
    });
  }

  const elapsed = ((Date.now() - t0) / 1000).toFixed(2);
  log(`  Completado en ${elapsed}s`);
  log(`  Dentro de zona verde  : ${contDentro} / ${parques.length}`);
  log(`  En zona con nombre    : ${contConNombre} / ${parques.length}`);
  log(`  Pueden mejorar ficha  : ${contMejora}`);
  log('');

  // ── Guardar JSON de join ───────────────────────────────────────────────────
  if (!fs.existsSync(TMP_DIR)) fs.mkdirSync(TMP_DIR, { recursive: true });

  const joinOutput = {
    meta: {
      generadoEl: new Date().toISOString(),
      fuenteOsm: osmFilePath,
      fuenteMunicipal: municipalFilePath,
      totalPuntos: parques.length,
      totalDentroZonaVerde: contDentro,
      totalEnZonaConNombre: contConNombre,
      totalPuedenMejorarFicha: contMejora,
      algoritmo: 'Ray casting (even-odd rule) con pre-filtro bbox',
    },
    resultados: results,
  };

  fs.writeFileSync(OUT_JOIN, JSON.stringify(joinOutput, null, 2), 'utf8');
  log(`✅ Join guardado: ${OUT_JOIN}`);

  // ── Ejemplos de mejoras ────────────────────────────────────────────────────
  const ejemplosMejora = results.filter((r) => r.puedeMejorarFicha).slice(0, 5);
  const ejemplosNombre = results
    .filter((r) => r.nombreSugeridoFuente === 'municipal_sic')
    .slice(0, 5);

  // ── Generar resumen Markdown ──────────────────────────────────────────────
  const pctDentro = ((contDentro / parques.length) * 100).toFixed(1);
  const pctConNombre = ((contConNombre / parques.length) * 100).toFixed(1);
  const pctMejora = ((contMejora / parques.length) * 100).toFixed(1);

  const lineasEjemplos = ejemplosNombre.length > 0
    ? ejemplosNombre.map((r) =>
        `| \`${r.id}\` | ${r.nombre} | ${r.zonaVerdeMunicipalNombre ?? '—'} | ${r.nombreSugerido} |`
      ).join('\n')
    : '| — | Sin ejemplos con nombre sugerido municipal | — | — |';

  const resumen = `# Resumen cruce espacial OSM × SIC Zona Verde

**Generado**: ${new Date().toISOString()}  
**Algoritmo**: Ray casting (even-odd rule) con pre-filtro bounding box  
**Tiempo de ejecución**: ${elapsed}s

---

## Estadísticas

| Métrica | Valor | % del total |
|---------|-------|-------------|
| Total puntos OSM procesados | **${parques.length}** | 100% |
| Puntos dentro de zona verde municipal | **${contDentro}** | ${pctDentro}% |
| Puntos en zona verde **con nombre** | **${contConNombre}** | ${pctConNombre}% |
| Puntos sin match espacial | **${parques.length - contDentro}** | ${(100 - parseFloat(pctDentro)).toFixed(1)}% |
| Fichas que pueden mejorar nombre | **${contMejora}** | ${pctMejora}% |

---

## Ejemplos de nombres sugeridos

| ID OSM | Nombre actual | Zona verde municipal | Nombre sugerido |
|--------|--------------|----------------------|----------------|
${lineasEjemplos}

---

## Limitaciones del cruce

1. **Solo 29 de 965 polígonos tienen nombre** — la mayoría de matches espaciales no aportan nombre.
2. **Los polígonos son zonas verdes genéricas**, no zonas infantiles específicas. Un punto dentro de la zona verde puede estar en cualquier parte del parque.
3. **Precisión OSM variable** — los puntos pueden estar desplazados 10-50m del centro real de la zona infantil, lo que puede dejar un punto fuera del polígono correspondiente.
4. **Los nombres están en mayúsculas** en el dataset municipal — se aplica conversión a formato título automáticamente.
5. **El cruce no valida** que la zona verde contenga realmente una zona infantil — eso requiere verificación humana.

---

## Conclusión y siguiente paso

${contMejora > 0
  ? `### ✅ Se encontraron ${contMejora} fichas que pueden mejorar su nombre

Los ${contMejora} puntos OSM sin nombre real que caen dentro de una zona verde municipal nombrada
tienen ahora un \`nombreSugerido\` con fuente \`municipal_sic\`. Este nombre es una pista,
**no una asignación definitiva** — requiere revisión humana antes de incorporar a la app.

**Siguiente paso recomendado:**
1. Revisar los registros con \`puedeMejorarFicha: true\` en \`${path.basename(OUT_JOIN)}\`
2. Confirmar in situ o con Google Maps que el nombre sugerido es correcto
3. Una vez confirmado, actualizar el campo \`nombre\` en el archivo de la app`
  : `### ⚠️ No se encontraron fichas que puedan mejorar su nombre

Ningún punto OSM sin nombre real cae dentro de una zona verde municipal con nombre.
Esto puede deberse a:
- Los puntos OSM están ligeramente desplazados respecto al polígono
- Los 29 polígonos nombrados no incluyen la zona donde están los puntos OSM

**Siguiente paso recomendado:**
- Priorizar la verificación manual de los 7 parques con nombre real (ver \`osm_named_verification_results_2026-05-21.md\`)
- Considerar una búsqueda de coincidencia por proximidad (nearest polygon) como mejora del script`}

---

## Archivos generados

- **${path.basename(OUT_JOIN)}** — join completo con ${parques.length} registros
- **${path.basename(OUT_SUMMARY)}** — este resumen

## Fuentes

- Puntos OSM: \`${path.basename(osmFilePath)}\`
- Polígonos municipales: \`${path.basename(municipalFilePath)}\` (Ayuntamiento de Málaga, CC BY 4.0)
`;

  fs.writeFileSync(OUT_SUMMARY, resumen, 'utf8');
  log(`✅ Resumen guardado: ${OUT_SUMMARY}`);

  // ── Salida final ────────────────────────────────────────────────────────────
  log('');
  log('=== RESULTADO FINAL ===');
  log(`  Total OSM          : ${parques.length}`);
  log(`  Dentro zona verde  : ${contDentro} (${pctDentro}%)`);
  log(`  Con nombre suger.  : ${contConNombre} (${pctConNombre}%)`);
  log(`  Pueden mejorar     : ${contMejora} (${pctMejora}%)`);
  if (ejemplosMejora.length > 0) {
    log('');
    log('  Ejemplos de mejora:');
    for (const r of ejemplosMejora) {
      log(`    [${r.id}] "${r.nombre}" → "${r.nombreSugerido}" (zona: ${r.zonaVerdeMunicipalNombre})`);
    }
  }
}

main().catch((err) => {
  console.error('❌ Error:', (err as Error).message);
  process.exit(1);
});
