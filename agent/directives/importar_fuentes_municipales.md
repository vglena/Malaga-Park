# Directiva: Importar fuentes municipales de parques infantiles

**Versión**: 1.0  
**Fecha**: 2026-05-21  
**Estado**: Lista para ejecutar (fase 1: exploración + script base)

---

## Objetivo

Obtener datos oficiales del Ayuntamiento de Málaga sobre parques infantiles,
zonas de juego y equipamientos relacionados, y transformarlos al modelo `Parque`
de la app para enriquecer y contrastar los datos actuales de OpenStreetMap.

---

## Fuente investigada

### Portal de datos abiertos del Ayuntamiento de Málaga

| Campo | Valor |
|-------|-------|
| URL | https://datosabiertos.malaga.eu |
| Motor | CKAN 2.8 |
| API | https://datosabiertos.malaga.eu/api/3/action/ |
| Licencia | Creative Commons CC BY 4.0 — permite uso y redistribución con atribución |
| Atribución requerida | "Ayuntamiento de Málaga — Datos Abiertos (datosabiertos.malaga.eu)" |

### ¿Existe un dataset específico de parques infantiles?

**No confirmado.** La búsqueda manual de "parque infantil", "zona infantil" y "juegos"
en el portal no devuelve un dataset específico. Sin embargo:

- Existe una familia de **datasets de equipamientos municipales** con estructura estandarizada
  (ejemplos: Parques Caninos, Museos, Bibliotecas, Teatros, etc.)
- Cada equipamiento tiene el mismo esquema de campos
- Es probable que existan datos de parques infantiles bajo nombres como
  "Instalaciones deportivas", "Zonas de juego", "Áreas infantiles" o similar
- La API CKAN permite buscar todos los datasets del portal y confirmar si existe

### Estructura estándar de equipamientos municipales

Los datasets de equipamientos del portal siguen una estructura común:

**GeoJSON (formato principal):**
```json
{
  "type": "FeatureCollection",
  "features": [
    {
      "type": "Feature",
      "geometry": {
        "type": "Point",
        "coordinates": [longitud, latitud]
      },
      "properties": {
        "ID_EQUIPAMIENTO": "12345",
        "NOMBRE": "Nombre del equipamiento",
        "DESCRIPCIÓN": "Descripción del equipamiento",
        "DIRECCIÓN": "Calle y número",
        "TOOLTIP": "Nombre mostrado en mapa",
        "BARRIO": "Nombre del barrio",
        "DISTRITO": "Nombre del distrito",
        "TELÉFONO": "Teléfono de contacto (opcional)",
        "EMAIL": "Email (opcional)",
        "WEB": "URL (opcional)",
        "HORARIO": "Horario (opcional)"
      }
    }
  ]
}
```

**CSV (alternativa):**
```csv
ID_EQUIPAMIENTO,NOMBRE,DESCRIPCIÓN,DIRECCIÓN,BARRIO,DISTRITO,LATITUD,LONGITUD,...
```

**Nota importante sobre coordenadas:**
Los datasets ofrecen dos sistemas de referencia:
- **EPSG 25830** (UTM zona 30N) — coordenadas en metros, NO directamente lat/lon
- **EPSG 4326** (WGS84) — coordenadas en grados decimales, usado por la app

**Siempre usar el recurso EPSG 4326** para obtener latitud/longitud directamente.

---

## Proceso de importación

### Paso 1: Descubrir datasets disponibles

Consultar la API CKAN para encontrar todos los datasets con nombres relevantes:

```bash
# Buscar "infantil" en todos los datasets
GET https://datosabiertos.malaga.eu/api/3/action/package_search?q=infantil

# Buscar "juegos"
GET https://datosabiertos.malaga.eu/api/3/action/package_search?q=juegos

# Buscar "zona de juego"
GET https://datosabiertos.malaga.eu/api/3/action/package_search?q=zona+juego

# Listar todos los datasets (para inspección manual)
GET https://datosabiertos.malaga.eu/api/3/action/package_list
```

### Paso 2: Obtener el GeoJSON del dataset

Una vez identificado el dataset, obtener la URL del recurso GeoJSON EPSG 4326:

```bash
# Ver todos los recursos de un dataset
GET https://datosabiertos.malaga.eu/api/3/action/package_show?id={nombre-del-dataset}
```

### Paso 3: Descargar y filtrar

Descargar el GeoJSON y filtrar features cuyos campos NOMBRE o DESCRIPCIÓN
contengan cualquiera de los términos de búsqueda:

| Término | Ejemplo |
|---------|---------|
| parque infantil | Parque Infantil de La Palma |
| zona infantil | Zona Infantil Calle Real |
| zona de juegos | Zona de Juegos Parque del Oeste |
| juegos infantiles | Juegos Infantiles Carretera de Cádiz |
| parque de mayores | Parque de Mayores e Infantil Llano |
| biosaludable | Parque Biosaludable e Infantil |
| parque y zona | Parque y Zona Infantil |

### Paso 4: Transformar al modelo Parque

Mapeo de campos municipales → Parque:

| Campo municipal | Campo Parque | Notas |
|----------------|-------------|-------|
| `ID_EQUIPAMIENTO` | `id` (con prefijo `mun-`) | ej: `mun-12345` |
| `NOMBRE` | `nombre` | directo |
| `DESCRIPCIÓN` | `descripcion` | si existe; si no, generar genérica |
| `DIRECCIÓN` | `direccion` | directo |
| `BARRIO` | `barrio` | si existe en el dataset |
| `DISTRITO` | campo auxiliar `_raw.DISTRITO` | no hay campo directo en Parque |
| coordenadas GeoJSON | `latitud`, `longitud` | EPSG 4326 directamente |
| (no disponible) | `tipo` | inferir del nombre |
| (no disponible) | `estadoGeneral` | default: `'regular'` |
| (no disponible) | `edadRecomendada` | default: `[]` |
| todos los campos | `_raw` | guardar objeto completo |

### Paso 5: Salidas del script

```
agent/.tmp/municipal_import_raw_YYYY-MM-DD.json
  — Todos los registros tal cual vienen del portal, sin modificar

agent/.tmp/municipal_import_normalized_YYYY-MM-DD.json
  — Registros transformados al modelo Parque[], listos para revisar
```

---

## Limitaciones conocidas

| Limitación | Impacto | Mitigación |
|-----------|---------|-----------|
| Dataset de parques infantiles no confirmado | Puede que no exista | Usar API CKAN para explorar; si no existe, solicitar por correo o usar Geoportal |
| Coordenadas EPSG 25830 en algunos recursos | No son lat/lon directamente | Usar siempre el recurso con EPSG 4326 |
| Sin datos de equipamiento infantil (columpios, toboganes...) | Metadata limitada | Combinar con OSM para enriquecer |
| Horario y teléfono raramente disponibles para parques | Información parcial | Campos opcionales en el modelo |
| Sin fotos | La app necesita fotos | Futura fase; buscar en web del Ayuntamiento |
| Posible desactualización (últimos datasets son de 2017-2022) | Zonas pueden haber cambiado | Indicar fecha en notasVerificacion |

---

## Fuentes alternativas si el dataset no existe

1. **Geoportal de Málaga** — http://callejero.malaga.eu
   - Visor interactivo con capas de equipamientos
   - Algunos datasets son accesibles como WFS (Web Feature Service)
   - Buscar capa "zonas infantiles" o "areas de juego"

2. **Junta de Andalucía — DERA** (Datos Espaciales de Referencia de Andalucía)
   - https://www.ideandalucia.es/portal/
   - Puede tener inventario de equipamientos deportivos o zonas verdes

3. **Catálogo de parques y jardines del Ayuntamiento**
   - https://www.malaga.eu/es/turismo/naturaleza/parques-y-jardines/
   - No es un dataset estructurado, pero contiene listado con nombres

4. **Solicitud directa vía portal de transparencia**
   - https://transparencia.malaga.eu
   - Si no hay dataset, se puede solicitar el inventario como dato abierto

---

## Comando para ejecutar

```bash
cd agent
npx tsx execution/import_municipal_playgrounds.ts
```

Con archivo local:
```bash
cd agent
npx tsx execution/import_municipal_playgrounds.ts --file .tmp/mis_datos.geojson
```

Con URL directa:
```bash
cd agent
npx tsx execution/import_municipal_playgrounds.ts --url https://datosabiertos.malaga.eu/...
```

---

## Integración con OSM (fase futura)

Una vez generado `municipal_import_normalized_YYYY-MM-DD.json`, el siguiente paso
es la fusión con los datos OSM existentes:

1. Cruzar por proximidad geográfica (distancia < 50m entre un punto municipal y uno OSM)
2. Si coinciden: enriquecer el registro OSM con nombre/dirección/barrio municipales
3. Si no coincide: el registro municipal es un parque nuevo que OSM no tiene mapeado
4. Generar `merged_import_YYYY-MM-DD.json` como entrada para el batch de la app

Ver también: [importar_zonas_infantiles.md](importar_zonas_infantiles.md) (pipeline OSM)
