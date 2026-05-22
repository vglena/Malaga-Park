// ─────────────────────────────────────────────
// Tipos base del modelo de datos de parques
// ─────────────────────────────────────────────

export type TipoParque =
  | 'parque'
  | 'zona_infantil'
  | 'parque_grande'
  | 'plaza_con_juegos'
  | 'zona_verde'
  | 'zona_infantil_playa'
  | 'parque_biosaludable';

// Estado de verificación de los datos del parque
export type EstadoVerificacion =
  | 'demo'              // datos ficticios o de prueba
  | 'importado'         // importado de fuente externa, sin validar
  | 'verificado_parcial'// comprobado parcialmente (fotos, web, etc.)
  | 'verificado_in_situ'; // verificado presencialmente

export type EstadoGeneral = 'bueno' | 'regular' | 'malo';

export type NivelTranquilidad = 'tranquilo' | 'moderado' | 'ruidoso';

export type EdadRecomendada = 'bebes' | 'pequenos' | 'mayores' | 'todas';

// ─────────────────────────────────────────────
// Modelo principal: Parque
// ─────────────────────────────────────────────

export interface Parque {
  id: string;
  nombre: string;
  tipo: TipoParque;
  barrio: string;
  direccion: string;
  latitud: number;
  longitud: number;
  descripcion: string;
  edadRecomendada: EdadRecomendada[];

  // Infraestructura
  sombra: boolean;
  vallado: boolean;
  bancos: boolean;
  fuenteAgua: boolean;
  banos: boolean;
  cafeteriaCercana: boolean;
  accesibleCarrito: boolean;
  accesibleSillaRuedas: boolean;

  // Estado
  estadoGeneral: EstadoGeneral;
  tranquilidad: NivelTranquilidad;

  // Equipamiento infantil
  equipamientoInfantil: string[];
  columpios: boolean;
  toboganes: boolean;
  juegosBebes: boolean;
  juegosMayores: boolean;
  zonaDeportiva: boolean;

  // Para familias
  consejosFamilias: string;
  puntuacionFamiliar: number; // 1–5
  fechaUltimaRevision: string; // YYYY-MM-DD

  // Metadatos de control de calidad
  esDemoData: boolean; // legacy — usar estadoVerificacion en parques nuevos
  estadoVerificacion?: EstadoVerificacion;
  fuenteDatos?: string;            // ej: 'OpenStreetMap', 'Ayuntamiento', 'visita propia'
  fechaImportacion?: string;       // YYYY-MM-DD — cuándo entró el registro
  fechaUltimaVerificacion?: string;// YYYY-MM-DD — última comprobación real
  notasVerificacion?: string;      // notas internas del verificador
  nombreGenerado?: string;         // nombre de display (real OSM o generado automáticamente)
  nombreEsGenerado?: boolean;      // true = nombre generado automáticamente, pendiente de verificación

  // Información adicional de alto valor para familias
  fotos?: string[];         // URLs o rutas locales
  horario?: string;         // ej: 'Acceso libre' o '9:00–21:00'
  aparcamiento?: boolean;   // hay aparcamiento cercano
  transportePublico?: string; // ej: 'Bus C2, parada Velázquez'
  precio?: string;          // ej: 'Gratuito' o '3€ adultos / gratis <12'
}

// ─────────────────────────────────────────────
// Filtros activos
// ─────────────────────────────────────────────

export interface FiltrosActivos {
  barrio: string | null;
  cercaDeMi: boolean;
  edadRecomendada: EdadRecomendada | null;
  sombra: boolean;
  vallado: boolean;
  bancos: boolean;
  fuenteAgua: boolean;
  banos: boolean;
  accesibleCarrito: boolean;
  juegosBebes: boolean;
  juegosMayores: boolean;
  buenEstado: boolean;
  tranquilo: boolean;
  cafeteriaCercana: boolean;
  soloFavoritos: boolean;
}

export const FILTROS_INICIALES: FiltrosActivos = {
  barrio: null,
  cercaDeMi: false,
  edadRecomendada: null,
  sombra: false,
  vallado: false,
  bancos: false,
  fuenteAgua: false,
  banos: false,
  accesibleCarrito: false,
  juegosBebes: false,
  juegosMayores: false,
  buenEstado: false,
  tranquilo: false,
  cafeteriaCercana: false,
  soloFavoritos: false,
};

// ─────────────────────────────────────────────
// Etiquetas legibles en español
// ─────────────────────────────────────────────

export const ETIQUETAS_TIPO: Record<TipoParque, string> = {
  parque: 'Parque',
  zona_infantil: 'Zona Infantil',
  parque_grande: 'Parque Grande',
  plaza_con_juegos: 'Plaza con Juegos',
  zona_verde: 'Zona Verde',
  zona_infantil_playa: 'Zona Infantil Playa',
  parque_biosaludable: 'Parque Biosaludable',
};

export const ETIQUETAS_VERIFICACION: Record<EstadoVerificacion, string> = {
  demo: '🧪 Demo',
  importado: '📥 Importado',
  verificado_parcial: '🔍 Verificado parcialmente',
  verificado_in_situ: '✅ Verificado in situ',
};

export const ETIQUETAS_EDAD: Record<EdadRecomendada, string> = {
  bebes: 'Bebés (0–2)',
  pequenos: 'Pequeños (2–6)',
  mayores: 'Mayores (6+)',
  todas: 'Todas las edades',
};

export const ETIQUETAS_ESTADO: Record<EstadoGeneral, string> = {
  bueno: '✅ Buen estado',
  regular: '⚠️ Estado regular',
  malo: '❌ Mal estado',
};

export const ETIQUETAS_TRANQUILIDAD: Record<NivelTranquilidad, string> = {
  tranquilo: '🤫 Tranquilo',
  moderado: '🔉 Moderado',
  ruidoso: '🔊 Ruidoso',
};
