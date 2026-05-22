// Script para generar app/mobile/database/parques_osm.ts desde el batch JSON
// Uso: node agent/execution/gen_parques_osm.js
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const batchFile = path.join(ROOT, 'agent', '.tmp', 'import_batch_1_2026-05-21.json');
const outFile = path.join(ROOT, 'app', 'mobile', 'database', 'parques_osm.ts');

const j = JSON.parse(fs.readFileSync(batchFile, 'utf8'));
const parques = j.parques;

function q(v) { return JSON.stringify(v); }

const lines = [];
lines.push("import { Parque } from './types';");
lines.push('');
lines.push('// ─────────────────────────────────────────────');
lines.push('// PARQUES IMPORTADOS DE OSM — Batch 1 (2026-05-21)');
lines.push('// 99 registros: 7 con nombre real, 92 con nombre generado.');
lines.push('// estadoVerificacion: importado — pendientes de verificación humana.');
lines.push('// NO modificar manualmente. Generado por agent/execution/prepare_batch.ts');
lines.push('// ─────────────────────────────────────────────');
lines.push('');
lines.push('export const PARQUES_OSM: Parque[] = [');

parques.forEach((p, i) => {
  const isLast = i === parques.length - 1;
  const nombre = p.nombreGenerado || p.nombre;
  const barrio = p.barrioEstimado || p.barrio || 'Pendiente';
  const direccion = (p.direccion && p.direccion !== 'Sin dirección registrada')
    ? p.direccion
    : 'Sin dirección registrada';
  const desc = p.descripcion || 'Zona infantil importada de OpenStreetMap.';
  const notas = p.notasVerificacion || '';

  lines.push('  {');
  lines.push('    id: ' + q(p.id) + ',');
  lines.push('    nombre: ' + q(nombre) + ',');
  lines.push("    tipo: 'zona_infantil',");
  lines.push('    barrio: ' + q(barrio) + ',');
  lines.push('    direccion: ' + q(direccion) + ',');
  lines.push('    latitud: ' + p.latitud + ',');
  lines.push('    longitud: ' + p.longitud + ',');
  lines.push('    descripcion: ' + q(desc) + ',');
  lines.push('    edadRecomendada: [],');
  lines.push('    sombra: false,');
  lines.push('    vallado: false,');
  lines.push('    bancos: false,');
  lines.push('    fuenteAgua: false,');
  lines.push('    banos: false,');
  lines.push('    cafeteriaCercana: false,');
  lines.push('    accesibleCarrito: false,');
  lines.push('    accesibleSillaRuedas: false,');
  lines.push("    estadoGeneral: 'regular',");
  lines.push("    tranquilidad: 'moderado',");
  lines.push('    equipamientoInfantil: [],');
  lines.push('    columpios: false,');
  lines.push('    toboganes: false,');
  lines.push('    juegosBebes: false,');
  lines.push('    juegosMayores: false,');
  lines.push('    zonaDeportiva: false,');
  lines.push("    consejosFamilias: '',");
  lines.push('    puntuacionFamiliar: 0,');
  lines.push("    fechaUltimaRevision: '2026-05-21',");
  lines.push('    esDemoData: false,');
  lines.push("    estadoVerificacion: 'importado',");
  lines.push("    fuenteDatos: 'OpenStreetMap',");
  lines.push('    fechaImportacion: ' + q(p.fechaImportacion || '2026-05-21') + ',');
  if (notas) lines.push('    notasVerificacion: ' + q(notas) + ',');
  lines.push('    nombreGenerado: ' + q(nombre) + ',');
  lines.push('    nombreEsGenerado: ' + (p.nombreEsGenerado === true ? 'true' : 'false') + ',');
  lines.push('  }' + (isLast ? '' : ','));
});

lines.push('];');
lines.push('');

fs.writeFileSync(outFile, lines.join('\n'), 'utf8');
console.log('Generado: ' + outFile);
console.log('Registros: ' + parques.length);
console.log('Con nombre generado: ' + parques.filter(p => p.nombreEsGenerado).length);
console.log('Con nombre real: ' + parques.filter(p => !p.nombreEsGenerado).length);
