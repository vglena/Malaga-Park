/**
 * enrich_imported_playgrounds.ts
 * ─────────────────────────────────────────────────────────────────────────
 * Enriquece los registros importados desde OpenStreetMap con campos
 * auxiliares estimados: zona geográfica, nombre generado, calidad de datos
 * y prioridad de revisión.
 *
 * IMPORTANTE:
 *   - Ningún campo generado aquí es verificado.
 *   - estadoVerificacion sigue siendo 'importado' para todos los registros.
 *   - No modifica app/mobile/ en ningún caso.
 *   - No requiere API keys externas.
 *
 * INPUT:  agent/.tmp/import_review_YYYY-MM-DD.json
 * OUTPUT: agent/.tmp/import_enriched_YYYY-MM-DD.json
 *
 * PARA EJECUTAR:
 *   cd agent
 *   npm run enrich:osm
 * ─────────────────────────────────────────────────────────────────────────
 */

import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';

// ─── RUTAS ───────────────────────────────────────────────────────────────────

const __filename = fileURLToPath(import.meta.url);
const __dirname  = path.dirname(__filename);

// La fecha puede pasarse como argumento: npx tsx ... 2026-05-21
const FECHA = process.argv[2] ?? new Date().toISOString().split('T')[0];

const INPUT_PATH  = path.resolve(__dirname, `../.tmp/import_review_${FECHA}.json`);
const OUTPUT_PATH = path.resolve(__dirname, `../.tmp/import_enriched_${FECHA}.json`);

// ─── TIPOS ───────────────────────────────────────────────────────────────────

interface ParqueBase {
  id: string;
  nombre: string;
  latitud: number;
  longitud: number;
  estadoVerificacion: string;
  fuenteDatos: string;
  incluirEnApp: boolean;
  prioridad: string;
  motivoRevision: string;
  [key: string]: unknown;
}

interface ParqueEnriquecido extends ParqueBase {
  nombreGenerado: string;
  nombreEsGenerado: boolean;
  barrioEstimado: string | null;
  distritoEstimado: string;
  direccionEstimada: null;
  calidadDatos: 'alta' | 'media' | 'baja';
  prioridadRevision: 'alta' | 'media' | 'baja';
  grupoRevision: string;
  requiereRevisionHumana: true;
  datosEstimados: string[];
}

// ─── ZONAS GEOGRÁFICAS ────────────────────────────────────────────────────────
// Bounding boxes aproximados para agrupación de lotes.
// Orden de prioridad: la primera zona cuyo bbox contiene las coordenadas gana.
// Fuente: conocimiento geográfico de Málaga capital — NO datos oficiales.

interface ZonaBbox {
  nombre: string;
  latMin: number;
  latMax: number;
  lonMin: number;
  lonMax: number;
  prioridadAlta: boolean; // zonas con alta densidad de familias / utilidad
}

const ZONAS: ZonaBbox[] = [
  // Zona centro (prioridad máxima en revisión)
  { nombre: 'Centro',                latMin: 36.710, latMax: 36.730, lonMin: -4.445, lonMax: -4.405, prioridadAlta: true },
  // Málaga Este: El Palo, La Caleta, El Candado, El Rincón de la Victoria
  { nombre: 'Málaga Este',           latMin: 36.700, latMax: 36.760, lonMin: -4.410, lonMax: -4.350, prioridadAlta: true },
  // Norte de centro: Bailén, Miraflores, La Paz
  { nombre: 'Bailén-Miraflores',     latMin: 36.730, latMax: 36.760, lonMin: -4.455, lonMax: -4.415, prioridadAlta: true },
  // Barrios colindantes al norte: Palma, Palmilla
  { nombre: 'Palma-Palmilla',        latMin: 36.720, latMax: 36.760, lonMin: -4.490, lonMax: -4.455, prioridadAlta: false },
  // Zona residencial sur-centro: Ciudad Jardín
  { nombre: 'Ciudad Jardín',         latMin: 36.695, latMax: 36.720, lonMin: -4.455, lonMax: -4.425, prioridadAlta: false },
  // Sur: Cruz de Humilladero, Huelin
  { nombre: 'Cruz de Humilladero',   latMin: 36.680, latMax: 36.710, lonMin: -4.470, lonMax: -4.425, prioridadAlta: false },
  // Oeste: Carretera de Cádiz, Puerto
  { nombre: 'Carretera de Cádiz',    latMin: 36.680, latMax: 36.720, lonMin: -4.530, lonMax: -4.470, prioridadAlta: false },
  // Noroeste: Teatinos, Universidad
  { nombre: 'Teatinos-Universidad',  latMin: 36.715, latMax: 36.745, lonMin: -4.520, lonMax: -4.485, prioridadAlta: true },
  // Norte: Puerto de la Torre
  { nombre: 'Puerto de la Torre',    latMin: 36.730, latMax: 36.760, lonMin: -4.530, lonMax: -4.490, prioridadAlta: false },
  // Noroeste lejano: Campanillas
  { nombre: 'Campanillas',           latMin: 36.720, latMax: 36.760, lonMin: -4.570, lonMax: -4.530, prioridadAlta: false },
  // Suroeste lejano: Churriana
  { nombre: 'Churriana',             latMin: 36.675, latMax: 36.720, lonMin: -4.570, lonMax: -4.530, prioridadAlta: false },
];

const ZONA_DESCONOCIDA = 'Desconocido';

/**
 * Devuelve la primera zona cuyo bounding box contiene las coordenadas dadas.
 * Si ninguna coincide, devuelve ZONA_DESCONOCIDA.
 */
function estimarZona(lat: number, lon: number): ZonaBbox | null {
  for (const zona of ZONAS) {
    if (lat >= zona.latMin && lat <= zona.latMax &&
        lon >= zona.lonMin && lon <= zona.lonMax) {
      return zona;
    }
  }
  return null;
}

// ─── CALIDAD DE DATOS ─────────────────────────────────────────────────────────

/**
 * alta:  tiene nombre real (de OSM) + coordenadas válidas.
 * media: no tiene nombre real, pero tiene coordenadas válidas y zona estimada.
 * baja:  zona Desconocido, coordenadas inválidas o fuera de bbox.
 */
function calcularCalidad(
  tieneNombreReal: boolean,
  tieneCoords: boolean,
  zona: ZonaBbox | null
): 'alta' | 'media' | 'baja' {
  if (tieneNombreReal && tieneCoords) return 'alta';
  if (!tieneNombreReal && tieneCoords && zona !== null) return 'media';
  return 'baja';
}

// ─── PRIORIDAD DE REVISIÓN ────────────────────────────────────────────────────

/**
 * alta:  tiene nombre real, o está en zona de alta utilidad para familias.
 * media: coordenadas válidas y zona estimada no prioritaria.
 * baja:  zona Desconocido, fuera de bbox o datos insuficientes.
 */
function calcularPrioridad(
  tieneNombreReal: boolean,
  zona: ZonaBbox | null
): 'alta' | 'media' | 'baja' {
  if (tieneNombreReal) return 'alta';
  if (zona !== null && zona.prioridadAlta) return 'alta';
  if (zona !== null) return 'media';
  return 'baja';
}

// ─── GENERADOR DE NOMBRES ─────────────────────────────────────────────────────

/**
 * Genera un nombre descriptivo pero honesto para registros sin nombre en OSM.
 * Formato: "Zona infantil {ZonaNombre} NNN"
 * El contador NNN es independiente por zona.
 */
function crearGeneradorNombres(): (zonaNombre: string) => string {
  const contadores: Record<string, number> = {};
  return (zonaNombre: string): string => {
    contadores[zonaNombre] = (contadores[zonaNombre] ?? 0) + 1;
    const n = String(contadores[zonaNombre]).padStart(3, '0');
    return `Zona infantil ${zonaNombre} ${n}`;
  };
}

// ─── MAIN ─────────────────────────────────────────────────────────────────────

function main(): void {
  console.log('=== Enriquecimiento de zonas infantiles importadas ===\n');
  console.log(`Fecha: ${FECHA}`);
  console.log(`Input:  ${INPUT_PATH}`);
  console.log(`Output: ${OUTPUT_PATH}\n`);

  // 1. Leer input
  if (!fs.existsSync(INPUT_PATH)) {
    console.error(`[ERROR] No se encuentra el archivo de input: ${INPUT_PATH}`);
    console.error(`        Ejecuta primero: npm run import:osm`);
    process.exit(1);
  }

  const raw = JSON.parse(fs.readFileSync(INPUT_PATH, 'utf8'));
  const parques: ParqueBase[] = raw.parques ?? [];
  console.log(`[OK] Registros leídos: ${parques.length}\n`);

  // 2. Enriquecer
  const generarNombre = crearGeneradorNombres();
  const estadisticas = {
    conNombreReal: 0,
    conNombreGenerado: 0,
    calidadAlta: 0,
    calidadMedia: 0,
    calidadBaja: 0,
    prioridadAlta: 0,
    prioridadMedia: 0,
    prioridadBaja: 0,
    porZona: {} as Record<string, number>,
  };

  const enriched: ParqueEnriquecido[] = parques.map((p) => {
    const tieneNombreReal = p.nombre !== 'Zona infantil sin nombre';
    const tieneCoords = typeof p.latitud === 'number' && typeof p.longitud === 'number';

    // Zona estimada
    const zona = tieneCoords ? estimarZona(p.latitud, p.longitud) : null;
    const distritoEstimado = zona?.nombre ?? ZONA_DESCONOCIDA;

    // Nombre
    let nombreGenerado: string;
    let nombreEsGenerado: boolean;
    if (tieneNombreReal) {
      nombreGenerado = p.nombre;
      nombreEsGenerado = false;
    } else {
      nombreGenerado = generarNombre(distritoEstimado);
      nombreEsGenerado = true;
    }

    // Calidad y prioridad
    const calidadDatos = calcularCalidad(tieneNombreReal, tieneCoords, zona);
    const prioridadRevision = calcularPrioridad(tieneNombreReal, zona);

    // Grupo de revisión (para filtrar lotes)
    const grupoRevision = `${distritoEstimado} / ${calidadDatos}`;

    // Campos estimados (transparencia)
    const datosEstimados: string[] = [];
    if (nombreEsGenerado)   datosEstimados.push('nombreGenerado');
    datosEstimados.push('distritoEstimado'); // siempre estimado por coords
    if (zona !== null)       datosEstimados.push('barrioEstimado');
    datosEstimados.push('calidadDatos');
    datosEstimados.push('prioridadRevision');

    // Estadísticas
    if (tieneNombreReal) estadisticas.conNombreReal++;
    else                 estadisticas.conNombreGenerado++;
    if (calidadDatos === 'alta')  estadisticas.calidadAlta++;
    if (calidadDatos === 'media') estadisticas.calidadMedia++;
    if (calidadDatos === 'baja')  estadisticas.calidadBaja++;
    if (prioridadRevision === 'alta')  estadisticas.prioridadAlta++;
    if (prioridadRevision === 'media') estadisticas.prioridadMedia++;
    if (prioridadRevision === 'baja')  estadisticas.prioridadBaja++;
    estadisticas.porZona[distritoEstimado] = (estadisticas.porZona[distritoEstimado] ?? 0) + 1;

    return {
      ...p,
      // Campos de enriquecimiento — añadidos, no reemplazan los originales
      nombreGenerado,
      nombreEsGenerado,
      barrioEstimado: zona !== null ? zona.nombre : null,
      distritoEstimado,
      direccionEstimada: null,  // nunca se inventa dirección
      calidadDatos,
      prioridadRevision,
      grupoRevision,
      requiereRevisionHumana: true as const,
      datosEstimados,
    };
  });

  // 3. Ordenar: primero prioridad alta, luego media, luego baja; dentro de cada grupo, por zona
  const ordenPrioridad = { alta: 0, media: 1, baja: 2 };
  enriched.sort((a, b) => {
    const pA = ordenPrioridad[a.prioridadRevision];
    const pB = ordenPrioridad[b.prioridadRevision];
    if (pA !== pB) return pA - pB;
    return a.distritoEstimado.localeCompare(b.distritoEstimado, 'es');
  });

  // 4. Escribir output
  const output = {
    generadoEl: new Date().toISOString(),
    fuenteOriginal: INPUT_PATH,
    nota: 'Todos los campos marcados en datosEstimados son estimaciones automáticas. No representan datos verificados.',
    estadisticas,
    tandas: {
      tanda1_calidadAlta: {
        count: estadisticas.calidadAlta,
        descripcion: 'Nombre real de OSM + coordenadas válidas. Verificar coords en Google Maps.',
      },
      tanda2_calidadMedia: {
        count: estadisticas.calidadMedia,
        descripcion: 'Sin nombre real pero con coordenadas y zona estimada. Asignar nombre en visita.',
      },
      tanda3_calidadBaja: {
        count: estadisticas.calidadBaja,
        descripcion: 'Zona desconocida o datos insuficientes. Depurar antes de incorporar.',
      },
    },
    parques: enriched,
  };

  const dir = path.dirname(OUTPUT_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(OUTPUT_PATH, JSON.stringify(output, null, 2), 'utf8');

  // 5. Resumen
  console.log('=== RESULTADO ===\n');
  console.log(`Registros procesados:        ${parques.length}`);
  console.log(`Con nombre real (OSM):       ${estadisticas.conNombreReal}`);
  console.log(`Con nombre generado:         ${estadisticas.conNombreGenerado}`);
  console.log('');
  console.log(`Calidad ALTA:                ${estadisticas.calidadAlta}`);
  console.log(`Calidad MEDIA:               ${estadisticas.calidadMedia}`);
  console.log(`Calidad BAJA:                ${estadisticas.calidadBaja}`);
  console.log('');
  console.log(`Prioridad ALTA (rev.):       ${estadisticas.prioridadAlta}`);
  console.log(`Prioridad MEDIA (rev.):      ${estadisticas.prioridadMedia}`);
  console.log(`Prioridad BAJA (rev.):       ${estadisticas.prioridadBaja}`);
  console.log('');
  console.log('─── Registros por zona ───');
  const zonasSorted = Object.entries(estadisticas.porZona).sort((a, b) => b[1] - a[1]);
  for (const [zona, count] of zonasSorted) {
    const bar = '█'.repeat(Math.round(count / parques.length * 40));
    console.log(`  ${zona.padEnd(24)} ${String(count).padStart(4)}  ${bar}`);
  }
  console.log('');
  console.log(`[OK] Archivo escrito en: ${OUTPUT_PATH}`);
}

main();
