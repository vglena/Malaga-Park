/**
 * prepare_batch.ts
 * ─────────────────────────────────────────────────────────────────────────
 * Selecciona una primera tanda equilibrada de zonas infantiles importadas,
 * lista para revisar antes de incorporarlas a app/mobile/database/parques.ts.
 *
 * CRITERIOS DE SELECCIÓN:
 *   - Incluye todos los registros con calidad alta (nombre real de OSM)
 *   - Incluye registros de calidad media distribuidos por zona
 *   - Excluye calidad baja
 *   - Excluye zona Desconocido
 *   - Reparto proporcional por zona (target: 80-120 total)
 *
 * INPUT:  agent/.tmp/import_enriched_YYYY-MM-DD.json
 * OUTPUT:
 *   agent/.tmp/import_batch_1_YYYY-MM-DD.json
 *   agent/.tmp/import_batch_1_summary_YYYY-MM-DD.md
 *
 * PARA EJECUTAR:
 *   cd agent
 *   npm run batch:prepare
 * ─────────────────────────────────────────────────────────────────────────
 */

import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';

// ─── RUTAS ───────────────────────────────────────────────────────────────────

const __filename = fileURLToPath(import.meta.url);
const __dirname  = path.dirname(__filename);

const FECHA      = process.argv[2] ?? new Date().toISOString().split('T')[0];
const BATCH_NUM  = 1;

const INPUT_PATH   = path.resolve(__dirname, `../.tmp/import_enriched_${FECHA}.json`);
const OUTPUT_JSON  = path.resolve(__dirname, `../.tmp/import_batch_${BATCH_NUM}_${FECHA}.json`);
const OUTPUT_MD    = path.resolve(__dirname, `../.tmp/import_batch_${BATCH_NUM}_summary_${FECHA}.md`);

// ─── CONFIGURACIÓN ────────────────────────────────────────────────────────────

const TARGET_TOTAL    = 100; // tamaño objetivo de la tanda
const MIN_ZONA        = 2;   // mínimo de registros por zona si hay disponibles
const ZONA_DESCONOCIDA = 'Desconocido';

// ─── TIPOS ───────────────────────────────────────────────────────────────────

interface ParqueEnriquecido {
  id: string;
  nombre: string;
  nombreGenerado: string;
  nombreEsGenerado: boolean;
  tipo: string;
  barrio: string;
  barrioEstimado: string | null;
  distritoEstimado: string;
  direccion: string;
  direccionEstimada: null;
  latitud: number;
  longitud: number;
  descripcion: string;
  estadoVerificacion: string;
  fuenteDatos: string;
  fechaImportacion: string;
  notasVerificacion: string;
  calidadDatos: 'alta' | 'media' | 'baja';
  prioridadRevision: 'alta' | 'media' | 'baja';
  grupoRevision: string;
  requiereRevisionHumana: boolean;
  datosEstimados: string[];
  incluirEnApp: boolean;
  [key: string]: unknown;
}

interface RegistroBatch extends Pick<ParqueEnriquecido,
  'id' | 'nombre' | 'nombreGenerado' | 'nombreEsGenerado' | 'tipo' |
  'barrio' | 'barrioEstimado' | 'distritoEstimado' | 'direccion' |
  'direccionEstimada' | 'latitud' | 'longitud' | 'descripcion' |
  'estadoVerificacion' | 'fuenteDatos' | 'fechaImportacion' |
  'notasVerificacion' | 'calidadDatos' | 'prioridadRevision' |
  'grupoRevision' | 'requiereRevisionHumana' | 'datosEstimados'
> {
  listoParaApp: boolean;
  motivoInclusion: string;
}

// ─── SELECCIÓN ────────────────────────────────────────────────────────────────

/**
 * Determina si un registro cumple los criterios mínimos para la tanda.
 */
function esElegible(p: ParqueEnriquecido): boolean {
  return (
    p.calidadDatos !== 'baja' &&
    p.distritoEstimado !== ZONA_DESCONOCIDA &&
    typeof p.latitud === 'number' &&
    typeof p.longitud === 'number'
  );
}

/**
 * Calcula cuota por zona usando distribución proporcional al tamaño,
 * garantizando un mínimo por zona pequeña y un máximo que no exceda TARGET.
 */
function calcularCuotas(
  porZona: Map<string, ParqueEnriquecido[]>,
  targetTotal: number,
  altaCount: number
): Map<string, number> {
  const targetMedia = targetTotal - altaCount; // registros media que queremos
  const zonas = Array.from(porZona.entries());
  const totalElegibles = zonas.reduce((sum, [, arr]) => sum + arr.length, 0);

  const cuotas = new Map<string, number>();

  // Primera pasada: cuota proporcional, mínimo MIN_ZONA
  for (const [zona, arr] of zonas) {
    const proporcional = Math.round((arr.length / totalElegibles) * targetMedia);
    const cuota = Math.max(MIN_ZONA, Math.min(proporcional, arr.length));
    cuotas.set(zona, cuota);
  }

  // Ajustar al target: si la suma supera el objetivo, recortar las zonas grandes
  let suma = Array.from(cuotas.values()).reduce((a, b) => a + b, 0);
  const zonasOrdenadas = zonas.map(([z]) => z)
    .sort((a, b) => (porZona.get(b)!.length) - (porZona.get(a)!.length));

  // Recortar
  let i = 0;
  while (suma > targetMedia && i < zonasOrdenadas.length) {
    const z = zonasOrdenadas[i];
    const actual = cuotas.get(z)!;
    if (actual > MIN_ZONA) {
      cuotas.set(z, actual - 1);
      suma--;
    } else {
      i++;
    }
  }

  // Ampliar si falta (zonas pequeñas pueden tener todos)
  i = zonasOrdenadas.length - 1;
  while (suma < targetMedia && i >= 0) {
    const z = zonasOrdenadas[i];
    const actual = cuotas.get(z)!;
    const disponible = porZona.get(z)!.length;
    if (actual < disponible) {
      cuotas.set(z, actual + 1);
      suma++;
    } else {
      i--;
    }
  }

  return cuotas;
}

/**
 * Ordena registros para priorizar los más útiles dentro de cada zona.
 * Orden: prioridad alta > media > baja, luego nombre real antes que generado.
 */
function ordenarPorUtilidad(registros: ParqueEnriquecido[]): ParqueEnriquecido[] {
  const pOrd = { alta: 0, media: 1, baja: 2 };
  return [...registros].sort((a, b) => {
    const pd = pOrd[a.prioridadRevision] - pOrd[b.prioridadRevision];
    if (pd !== 0) return pd;
    // nombre real primero
    if (!a.nombreEsGenerado && b.nombreEsGenerado) return -1;
    if (a.nombreEsGenerado && !b.nombreEsGenerado) return 1;
    return a.id.localeCompare(b.id);
  });
}

// ─── TRANSFORMACIÓN A BATCH RECORD ───────────────────────────────────────────

function toBatchRecord(p: ParqueEnriquecido, motivoInclusion: string): RegistroBatch {
  const listoParaApp =
    typeof p.latitud === 'number' &&
    typeof p.longitud === 'number' &&
    p.calidadDatos !== 'baja' &&
    p.distritoEstimado !== ZONA_DESCONOCIDA &&
    (p.nombreGenerado?.trim().length ?? 0) > 0;

  return {
    id: p.id,
    nombre: p.nombre,
    nombreGenerado: p.nombreGenerado,
    nombreEsGenerado: p.nombreEsGenerado,
    tipo: p.tipo,
    barrio: p.barrio,
    barrioEstimado: p.barrioEstimado,
    distritoEstimado: p.distritoEstimado,
    direccion: p.direccion,
    direccionEstimada: null,
    latitud: p.latitud,
    longitud: p.longitud,
    descripcion: p.descripcion,
    estadoVerificacion: p.estadoVerificacion, // siempre 'importado'
    fuenteDatos: p.fuenteDatos,
    fechaImportacion: p.fechaImportacion,
    notasVerificacion: p.notasVerificacion,
    calidadDatos: p.calidadDatos,
    prioridadRevision: p.prioridadRevision,
    grupoRevision: p.grupoRevision,
    requiereRevisionHumana: true,
    datosEstimados: p.datosEstimados,
    listoParaApp,
    motivoInclusion,
  };
}

// ─── RESUMEN MARKDOWN ─────────────────────────────────────────────────────────

function generarResumenMd(
  batch: RegistroBatch[],
  descartados: number,
  totalEnriquecidos: number
): string {
  const conNombreReal  = batch.filter(r => !r.nombreEsGenerado).length;
  const conNombreGen   = batch.filter(r => r.nombreEsGenerado).length;
  const calidadAlta    = batch.filter(r => r.calidadDatos === 'alta').length;
  const calidadMedia   = batch.filter(r => r.calidadDatos === 'media').length;
  const reqRevision    = batch.filter(r => r.requiereRevisionHumana).length;
  const listos         = batch.filter(r => r.listoParaApp).length;

  const porZona: Record<string, number> = {};
  for (const r of batch) {
    porZona[r.distritoEstimado] = (porZona[r.distritoEstimado] ?? 0) + 1;
  }
  const zonasSorted = Object.entries(porZona).sort((a, b) => b[1] - a[1]);

  const registrosConNombreReal = batch.filter(r => !r.nombreEsGenerado)
    .map(r => `  - \`${r.id}\` **${r.nombreGenerado}** (${r.distritoEstimado})`).join('\n');

  const lines: string[] = [
    `# Batch 1 — Zonas infantiles importadas`,
    ``,
    `**Generado el**: ${new Date().toISOString().split('T')[0]}  `,
    `**Archivo JSON**: \`import_batch_1_${FECHA}.json\`  `,
    `**Fuente**: OpenStreetMap / Overpass API`,
    ``,
    `---`,
    ``,
    `## Resumen de selección`,
    ``,
    `| Métrica | Valor |`,
    `|---------|-------|`,
    `| Total registros en batch | **${batch.length}** |`,
    `| Descartados (calidad baja / Desconocido) | **${descartados}** |`,
    `| Total enriquecidos origen | **${totalEnriquecidos}** |`,
    `| Con nombre real (OSM) | **${conNombreReal}** |`,
    `| Con nombre generado | **${conNombreGen}** |`,
    `| Calidad ALTA | **${calidadAlta}** |`,
    `| Calidad MEDIA | **${calidadMedia}** |`,
    `| listoParaApp: true | **${listos}** |`,
    `| Requieren revisión humana | **${reqRevision}** (todos) |`,
    ``,
    `---`,
    ``,
    `## Distribución por zona`,
    ``,
    `| Zona | Registros | % del batch |`,
    `|------|-----------|-------------|`,
    ...zonasSorted.map(([z, c]) =>
      `| ${z} | ${c} | ${((c / batch.length) * 100).toFixed(1)}% |`
    ),
    ``,
    `---`,
    ``,
    `## Registros con nombre real`,
    ``,
    `Estos ${conNombreReal} registros provienen directamente de OpenStreetMap con nombre. Son los de mayor confianza.`,
    ``,
    registrosConNombreReal || '_(ninguno)_',
    ``,
    `---`,
    ``,
    `## Riesgos de mostrar estos datos en la app`,
    ``,
    `| Riesgo | Severidad | Mitigación |`,
    `|--------|-----------|------------|`,
    `| **Nombres generados visibles al usuario** | Alta | Mostrar un badge "Pendiente de nombre" o no mostrar el nombre hasta verificar |`,
    `| **Barrio siempre "Pendiente"** | Media | Usar \`distritoEstimado\` como referencia geográfica provisional |`,
    `| **Dirección siempre vacía** | Media | Mostrar solo "Zona aproximada: {distritoEstimado}" |`,
    `| **Coordenadas no verificadas** | Alta | Mostrar aviso "Ubicación aproximada" en el pin del mapa |`,
    `| **Infraestructura desconocida** (sombra, vallado...) | Baja | Mostrar "Sin datos" en lugar de false |`,
    `| **Puntuación 3.0 por defecto** | Media | No mostrar puntuación hasta verificar |`,
    ``,
    `---`,
    ``,
    `## Recomendación de visualización`,
    ``,
    `Antes de incorporar a \`parques.ts\`, aplicar estos filtros de visualización:`,
    ``,
    `1. **Nunca mostrar \`nombre\`** si \`nombreEsGenerado: true\` — usar "Zona infantil" como placeholder.`,
    `2. **Mostrar aviso en la ficha**: _"Datos importados automáticamente. Pendientes de verificación."_`,
    `3. **En el mapa**: pin de color diferente (gris/amarillo) para registros con \`estadoVerificacion: 'importado'\`.`,
    `4. **No mostrar puntuación** para registros importados — usar un placeholder.`,
    `5. **Solo mostrar en mapa**, no en la lista principal, hasta verificar.`,
    ``,
    `---`,
    ``,
    `## Proceso de verificación recomendado`,
    ``,
    `1. Abrir \`import_batch_1_${FECHA}.json\``,
    `2. Filtrar por \`distritoEstimado\` para revisar por lotes geográficos`,
    `3. Para cada registro: verificar pin en Google Maps`,
    `4. Si el parque existe y las coordenadas son correctas:`,
    `   - Asignar nombre real → \`nombreEsGenerado: false\``,
    `   - Asignar barrio → \`barrio: 'NombreReal'\``,
    `   - Cambiar \`estadoVerificacion\` → \`'verificado_parcial'\``,
    `5. Incorporar a \`app/mobile/database/parques.ts\` solo los verificados`,
    `6. Ejecutar \`npx tsc --noEmit\` para verificar TypeScript`,
    ``,
    `---`,
    ``,
    `> **IMPORTANTE**: Ningún registro de este batch está verificado. \`estadoVerificacion: 'importado'\` en todos.`,
    `> No incorporar a producción sin revisión humana.`,
  ];

  return lines.join('\n');
}

// ─── MAIN ─────────────────────────────────────────────────────────────────────

function main(): void {
  console.log('=== Preparación de Batch 1 — Zonas infantiles ===\n');
  console.log(`Fecha: ${FECHA}`);
  console.log(`Input:  ${INPUT_PATH}`);
  console.log(`Output JSON: ${OUTPUT_JSON}`);
  console.log(`Output MD:   ${OUTPUT_MD}\n`);

  if (!fs.existsSync(INPUT_PATH)) {
    console.error(`[ERROR] No se encuentra: ${INPUT_PATH}`);
    console.error(`        Ejecuta primero: npm run enrich:osm`);
    process.exit(1);
  }

  const raw = JSON.parse(fs.readFileSync(INPUT_PATH, 'utf8'));
  const todos: ParqueEnriquecido[] = raw.parques ?? [];
  console.log(`[OK] Registros leídos: ${todos.length}`);

  // ── PASO 1: Separar por calidad ───────────────────────────────────────────
  const elegibles     = todos.filter(esElegible);
  const noElegibles   = todos.filter(p => !esElegible(p));
  const calidadAlta   = elegibles.filter(p => p.calidadDatos === 'alta');
  const calidadMedia  = elegibles.filter(p => p.calidadDatos === 'media');

  console.log(`Elegibles (no baja, no Desconocido): ${elegibles.length}`);
  console.log(`  Calidad alta:  ${calidadAlta.length}`);
  console.log(`  Calidad media: ${calidadMedia.length}`);
  console.log(`No elegibles:    ${noElegibles.length}\n`);

  // ── PASO 2: Agrupar media por zona ────────────────────────────────────────
  const porZona = new Map<string, ParqueEnriquecido[]>();
  for (const p of calidadMedia) {
    const z = p.distritoEstimado;
    if (!porZona.has(z)) porZona.set(z, []);
    porZona.get(z)!.push(p);
  }

  // Ordenar cada zona por utilidad
  for (const [z, arr] of porZona.entries()) {
    porZona.set(z, ordenarPorUtilidad(arr));
  }

  // ── PASO 3: Calcular cuotas por zona ──────────────────────────────────────
  const cuotas = calcularCuotas(porZona, TARGET_TOTAL, calidadAlta.length);

  console.log('─── Cuotas por zona ───');
  for (const [zona, cuota] of Array.from(cuotas.entries()).sort((a, b) => b[1] - a[1])) {
    const disponible = porZona.get(zona)!.length;
    console.log(`  ${zona.padEnd(24)} cuota=${cuota}  disponible=${disponible}`);
  }
  console.log('');

  // ── PASO 4: Seleccionar registros ─────────────────────────────────────────
  const selectedMedia: RegistroBatch[] = [];
  for (const [zona, cuota] of cuotas.entries()) {
    const arr = porZona.get(zona) ?? [];
    const slice = arr.slice(0, cuota);
    for (const p of slice) {
      const motivo = `Calidad media, zona ${zona}, prioridad ${p.prioridadRevision}. Seleccionado en cuota proporcional por zona.`;
      selectedMedia.push(toBatchRecord(p, motivo));
    }
  }

  // Incluir siempre los de calidad alta
  const selectedAlta: RegistroBatch[] = calidadAlta.map(p =>
    toBatchRecord(p, `Calidad alta: nombre real "${p.nombre}" procedente de OpenStreetMap.`)
  );

  // Combinar: alta primero, luego media ordenada por zona
  const batch: RegistroBatch[] = [
    ...selectedAlta,
    ...selectedMedia.sort((a, b) =>
      a.distritoEstimado.localeCompare(b.distritoEstimado, 'es') ||
      a.id.localeCompare(b.id)
    ),
  ];

  const descartados = todos.length - batch.length;

  // ── PASO 5: Escribir JSON ─────────────────────────────────────────────────
  const outputJson = {
    generadoEl: new Date().toISOString(),
    batch: BATCH_NUM,
    fecha: FECHA,
    fuenteOriginal: INPUT_PATH,
    nota: 'Ningún registro está verificado. estadoVerificacion=importado en todos. No incorporar a producción sin revisión humana.',
    stats: {
      total: batch.length,
      descartados,
      conNombreReal: batch.filter(r => !r.nombreEsGenerado).length,
      conNombreGenerado: batch.filter(r => r.nombreEsGenerado).length,
      calidadAlta: batch.filter(r => r.calidadDatos === 'alta').length,
      calidadMedia: batch.filter(r => r.calidadDatos === 'media').length,
      listoParaApp: batch.filter(r => r.listoParaApp).length,
    },
    parques: batch,
  };

  const dir = path.dirname(OUTPUT_JSON);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(OUTPUT_JSON, JSON.stringify(outputJson, null, 2), 'utf8');
  console.log(`[OK] JSON escrito: ${OUTPUT_JSON}`);

  // ── PASO 6: Escribir Markdown ─────────────────────────────────────────────
  const md = generarResumenMd(batch, descartados, todos.length);
  fs.writeFileSync(OUTPUT_MD, md, 'utf8');
  console.log(`[OK] MD  escrito: ${OUTPUT_MD}`);

  // ── PASO 7: Resumen en consola ────────────────────────────────────────────
  console.log('\n=== RESUMEN ===\n');
  console.log(`Total seleccionados: ${batch.length}`);
  console.log(`Total descartados:   ${descartados}`);
  console.log(`Con nombre real:     ${outputJson.stats.conNombreReal}`);
  console.log(`Con nombre generado: ${outputJson.stats.conNombreGenerado}`);
  console.log(`listoParaApp: true   ${outputJson.stats.listoParaApp}`);
  console.log('');
  console.log('─── Por zona ───');
  const porZonaFinal: Record<string, number> = {};
  for (const r of batch) {
    porZonaFinal[r.distritoEstimado] = (porZonaFinal[r.distritoEstimado] ?? 0) + 1;
  }
  for (const [z, c] of Object.entries(porZonaFinal).sort((a,b) => b[1]-a[1])) {
    const bar = '█'.repeat(Math.round(c / batch.length * 30));
    console.log(`  ${z.padEnd(24)} ${String(c).padStart(4)}  ${bar}`);
  }
}

main();
