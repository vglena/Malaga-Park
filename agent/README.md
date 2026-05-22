# Agent — Soporte de datos

Este directorio contiene procesos de apoyo para importar, limpiar y validar datos de parques.
La app (/app) funciona de forma completamente independiente de este directorio.

## Estructura

- /skills     — Habilidades para scraping, validación y enriquecimiento de datos
- /agents     — Agentes especializados por fuente de datos
- /directives — SOPs para importación y limpieza
- /memory     — Estado persistente de las importaciones
- /execution  — Scripts Python de importación
- /context    — Contexto compartido entre agentes

## Punto de integración con la app

Para sustituir los datos demo por datos reales:
1. Ejecutar el script de importación correspondiente en /execution
2. Exportar los datos al formato Parque[] definido en /app/mobile/database/types.ts
3. Reemplazar PARQUES_DEMO en /app/mobile/services/parkService.ts
