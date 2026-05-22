# Directiva: Cruce espacial OSM × Zonas Verdes Municipales

**Versión**: 1.0  
**Fecha**: 2026-05-21  
**Estado**: Lista. Requiere descarga manual del GeoJSON municipal.

---

## Objetivo

Cruzar los puntos de zonas infantiles importados de OpenStreetMap con los polígonos
de zonas verdes del Ayuntamiento de Málaga (dataset SIC Zona Verde) para enriquecer
las fichas de los parques que no tienen nombre real.

**No se marca nada como verificado. No se inventan nombres.**  
El cruce solo asigna nombres cuando:
1. El punto OSM cae geométricamente dentro del polígono municipal, **y**
2. El polígono municipal tiene un nombre (`NOMZONAVERDE` no vacío)

---

## Antecedentes

- No existe dataset específico de "parques infantiles" en el portal municipal.
- El dataset `sistema-de-informacion-cartografica-zona-verde` es el mejor proxy disponible:
  965 polígonos de zonas verdes, actualizado 2025-04-28.
- Solo 29/965 polígonos tienen nombre. El resto son áreas anónimas.
- Los puntos OSM tienen 427/434 registros sin nombre real (`nombreEsGenerado: true`).
- El cruce puede mejorar fichas de los puntos OSM que caigan dentro de los 29 polígonos nombrados.

---

## Fuentes

| Fuente | Archivo local | Origen |
|--------|--------------|--------|
| Puntos OSM enriquecidos | `agent/.tmp/import_enriched_2026-05-21.json` | Script `enrich_imported_playgrounds.ts` |
| Polígonos municipales | `agent/.tmp/sic_zona_verde.geojson` | Descarga manual (ver abajo) |

### Cómo obtener sic_zona_verde.geojson

```bash
# Desde PowerShell (carpeta agent):
Invoke-WebRequest `
  -Uri "https://datosabiertos.malaga.eu/recursos/urbanismoEInfraestructura/planimetria/callejero/da_cartografiaZonaVerde-4326.geojson" `
  -OutFile ".tmp/sic_zona_verde.geojson" `
  -Headers @{"User-Agent"="MalagaParkApp/1.0"}

# O con curl (si disponible):
curl -o agent/.tmp/sic_zona_verde.geojson \
  "https://datosabiertos.malaga.eu/recursos/urbanismoEInfraestructura/planimetria/callejero/da_cartografiaZonaVerde-4326.geojson"
```

**Formato esperado**: GeoJSON `FeatureCollection` con features de tipo `Polygon` o `MultiPolygon`.  
**Sistema de referencia**: EPSG 4326 (coordenadas en grados decimales).  
**Campos**: `ID_ZONAVERDE`, `NOMZONAVERDE`, `CODFACTORESCALA`.  
**Tamaño aproximado**: < 5 MB.

---

## Proceso

### Paso 1: Preparar archivos

1. Descargar `sic_zona_verde.geojson` (ver arriba)
2. Verificar que existe `import_enriched_2026-05-21.json`

### Paso 2: Ejecutar el script

```bash
cd agent
npx tsx execution/spatial_join_osm_zonas_verdes.ts
```

Con rutas personalizadas:
```bash
npx tsx execution/spatial_join_osm_zonas_verdes.ts \
  --osm-file .tmp/import_enriched_2026-05-21.json \
  --municipal-file .tmp/sic_zona_verde.geojson
```

### Paso 3: Revisar salidas

```
agent/.tmp/osm_zonas_verdes_join_2026-05-21.json     — join completo por registro
agent/.tmp/osm_zonas_verdes_join_summary_2026-05-21.md — resumen estadístico
```

### Paso 4: Interpretar resultados

- Registros con `matchTipo: "dentro_poligono"` + `zonaVerdeMunicipalTieneNombre: true`
  son los candidatos a mejorar su ficha con un nombre sugerido.
- Registros con `puedeMejorarFicha: true` son los prioritarios para revisión humana.
- **El script no actualiza ningún archivo de la app.** Solo genera el join para análisis.

---

## Reglas de asignación de nombre sugerido

| Condición | `nombreSugerido` | `nombreSugeridoFuente` |
|-----------|-----------------|----------------------|
| Tiene nombre OSM real (`nombreEsGenerado: false`) | Nombre OSM original | `'osm'` |
| Sin nombre + dentro de polígono con nombre | `"Zona infantil en [NOMZONAVERDE]"` | `'municipal_sic'` |
| Sin nombre + dentro de polígono sin nombre | Nombre generado anterior | `'generado'` |
| Sin match espacial | Nombre generado anterior | `'generado'` |

---

## Limitaciones

| Limitación | Impacto |
|-----------|---------|
| Solo 29/965 polígonos tienen nombre | Cobertura máxima del ~3% de polígonos nombrados |
| Polígonos son zonas verdes genéricas, no zonas infantiles | Un polígono puede contener tanto una zona infantil como un parque canino |
| Precisión OSM variable | Un punto puede estar a 10-50m del centro real — podría quedar fuera del polígono |
| Polígonos de zona verde pueden no coincidir exactamente con los límites del parque infantil | El polígono puede ser más grande (toda la zona verde) que la zona infantil en sí |
| Sin conversión de coordenadas | Ambas fuentes deben estar en EPSG 4326; el script verifica esto |

---

## Siguiente paso después del cruce

1. **Revisar `puedeMejorarFicha: true`** — son los candidatos a enriquecer
2. **Si hay muchos matches**: crear un script `apply_sic_enrichment.ts` que aplique los nombres sugeridos al archivo de app
3. **Si hay pocos matches**: la prioridad sigue siendo la verificación manual de los 7 parques con nombre (`osm_named_verification_results_2026-05-21.md`)

---

## Archivos relacionados

- `execution/spatial_join_osm_zonas_verdes.ts` — script principal
- `execution/import_municipal_playgrounds.ts` — exploración y descarga de datasets municipales
- `directives/importar_fuentes_municipales.md` — contexto de la fuente municipal
- `memory/data_sources.md` — registro de fuentes
