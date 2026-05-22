import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { COLORS } from '../constants/colors';
import { obtenerTodosLosParques } from '../services/parkService';
import { obtenerFavoritos, toggleFavorito } from '../services/favoritosService';
import { Parque } from '../database/types';
import TarjetaParque from '../components/TarjetaParque';
import BuscadorParques from '../components/BuscadorParques';

export default function InicioScreen() {
  const navigation = useNavigation<any>();
  const [busqueda, setBusqueda] = useState('');
  const [destacados, setDestacados] = useState<Parque[]>([]);
  const [favoritos, setFavoritos] = useState<string[]>([]);

  useFocusEffect(
    useCallback(() => {
      const parques = obtenerTodosLosParques();
      const mejores = [...parques]
        .sort((a, b) => b.puntuacionFamiliar - a.puntuacionFamiliar)
        .slice(0, 3);
      setDestacados(mejores);
      obtenerFavoritos().then(setFavoritos);
    }, [])
  );

  const handleBuscar = () => {
    if (busqueda.trim()) {
      navigation.navigate('Lista', { busquedaInicial: busqueda });
      setBusqueda('');
    }
  };

  const handleToggleFav = async (id: string) => {
    const nuevos = await toggleFavorito(id);
    setFavoritos(nuevos);
  };

  const ACCESOS_RAPIDOS = [
    { label: '🍼 Para bebés', key: 'juegosBebes' },
    { label: '🌳 Con sombra', key: 'sombra' },
    { label: '🚧 Vallados', key: 'vallado' },
    { label: '🚻 Con baños', key: 'banos' },
  ];

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Hero */}
      <View style={styles.hero}>
        <Text style={styles.heroTitle}>Parques Málaga 🌳</Text>
        <Text style={styles.heroSubtitle}>
          Encuentra el parque perfecto para tu familia
        </Text>
      </View>

      {/* Buscador */}
      <BuscadorParques
        valor={busqueda}
        onCambio={setBusqueda}
        placeholder="Buscar parque o barrio..."
      />
      {busqueda.length > 0 && (
        <TouchableOpacity style={styles.botonBuscar} onPress={handleBuscar}>
          <Text style={styles.botonBuscarText}>Buscar "{busqueda}"</Text>
        </TouchableOpacity>
      )}

      {/* Accesos rápidos */}
      <Text style={styles.sectionTitle}>Filtros rápidos</Text>
      <View style={styles.chips}>
        {ACCESOS_RAPIDOS.map((item) => (
          <TouchableOpacity
            key={item.key}
            style={styles.chip}
            onPress={() =>
              navigation.navigate('Lista', { filtroRapido: item.key })
            }
          >
            <Text style={styles.chipText}>{item.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Mejor valorados */}
      <Text style={styles.sectionTitle}>Mejor valorados</Text>
      {destacados.map((parque) => (
        <TarjetaParque
          key={parque.id}
          parque={parque}
          esFavorito={favoritos.includes(parque.id)}
          onPress={() =>
            navigation.navigate('DetalleParque', { parqueId: parque.id })
          }
          onToggleFavorito={() => handleToggleFav(parque.id)}
        />
      ))}

      {/* Acceso a Acerca de */}
      <TouchableOpacity
        style={styles.linkAcercaDe}
        onPress={() => navigation.navigate('AcercaDe')}
      >
        <Text style={styles.linkAcercaDeText}>ℹ️ Acerca de Parques Málaga</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { paddingBottom: 30 },
  hero: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 24,
  },
  heroTitle: { fontSize: 24, fontWeight: '800', color: '#fff' },
  heroSubtitle: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.85)',
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.text,
    marginHorizontal: 16,
    marginTop: 16,
    marginBottom: 8,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 16,
    gap: 8,
  },
  chip: {
    backgroundColor: COLORS.primaryLight,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  chipText: { fontSize: 13, color: COLORS.primary, fontWeight: '600' },
  botonBuscar: {
    backgroundColor: COLORS.primary,
    marginHorizontal: 16,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  botonBuscarText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  linkAcercaDe: {
    alignItems: 'center',
    marginTop: 24,
    paddingVertical: 8,
  },
  linkAcercaDeText: { fontSize: 14, color: COLORS.textSecondary },
});
