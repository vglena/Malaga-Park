// ─────────────────────────────────────────────────────────────────────────────
// parkService — capa de acceso a datos
//
// Para sustituir los datos demo por datos reales:
//   1. Implementa una función fetchParquesRemoto() que llame a tu API o BD
//   2. Reemplaza FUENTE_DATOS con los datos reales
//   3. Las pantallas no necesitan cambiar: consumen este servicio
// ─────────────────────────────────────────────────────────────────────────────

import { Parque, FiltrosActivos } from '../database/types';
import { PARQUES_DEMO, TODOS_LOS_PARQUES } from '../database/parques';

// ─────────────────────────────────────────────────────────────────────────────
// Modo de datos
//
// Los registros demo (esDemoData: true) se conservan en parques.ts para
// desarrollo, pero se ocultan de la experiencia principal cuando este flag
// está en false. Cambiar a true para ver los datos demo en local.
// ─────────────────────────────────────────────────────────────────────────────
const MOSTRAR_DATOS_DEMO = false;

// Punto de sustitución: cambiar TODOS_LOS_PARQUES por datos reales aquí
const FUENTE_DATOS: Parque[] = TODOS_LOS_PARQUES;

// Dataset activo: excluye esDemoData cuando MOSTRAR_DATOS_DEMO es false
const DATOS_ACTIVOS: Parque[] = MOSTRAR_DATOS_DEMO
  ? FUENTE_DATOS
  : FUENTE_DATOS.filter((p) => !p.esDemoData);

// ─────────────────────────────────────────────
// Funciones de acceso segmentado
// ─────────────────────────────────────────────

/**
 * Lista principal: parques con nombre oficial.
 * Excluye registros con nombreEsGenerado: true (importados sin nombre verificado).
 * Excluye esDemoData cuando MOSTRAR_DATOS_DEMO es false.
 */
export function obtenerParquesLista(): Parque[] {
  return DATOS_ACTIVOS.filter((p) => !p.nombreEsGenerado);
}

/**
 * Todos los puntos para el mapa: incluye importados pendientes de verificación.
 * Excluye esDemoData cuando MOSTRAR_DATOS_DEMO es false.
 */
export function obtenerPuntosMapa(): Parque[] {
  return DATOS_ACTIVOS;
}

/**
 * Solo los registros importados con nombre generado (pendientes de verificación).
 * Para uso interno y herramientas de revisión.
 */
export function obtenerParquesImportadosPendientes(): Parque[] {
  return DATOS_ACTIVOS.filter((p) => p.nombreEsGenerado === true);
}

export function obtenerTodosLosParques(): Parque[] {
  return obtenerParquesLista();
}

export function obtenerParquePorId(id: string): Parque | undefined {
  return DATOS_ACTIVOS.find((p) => p.id === id);
}

export function obtenerBarrios(): string[] {
  const barrios = obtenerParquesLista()
    .map((p) => p.barrio)
    .filter((b) => b && b !== 'Pendiente');
  return Array.from(new Set(barrios)).sort();
}

export function buscarParques(texto: string): Parque[] {
  const query = texto.toLowerCase().trim();
  if (!query) return obtenerParquesLista();
  return obtenerParquesLista().filter(
    (p) =>
      p.nombre.toLowerCase().includes(query) ||
      p.barrio.toLowerCase().includes(query) ||
      p.descripcion.toLowerCase().includes(query)
  );
}

export function filtrarParques(
  parques: Parque[],
  filtros: FiltrosActivos,
  favoritos: string[]
): Parque[] {
  return parques.filter((p) => {
    if (filtros.soloFavoritos && !favoritos.includes(p.id)) return false;
    if (filtros.barrio && p.barrio !== filtros.barrio) return false;
    if (
      filtros.edadRecomendada &&
      !p.edadRecomendada.includes(filtros.edadRecomendada) &&
      !p.edadRecomendada.includes('todas')
    )
      return false;
    if (filtros.sombra && !p.sombra) return false;
    if (filtros.vallado && !p.vallado) return false;
    if (filtros.bancos && !p.bancos) return false;
    if (filtros.fuenteAgua && !p.fuenteAgua) return false;
    if (filtros.banos && !p.banos) return false;
    if (filtros.accesibleCarrito && !p.accesibleCarrito) return false;
    if (filtros.juegosBebes && !p.juegosBebes) return false;
    if (filtros.juegosMayores && !p.juegosMayores) return false;
    if (filtros.buenEstado && p.estadoGeneral !== 'bueno') return false;
    if (filtros.tranquilo && p.tranquilidad !== 'tranquilo') return false;
    if (filtros.cafeteriaCercana && !p.cafeteriaCercana) return false;
    return true;
  });
}

export function contarFiltrosActivos(filtros: FiltrosActivos): number {
  return Object.entries(filtros).filter(([key, val]) => {
    if (key === 'barrio') return val !== null;
    if (key === 'edadRecomendada') return val !== null;
    return val === true;
  }).length;
}

export function calcularDistanciaKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
