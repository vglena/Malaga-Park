# Directiva: Enriquecer zonas infantiles importadas

**Versión**: 1.0  
**Fecha**: 2026-05-21  
**Dominio**: datos / enriquecimiento  
**Depende de**: `importar_zonas_infantiles.md`  
**Estado**: activa

---

## Problema

El script `import_playgrounds_osm.ts` genera registros con coordenadas válidas al 100%
pero con metadatos muy pobres: el 98,4% de los registros de Málaga en OSM
no tienen nombre, barrio ni dirección.

Revisar 400+ registros manualmente uno a uno no es viable.

---

## Objetivo

Enriquecer automáticamente los registros importados con:
- Nombre generado honesto (marcado como estimado)
- Zona/distrito geográfico estimado a partir de coordenadas
- Calidad de datos calculada
- Prioridad de revisión
- Agrupación para revisión por lotes

**Principio**: todo dato que no venga de OSM debe quedar marcado como estimado.
Nada se marca como verificado en este paso.

---

## Script

`agent/execution/enrich_imported_playgrounds.ts`

**Input**: `agent/.tmp/import_review_YYYY-MM-DD.json`  
**Output**: `agent/.tmp/import_enriched_YYYY-MM-DD.json`  
**Comando**:
```powershell
cd agent
npm run enrich:osm
```

---

## Campos añadidos por el enriquecimiento

| Campo | Tipo | Descripción |
|-------|------|-------------|
| `nombreGenerado` | string | Nombre para mostrar. Si hay nombre real, es el mismo. Si no, generado. |
| `nombreEsGenerado` | boolean | `true` si el nombre fue generado automáticamente, `false` si vino de OSM. |
| `barrioEstimado` | string \| null | Zona estimada por coordenadas. Nunca oficial. |
| `distritoEstimado` | string | Nombre de la zona geográfica estimada. |
| `direccionEstimada` | string \| null | Siempre `null` en este paso (no se inventa dirección). |
| `calidadDatos` | 'alta' \| 'media' \| 'baja' | Alta = nombre real. Media = zona estimada + coords. Baja = solo coords o dudoso. |
| `prioridadRevision` | 'alta' \| 'media' \| 'baja' | Alta = nombre real o zona céntrica. |
| `grupoRevision` | string | Zona + calidad para agrupar en lotes de revisión. |
| `requiereRevisionHumana` | boolean | Siempre `true` en este paso. |
| `datosEstimados` | string[] | Lista de campos que son estimados, no verificados. |

---

## Zonas geográficas de Málaga capital

Definidas por bounding boxes aproximados (prioridad de arriba a abajo):

| Zona | Lat mín | Lat máx | Lon mín | Lon máx |
|------|---------|---------|---------|---------|
| Centro | 36.710 | 36.730 | -4.445 | -4.405 |
| Málaga Este | 36.700 | 36.760 | -4.410 | -4.350 |
| Bailén-Miraflores | 36.730 | 36.760 | -4.455 | -4.415 |
| Palma-Palmilla | 36.720 | 36.760 | -4.490 | -4.455 |
| Ciudad Jardín | 36.695 | 36.720 | -4.455 | -4.425 |
| Cruz de Humilladero | 36.680 | 36.710 | -4.470 | -4.425 |
| Carretera de Cádiz | 36.680 | 36.720 | -4.530 | -4.470 |
| Teatinos-Universidad | 36.715 | 36.745 | -4.520 | -4.485 |
| Puerto de la Torre | 36.730 | 36.760 | -4.530 | -4.490 |
| Campanillas | 36.720 | 36.760 | -4.570 | -4.530 |
| Churriana | 36.675 | 36.720 | -4.570 | -4.530 |
| Desconocido | — | — | — | — |

Los bounding boxes son aproximados para agrupación de lotes, no para datos oficiales.

---

## Lógica de calidadDatos

```
nombre real + coords válidas → 'alta'
no nombre + coords válidas + zona ≠ Desconocido → 'media'
fuera de bbox / zona Desconocido / coords inválidas → 'baja'
```

---

## Lógica de prioridadRevision

```
nombre real → 'alta'
zona en [Centro, Málaga Este, Bailén-Miraflores, Teatinos-Universidad] → 'alta'
coords válidas + zona estimada → 'media'
resto → 'baja'
```

---

## Nombres generados

Patrón: `Zona infantil {ZonaNombre} {NNN:03d}`

Ejemplos:
- `Zona infantil Centro 001`
- `Zona infantil Málaga Este 014`
- `Zona infantil Teatinos-Universidad 003`
- `Zona infantil Desconocido 002`

El campo `nombreEsGenerado: true` indica al operador que este nombre NO procede de datos reales.

---

## Flujo posterior al enriquecimiento

1. Abrir `import_enriched_YYYY-MM-DD.json`
2. Filtrar por `grupoRevision` para revisar por lotes geográficos
3. Para cada registro: verificar coordenadas en Google Maps, asignar nombre real
4. Cambiar `estadoVerificacion` a `'verificado_parcial'` cuando confirmes el parque
5. Cambiar `nombreEsGenerado: false` cuando asignes nombre real
6. Incorporar a `app/mobile/database/parques.ts`

---

## Reglas críticas

- No inventar dirección oficial → `direccionEstimada: null` siempre
- No cambiar `estadoVerificacion` → sigue siendo `'importado'`
- No tocar `app/mobile/` en ningún paso de este flujo
- Todo campo estimado → aparece en `datosEstimados[]`
