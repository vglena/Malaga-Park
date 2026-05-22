# Directiva: Importar zonas infantiles desde OpenStreetMap

**Versión**: 1.0  
**Fecha**: 2026-05-21  
**Dominio**: datos / importación  
**Estado**: borrador operativo

---

## Objetivo

Ampliar el inventario de parques infantiles y zonas de juego en Málaga capital pasando de los 15 registros actuales (prueba técnica) a un inventario representativo de la ciudad, usando OpenStreetMap como fuente inicial.

---

## Inputs

| Input | Descripción |
|-------|-------------|
| Consulta Overpass API | `leisure=playground` dentro del bounding box de Málaga capital |
| Modelo `Parque` | Definido en `app/mobile/database/types.ts` |
| Parques existentes | `app/mobile/database/parques.ts` (15 registros) |

---

## Flujo de importación

```
Overpass API
    │
    ▼
Extraer nodos/ways/relations con leisure=playground en Málaga
    │
    ▼
Transformar a objeto Parque (mapeo de campos)
    │
    ▼
Deduplicar contra parques existentes (por coordenadas ±50m y por nombre)
    │
    ▼
Marcar estadoVerificacion: 'importado'
    │
    ▼
Exportar a JSON intermedio  →  Revisar manualmente  →  Pegar en parques.ts
```

---

## Mapeo de campos OSM → Parque

| Campo OSM | Campo Parque | Valor por defecto si ausente |
|-----------|-------------|------------------------------|
| `@id` (node/way) | `id` → `osm-{id}` | — |
| `name` | `nombre` | `'Zona infantil sin nombre'` |
| `lat`, `lon` (centroide) | `latitud`, `longitud` | — (obligatorio) |
| `addr:street` + `addr:housenumber` | `direccion` | `'Sin dirección registrada'` |
| — | `barrio` | `'Pendiente'` (enriquecer con geocodificación inversa) |
| `leisure=playground` | `tipo` | `'zona_infantil'` |
| — | `descripcion` | `'Zona infantil importada de OpenStreetMap.'` |
| — | `edadRecomendada` | `['todas']` |
| `playground:min_age` / `playground:max_age` | `edadRecomendada` | inferir si disponible |
| `access=yes` / `fee=no` | `precio` | `'Gratuito'` |
| `opening_hours` | `horario` | `undefined` |
| `surface` | — | ignorar por ahora |

---

## Campos de control de calidad (obligatorios en importación)

```typescript
estadoVerificacion: 'importado',
fuenteDatos: 'OpenStreetMap',
fechaImportacion: '2026-XX-XX',   // fecha de la ejecución
notasVerificacion: 'Datos importados automáticamente, pendientes de verificación.',
esDemoData: false,
```

**No** asignar `verificado_parcial` ni `verificado_in_situ` en el script. Solo un humano puede cambiar eso.

---

## Deduplicación

1. **Por coordenadas**: si existe un parque a menos de 50 metros del nuevo registro, se considera duplicado.
2. **Por nombre**: si el nombre normalizado (minúsculas, sin tildes, sin espacios extra) coincide exactamente, se considera duplicado.
3. En caso de duda → conservar el registro existente y loguear el conflicto.

---

## Campos que el script NO puede rellenar (requieren verificación humana)

- `estadoGeneral` → poner `'regular'` como valor neutro
- `tranquilidad` → poner `'moderado'` como valor neutro
- `sombra`, `vallado`, `bancos`, `fuenteAgua`, `banos` → `false` por defecto
- `cafeteriaCercana`, `aparcamiento` → `false` por defecto
- `fotos` → array vacío `[]`
- `transportePublico` → `undefined`
- `consejosFamilias` → `'Pendiente de verificación.'`
- `puntuacionFamiliar` → `3.0` (valor neutro)
- `fechaUltimaRevision` → fecha de importación

---

## Flujo de verificación posterior a la importación

1. Exportar `import_output.json`
2. Revisar en QGIS o Google Maps que los pines caen en el lugar correcto
3. Añadir barrio correcto (geocodificación inversa o manual)
4. Foto de referencia (Google Street View o visita)
5. Cambiar `estadoVerificacion` a `'verificado_parcial'`
6. Pegar el registro en `parques.ts`

---

## Script de importación

`agent/execution/import_playgrounds_osm.ts`

Ver comentarios internos del script para detalles de implementación.

---

## Edge cases

| Caso | Tratamiento |
|------|------------|
| Elemento OSM sin nombre | `nombre: 'Zona infantil sin nombre'` + nota en `notasVerificacion` |
| Elemento OSM tipo `way` o `relation` | Calcular centroide de los nodos |
| Coordenadas fuera del bounding box de Málaga capital | Descartar |
| OSM ID ya importado previamente | Saltar, loguear como "ya existe" |
| Nombre duplicado con parque existente | Loguear como conflicto, no importar |

---

## Bounding box de Málaga capital

```
Sur:   36.6800
Norte: 36.7600
Oeste: -4.5600
Este:  -4.3500
```

Consulta Overpass completa (Overpass QL):

```
[out:json][timeout:60];
(
  node["leisure"="playground"](36.6800,-4.5600,36.7600,-4.3500);
  way["leisure"="playground"](36.6800,-4.5600,36.7600,-4.3500);
  relation["leisure"="playground"](36.6800,-4.5600,36.7600,-4.3500);
);
out center;
```

Endpoint: `https://overpass-api.de/api/interpreter`

---

## Resultado esperado tras importación

- ~50–200 zonas infantiles nuevas con `estadoVerificacion: 'importado'`
- JSON intermedio en `.tmp/import_output_YYYY-MM-DD.json`
- Ningún parque existente modificado o eliminado
- TypeScript válido (`npx tsc --noEmit` sin errores)
