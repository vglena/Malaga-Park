import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  SafeAreaView,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { COLORS } from '../constants/colors';
import {
  FiltrosActivos,
  FILTROS_INICIALES,
  EdadRecomendada,
  ETIQUETAS_EDAD,
} from '../database/types';
import { obtenerBarrios } from '../services/parkService';

export default function FiltrosScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const [filtros, setFiltros] = useState<FiltrosActivos>(
    route.params?.filtrosActuales ?? FILTROS_INICIALES
  );

  const barrios = obtenerBarrios();

  const toggle = (key: keyof FiltrosActivos) =>
    setFiltros((prev) => ({ ...prev, [key]: !prev[key] }));

  const setBarrio = (b: string) =>
    setFiltros((prev) => ({ ...prev, barrio: prev.barrio === b ? null : b }));

  const setEdad = (edad: EdadRecomendada) =>
    setFiltros((prev) => ({
      ...prev,
      edadRecomendada: prev.edadRecomendada === edad ? null : edad,
    }));

  const aplicar = () => {
    navigation.navigate('MainTabs', {
      screen: 'Lista',
      params: { filtrosActualizados: filtros },
    });
  };

  const limpiar = () => setFiltros(FILTROS_INICIALES);

  const FiltroFila = ({
    label,
    campo,
  }: {
    label: string;
    campo: keyof FiltrosActivos;
  }) => (
    <View style={styles.fila}>
      <Text style={styles.filaLabel}>{label}</Text>
      <Switch
        value={!!filtros[campo]}
        onValueChange={() => toggle(campo)}
        trackColor={{ false: COLORS.border, true: COLORS.primary }}
        thumbColor="#fff"
      />
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        {/* Barrio */}
        <Text style={styles.seccion}>Zona o barrio</Text>
        <View style={styles.chips}>
          {barrios.map((b) => (
            <TouchableOpacity
              key={b}
              style={[styles.chip, filtros.barrio === b && styles.chipActivo]}
              onPress={() => setBarrio(b)}
            >
              <Text
                style={[
                  styles.chipText,
                  filtros.barrio === b && styles.chipTextActivo,
                ]}
              >
                {b}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Edad */}
        <Text style={styles.seccion}>Edad recomendada</Text>
        <View style={styles.chips}>
          {(['bebes', 'pequenos', 'mayores', 'todas'] as EdadRecomendada[]).map(
            (edad) => (
              <TouchableOpacity
                key={edad}
                style={[
                  styles.chip,
                  filtros.edadRecomendada === edad && styles.chipActivo,
                ]}
                onPress={() => setEdad(edad)}
              >
                <Text
                  style={[
                    styles.chipText,
                    filtros.edadRecomendada === edad && styles.chipTextActivo,
                  ]}
                >
                  {ETIQUETAS_EDAD[edad]}
                </Text>
              </TouchableOpacity>
            )
          )}
        </View>

        {/* Infraestructura */}
        <Text style={styles.seccion}>Infraestructura</Text>
        <FiltroFila label="🌳 Con sombra" campo="sombra" />
        <FiltroFila label="🚧 Vallado" campo="vallado" />
        <FiltroFila label="🪑 Con bancos" campo="bancos" />
        <FiltroFila label="💧 Fuente de agua" campo="fuenteAgua" />
        <FiltroFila label="🚻 Baños" campo="banos" />
        <FiltroFila label="☕ Cafetería cercana" campo="cafeteriaCercana" />
        <FiltroFila label="🛒 Accesible con carrito" campo="accesibleCarrito" />

        {/* Juegos */}
        <Text style={styles.seccion}>Juegos</Text>
        <FiltroFila label="🍼 Juegos para bebés" campo="juegosBebes" />
        <FiltroFila label="🧒 Juegos para niños mayores" campo="juegosMayores" />

        {/* Estado */}
        <Text style={styles.seccion}>Estado y ambiente</Text>
        <FiltroFila label="✅ Buen estado" campo="buenEstado" />
        <FiltroFila label="🤫 Tranquilo" campo="tranquilo" />

        {/* Favoritos */}
        <Text style={styles.seccion}>Mis parques</Text>
        <FiltroFila label="❤️ Solo favoritos" campo="soloFavoritos" />
      </ScrollView>

      <View style={styles.footer}>
        <TouchableOpacity style={styles.btnLimpiar} onPress={limpiar}>
          <Text style={styles.btnLimpiarText}>Limpiar</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.btnAplicar} onPress={aplicar}>
          <Text style={styles.btnAplicarText}>Aplicar filtros</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { paddingBottom: 100 },
  seccion: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginHorizontal: 16,
    marginTop: 20,
    marginBottom: 10,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 16,
    gap: 8,
    marginBottom: 4,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    backgroundColor: COLORS.card,
  },
  chipActivo: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chipText: { fontSize: 13, color: COLORS.textSecondary, fontWeight: '600' },
  chipTextActivo: { color: '#fff' },
  fila: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 13,
    backgroundColor: COLORS.card,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.border,
  },
  filaLabel: { fontSize: 15, color: COLORS.text },
  footer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    padding: 16,
    paddingBottom: 24,
    backgroundColor: COLORS.card,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.border,
    gap: 12,
  },
  btnLimpiar: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  btnLimpiarText: { fontSize: 15, fontWeight: '600', color: COLORS.textSecondary },
  btnAplicar: {
    flex: 2,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
  },
  btnAplicarText: { fontSize: 15, fontWeight: '700', color: '#fff' },
});
