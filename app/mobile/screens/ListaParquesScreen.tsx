import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  SafeAreaView,
} from 'react-native';
import { useNavigation, useFocusEffect, useRoute } from '@react-navigation/native';
import { COLORS } from '../constants/colors';
import {
  obtenerTodosLosParques,
  buscarParques,
  filtrarParques,
  contarFiltrosActivos,
} from '../services/parkService';
import { obtenerFavoritos, toggleFavorito } from '../services/favoritosService';
import { Parque, FiltrosActivos, FILTROS_INICIALES } from '../database/types';
import TarjetaParque from '../components/TarjetaParque';
import BuscadorParques from '../components/BuscadorParques';

export default function ListaParquesScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();

  const [busqueda, setBusqueda] = useState('');
  const [parques, setParques] = useState<Parque[]>([]);
  const [favoritos, setFavoritos] = useState<string[]>([]);
  const [filtros, setFiltros] = useState<FiltrosActivos>(FILTROS_INICIALES);

  useFocusEffect(
    useCallback(() => {
      obtenerFavoritos().then(setFavoritos);

      const params = route.params as any;
      if (!params) return;

      if (params.filtrosActualizados) {
        setFiltros(params.filtrosActualizados);
        navigation.setParams({ filtrosActualizados: undefined });
      }

      if (params.filtroRapido) {
        setFiltros({ ...FILTROS_INICIALES, [params.filtroRapido]: true });
        navigation.setParams({ filtroRapido: undefined });
      }

      if (params.busquedaInicial) {
        setBusqueda(params.busquedaInicial);
        navigation.setParams({ busquedaInicial: undefined });
      }
    }, [route.params])
  );

  useEffect(() => {
    const base = busqueda.trim()
      ? buscarParques(busqueda)
      : obtenerTodosLosParques();
    setParques(filtrarParques(base, filtros, favoritos));
  }, [busqueda, filtros, favoritos]);

  const handleToggleFav = async (id: string) => {
    const nuevos = await toggleFavorito(id);
    setFavoritos(nuevos);
  };

  const nFiltros = contarFiltrosActivos(filtros);

  return (
    <SafeAreaView style={styles.container}>
      <BuscadorParques valor={busqueda} onCambio={setBusqueda} />

      <View style={styles.barraFiltros}>
        <Text style={styles.resultado}>
          {parques.length} parque{parques.length !== 1 ? 's' : ''}
        </Text>
        <TouchableOpacity
          style={[styles.btnFiltros, nFiltros > 0 && styles.btnFiltrosActivo]}
          onPress={() => navigation.navigate('Filtros', { filtrosActuales: filtros })}
        >
          <Text
            style={[
              styles.btnFiltrosText,
              nFiltros > 0 && styles.btnFiltrosTextActivo,
            ]}
          >
            🎚️ Filtros{nFiltros > 0 ? ` (${nFiltros})` : ''}
          </Text>
        </TouchableOpacity>
      </View>

      {parques.length === 0 ? (
        <View style={styles.vacio}>
          <Text style={styles.vacioIcon}>🔍</Text>
          <Text style={styles.vacioTitulo}>Sin resultados</Text>
          <Text style={styles.vacioTexto}>
            Prueba a cambiar los filtros o la búsqueda.
          </Text>
          {nFiltros > 0 && (
            <TouchableOpacity
              style={styles.btnLimpiarFiltros}
              onPress={() => setFiltros(FILTROS_INICIALES)}
            >
              <Text style={styles.btnLimpiarFiltrosText}>Limpiar filtros</Text>
            </TouchableOpacity>
          )}
        </View>
      ) : (
        <FlatList
          data={parques}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <TarjetaParque
              parque={item}
              esFavorito={favoritos.includes(item.id)}
              onPress={() =>
                navigation.navigate('DetalleParque', { parqueId: item.id })
              }
              onToggleFavorito={() => handleToggleFav(item.id)}
            />
          )}
          contentContainerStyle={{ paddingVertical: 8, paddingBottom: 24 }}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  barraFiltros: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  resultado: { fontSize: 13, color: COLORS.textSecondary },
  btnFiltros: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.card,
  },
  btnFiltrosActivo: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  btnFiltrosText: { fontSize: 13, color: COLORS.textSecondary, fontWeight: '600' },
  btnFiltrosTextActivo: { color: '#fff' },
  vacio: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  vacioIcon: { fontSize: 48, marginBottom: 12 },
  vacioTitulo: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 8,
  },
  vacioTexto: {
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  btnLimpiarFiltros: {
    marginTop: 16,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: COLORS.primary,
  },
  btnLimpiarFiltrosText: { color: '#fff', fontWeight: '600', fontSize: 14 },
});
