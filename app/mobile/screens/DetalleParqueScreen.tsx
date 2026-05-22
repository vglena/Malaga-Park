import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
} from 'react-native';
import { useRoute, useNavigation, useFocusEffect } from '@react-navigation/native';
import { COLORS } from '../constants/colors';
import { obtenerParquePorId } from '../services/parkService';
import { obtenerFavoritos, toggleFavorito } from '../services/favoritosService';
import {
  Parque,
  ETIQUETAS_TIPO,
  ETIQUETAS_EDAD,
  ETIQUETAS_ESTADO,
  ETIQUETAS_TRANQUILIDAD,
} from '../database/types';

export default function DetalleParqueScreen() {
  const route = useRoute<any>();
  const navigation = useNavigation<any>();
  const [parque, setParque] = useState<Parque | undefined>();
  const [esFav, setEsFav] = useState(false);

  useFocusEffect(
    useCallback(() => {
      const p = obtenerParquePorId(route.params?.parqueId);
      setParque(p);
      obtenerFavoritos().then((favs) =>
        setEsFav(favs.includes(route.params?.parqueId))
      );
    }, [route.params?.parqueId])
  );

  const handleToggleFav = async () => {
    await toggleFavorito(route.params?.parqueId);
    setEsFav((prev) => !prev);
  };

  useEffect(() => {
    if (parque) {
      navigation.setOptions({
        title: parque.nombre,
        headerRight: () => (
          <TouchableOpacity onPress={handleToggleFav} style={{ marginRight: 4 }}>
            <Text style={{ fontSize: 24 }}>{esFav ? '❤️' : '🤍'}</Text>
          </TouchableOpacity>
        ),
      });
    }
  }, [parque, esFav]);

  if (!parque) {
    return (
      <View style={styles.noEncontrado}>
        <Text style={styles.noEncontradoText}>Parque no encontrado</Text>
      </View>
    );
  }

  // ─── Subcomponentes ───────────────────────────────────────────

  const Caracteristica = ({
    emoji,
    label,
    valor,
  }: {
    emoji: string;
    label: string;
    valor: boolean;
  }) => {
    if (!valor) return null;
    return (
      <View style={styles.caracteristica}>
        <Text style={styles.caracteristicaEmoji}>{emoji}</Text>
        <Text style={styles.caracteristicaLabel}>{label}</Text>
      </View>
    );
  };

  const Seccion = ({
    titulo,
    children,
  }: {
    titulo: string;
    children: React.ReactNode;
  }) => (
    <View style={styles.seccion}>
      <Text style={styles.seccionTitulo}>{titulo}</Text>
      {children}
    </View>
  );

  // ─── Render ───────────────────────────────────────────────────

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        {/* Banner demo */}
        {parque.esDemoData && (
          <View style={styles.bannerDemo}>
            <Text style={styles.bannerDemoText}>
              ⚠️ Datos de demostración — puede no ser exacto
            </Text>
          </View>
        )}

        {/* Banner importado */}
        {parque.estadoVerificacion === 'importado' && !parque.esDemoData && (
          <View style={styles.bannerImportado}>
            <Text style={styles.bannerImportadoText}>
              📍 Datos importados pendientes de verificación — la información puede ser incompleta o imprecisa
            </Text>
          </View>
        )}

        {/* Cabecera */}
        <View style={styles.header}>
          <View style={styles.tipoBadge}>
            <Text style={styles.tipoBadgeText}>
              {ETIQUETAS_TIPO[parque.tipo]}
            </Text>
          </View>
          <Text style={styles.nombre}>{parque.nombre}</Text>
          <Text style={styles.direccion}>📍 {parque.direccion}</Text>
          <View style={styles.metaRow}>
            {parque.puntuacionFamiliar > 0 ? (
              <Text style={styles.puntuacion}>
                ⭐ {parque.puntuacionFamiliar.toFixed(1)}/5
              </Text>
            ) : (
              <Text style={styles.sinValorar}>Sin valorar</Text>
            )}
            {parque.estadoVerificacion !== 'importado' && (
              <>
                <Text style={styles.metaItem}>
                  {ETIQUETAS_ESTADO[parque.estadoGeneral]}
                </Text>
                <Text style={styles.metaItem}>
                  {ETIQUETAS_TRANQUILIDAD[parque.tranquilidad]}
                </Text>
              </>
            )}
          </View>
        </View>

        {/* Descripción */}
        <Seccion titulo="Descripción">
          <Text style={styles.descripcion}>{parque.descripcion}</Text>
        </Seccion>

        {/* Edad recomendada */}
        {parque.edadRecomendada.length > 0 && (
          <Seccion titulo="Edad recomendada">
            <View style={styles.chips}>
              {parque.edadRecomendada.map((edad) => (
                <View key={edad} style={styles.chip}>
                  <Text style={styles.chipText}>{ETIQUETAS_EDAD[edad]}</Text>
                </View>
              ))}
            </View>
          </Seccion>
        )}

        {/* Equipamiento infantil */}
        {(() => {
          const tieneEquipamiento =
            parque.columpios || parque.toboganes || parque.juegosBebes ||
            parque.juegosMayores || parque.zonaDeportiva ||
            parque.equipamientoInfantil.length > 0;
          return (
            <Seccion titulo="Equipamiento infantil">
              {tieneEquipamiento ? (
                <>
                  <View style={styles.grid}>
                    <Caracteristica emoji="🛝" label="Columpios" valor={parque.columpios} />
                    <Caracteristica emoji="⛷️" label="Toboganes" valor={parque.toboganes} />
                    <Caracteristica emoji="🍼" label="Juegos bebés" valor={parque.juegosBebes} />
                    <Caracteristica emoji="🧒" label="Juegos niños mayores" valor={parque.juegosMayores} />
                    <Caracteristica emoji="⚽" label="Zona deportiva" valor={parque.zonaDeportiva} />
                  </View>
                  {parque.equipamientoInfantil.length > 0 && (
                    <View style={styles.listaEquipamiento}>
                      {parque.equipamientoInfantil.map((item, idx) => (
                        <Text key={idx} style={styles.equipamientoItem}>
                          • {item}
                        </Text>
                      ))}
                    </View>
                  )}
                </>
              ) : (
                <Text style={styles.pendienteTexto}>
                  Información pendiente de verificación
                </Text>
              )}
            </Seccion>
          );
        })()}

        {/* Instalaciones */}
        {(() => {
          const tieneInstalaciones =
            parque.sombra || parque.vallado || parque.bancos ||
            parque.fuenteAgua || parque.banos || parque.cafeteriaCercana ||
            parque.accesibleCarrito || parque.accesibleSillaRuedas;
          return (
            <Seccion titulo="Instalaciones">
              {tieneInstalaciones ? (
                <View style={styles.grid}>
                  <Caracteristica emoji="🌳" label="Con sombra" valor={parque.sombra} />
                  <Caracteristica emoji="🚧" label="Vallado" valor={parque.vallado} />
                  <Caracteristica emoji="🪑" label="Bancos" valor={parque.bancos} />
                  <Caracteristica emoji="💧" label="Fuente de agua" valor={parque.fuenteAgua} />
                  <Caracteristica emoji="🚻" label="Baños" valor={parque.banos} />
                  <Caracteristica emoji="☕" label="Cafetería cercana" valor={parque.cafeteriaCercana} />
                  <Caracteristica emoji="🛒" label="Accesible con carrito" valor={parque.accesibleCarrito} />
                  <Caracteristica emoji="♿" label="Acc. silla de ruedas" valor={parque.accesibleSillaRuedas} />
                </View>
              ) : (
                <Text style={styles.pendienteTexto}>
                  Información pendiente de verificación
                </Text>
              )}
            </Seccion>
          );
        })()}

        {/* Consejos */}
        {!!parque.consejosFamilias && (
          <Seccion titulo="Consejos para familias">
            <View style={styles.consejosBox}>
              <Text style={styles.consejosText}>
                💡 {parque.consejosFamilias}
              </Text>
            </View>
          </Seccion>
        )}

        {/* Footer */}
        <View style={styles.footerInfo}>
          <Text style={styles.footerInfoText}>
            Última revisión: {parque.fechaUltimaRevision}
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { paddingBottom: 40 },
  noEncontrado: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  noEncontradoText: { fontSize: 16, color: COLORS.textSecondary },
  bannerDemo: {
    backgroundColor: COLORS.secondaryLight,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  bannerDemoText: { fontSize: 13, color: '#92400E', fontWeight: '600' },
  header: {
    backgroundColor: COLORS.card,
    padding: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.border,
  },
  tipoBadge: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.primaryLight,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 4,
    marginBottom: 8,
  },
  tipoBadgeText: { fontSize: 12, color: COLORS.primary, fontWeight: '700' },
  nombre: {
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.text,
    marginBottom: 4,
  },
  direccion: { fontSize: 14, color: COLORS.textSecondary, marginBottom: 10 },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexWrap: 'wrap',
  },
  puntuacion: { fontSize: 16, fontWeight: '700', color: COLORS.text },
  metaItem: { fontSize: 13, color: COLORS.textSecondary },
  seccion: {
    backgroundColor: COLORS.card,
    marginTop: 8,
    padding: 16,
  },
  seccionTitulo: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 12,
  },
  descripcion: { fontSize: 15, color: COLORS.text, lineHeight: 22 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    backgroundColor: COLORS.primaryLight,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  chipText: { fontSize: 13, color: COLORS.primary, fontWeight: '600' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  caracteristica: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primaryLight,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    gap: 6,
  },
  caracteristicaEmoji: { fontSize: 15 },
  caracteristicaLabel: { fontSize: 13, color: COLORS.primary, fontWeight: '600' },
  listaEquipamiento: { marginTop: 10 },
  equipamientoItem: { fontSize: 14, color: COLORS.text, lineHeight: 22 },
  consejosBox: {
    backgroundColor: '#FFFBEB',
    borderRadius: 8,
    borderLeftWidth: 3,
    borderLeftColor: COLORS.secondary,
    padding: 12,
  },
  consejosText: { fontSize: 14, color: COLORS.text, lineHeight: 20 },
  footerInfo: { paddingHorizontal: 16, paddingTop: 16 },
  footerInfoText: { fontSize: 12, color: COLORS.textSecondary },
  bannerImportado: {
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderLeftWidth: 3,
    borderLeftColor: '#3B82F6',
  },
  bannerImportadoText: { fontSize: 13, color: '#1D4ED8', fontWeight: '600' },
  sinValorar: { fontSize: 13, color: COLORS.textSecondary, fontStyle: 'italic' },
  pendienteTexto: { fontSize: 13, color: COLORS.textSecondary, fontStyle: 'italic' },
});
