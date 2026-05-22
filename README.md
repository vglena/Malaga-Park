# Málaga Park

Mobile app for families with children in Málaga. Find parks and playgrounds filtered by neighbourhood, recommended age, facilities (shade, fencing, restrooms, water fountain…) and save favourites.

Built with **Expo / React Native** (SDK 54, TypeScript). No backend — all data is bundled inside the app.

---

## MVP Status — May 2026

| Metric | Value |
|--------|-------|
| Parks visible in main list | 17 |
| Points visible on map | 109 |
| Locations pending verification (map only) | 92 |
| Hidden demo records | 5 |
| Google Cloud / real API keys | ❌ none |
| UI language | Spanish |
| Platform | iOS (Apple Maps) · Android (Expo Go) |

The app is ready for **private demo**. Not published on any store.

---

## Running the app

```bash
cd app/mobile
npm install
npx expo start
```

Open the app on your phone with **Expo Go** by scanning the QR code.  
Requires Node.js ≥ 18 and Expo Go installed.

---

## Repository structure

```
/
├── app/
│   └── mobile/             # Expo/React Native app
│       ├── screens/        # Screens (Home, List, Map, Detail, Favourites…)
│       ├── services/       # parkService.ts — data access layer
│       ├── database/       # parques.ts, parques_osm.ts, types.ts
│       ├── components/     # TarjetaParque, BuscadorParques…
│       └── constants/      # Colours, navigation routes
│
└── agent/                  # Data pipeline (independent from the app)
    ├── execution/          # Node.js scripts: import, enrich, prepare batch
    ├── memory/             # Pipeline persistent state
    └── .tmp/               # Temporary working files (regenerable)
```

The app works independently of the `agent/` directory. The pipeline is only used to prepare and incorporate new data.

---

## Data status

### Parks in main list (17)

Parks with a verified name, visible in list, detail and favourites.

- **10 records** partially verified from public sources
- **7 records** imported from OpenStreetMap with a real name confirmed in OSM (`estadoVerificacion: 'importado'`, `nombreEsGenerado: false`)

The 7 OSM parks with a name show a notice banner on their detail page. Their neighbourhoods are pending manual correction (currently `'Pendiente'`).

### Map points (109)

Includes the 17 list parks plus 92 additional locations.

- **92 records** imported from OpenStreetMap without a verified name (`nombreEsGenerado: true`)
- Shown as **grey pins** on the map
- No detail page
- Their callout reads: "Location imported from OpenStreetMap. Information pending review."

### Demo records (5, hidden)

Five parks with fictional or partial data from the initial stage. They do not appear in any view because `MOSTRAR_DATOS_DEMO = false` in `parkService.ts`.

To re-enable them in development:

```typescript
// app/mobile/services/parkService.ts
const MOSTRAR_DATOS_DEMO = true;
```

---

## Data sources

| Source | Records | Status |
|--------|---------|--------|
| Initial internal data | 15 | 10 visible (verificado_parcial), 5 hidden (demo) |
| OpenStreetMap (Overpass API) | 99 | 7 with real name in list, 92 map-only |

OpenStreetMap data is imported via the pipeline in `agent/execution/`. Coordinates, name and type are original OSM values. All other fields (facilities, rating) default to null until manual verification.

**Atribución**: © OpenStreetMap contributors — licencia ODbL ([openstreetmap.org/copyright](https://openstreetmap.org/copyright)).

---

## Política de datos

- **Datos demo**: se conservan en el código para desarrollo pero se ocultan en modo presentación (`MOSTRAR_DATOS_DEMO = false`).
- **Datos importados**: no se marcan como `verificado_parcial` hasta que un humano comprueba la ubicación, el nombre y al menos un campo de instalaciones.
- **Datos pendientes**: siempre se indican claramente en la UI (banner en ficha, pin gris en mapa, texto en Acerca de).
- **Sin datos inventados**: los campos no verificados se dejan en su valor por defecto (`false`, `0`, `[]`) y se muestran como "Información pendiente de verificación".

---

## Política de mapas

- El MVP usa `react-native-maps` sin proveedor explícito.
  - **iOS**: Apple Maps (sin coste, sin key).
  - **Android Expo Go**: mapa integrado en el cliente de Expo.
- **No hay ninguna API key de Google** en el proyecto. El bloque `config.googleMaps` fue eliminado de `app.json`.
- **Android standalone (pendiente de decisión antes de publicar)**:
  - Opción A: Google Maps SDK — requiere key en variable de entorno, no commitear.
  - Opción B: WebView + Leaflet + tiles OSM — cero dependencia de Google.

---

## Pendiente antes de publicación en tiendas

1. **Verificar los 7 OSM con nombre real**  
   Usar `agent/.tmp/osm_named_verification_results_2026-05-21.md`.  
   Para cada uno: comprobar ubicación, confirmar barrio real, verificar instalaciones mínimas.  
   Actualizar `estadoVerificacion` de `'importado'` a `'verificado_parcial'` en `parques_osm.ts`.

2. **Corregir los barrios `'Pendiente'`**  
   Los 7 OSM nombrados tienen `barrio: 'Pendiente'`. Rellenar con el barrio real tras verificación.

3. **Decidir mapa Android standalone**  
   Elegir entre Google Maps SDK o WebView+Leaflet antes del primer build de producción.

4. **Añadir fotos reales**  
   El campo `fotos: string[]` existe en el tipo `Parque` pero ningún registro tiene imágenes.

5. **Eliminar o retirar los 5 registros demo**  
   Cambiar `esDemoData: true` a `false` o eliminar las entradas de `parques.ts` antes de subir a tiendas.

6. **Revisión legal de la atribución OSM**  
   Asegurarse de que la atribución ODbL es visible en mapa y en la pantalla Acerca de (ya está implementada, revisar si cumple los requisitos de la licencia para distribución pública).

---

## Comandos útiles

### App

```bash
# Arrancar en modo desarrollo
cd app/mobile
npx expo start

# Arrancar apuntando a Expo Go directamente
npx expo start --go
```

### Pipeline de datos (desde /agent)

```bash
cd agent

# 1. Importar zonas infantiles desde OpenStreetMap
npm run import:osm

# 2. Enriquecer con datos de zona y calidad
npm run enrich:osm

# 3. Seleccionar siguiente lote para incorporar a la app
npm run batch:prepare

# 4. Regenerar parques_osm.ts desde el último batch aprobado
node ../agent/execution/gen_parques_osm.js
```

Los archivos intermedios se guardan en `agent/.tmp/` y pueden borrarse y regenerarse en cualquier momento.

---

## Convenciones del código

- Toda la lógica de acceso a datos pasa por `app/mobile/services/parkService.ts`. Las pantallas no importan datos directamente.
- Los registros importados nunca se marcan como verificados sin revisión humana.
- Secretos y API keys van en `.env` (no versionado). Nunca en código ni en `app.json`.
- `node_modules/` está en `.gitignore`.
