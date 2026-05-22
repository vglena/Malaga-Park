import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  SafeAreaView,
} from 'react-native';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { COLORS } from '../constants/colors';
import { obtenerTodosLosParques } from '../services/parkService';
import { obtenerFavoritos, toggleFavorito } from '../services/favoritosService';
import { Parque } from '../database/types';
import TarjetaParque from '../components/TarjetaParque';

export default function FavoritosScreen() {
  const navigation = useNavigation<any>();
  const [parquesFavoritos, setParquesFavoritos] = useState<Parque[]>([]);
  const [favoritos, setFavoritos] = useState<string[]>([]);

  useFocusEffect(
    useCallback(() => {
      const cargar = async () => {
        const favs = await obtenerFavoritos();
        setFavoritos(favs);
        const todos = obtenerTodosLosParques();
        setParquesFavoritos(todos.filter((p) => favs.includes(p.id)));
      };
      cargar();
    }, [])
  );

  const handleToggleFav = async (id: string) => {
    const nuevos = await toggleFavorito(id);
    setFavoritos(nuevos);
    const todos = obtenerTodosLosParques();
    setParquesFavoritos(todos.filter((p) => nuevos.includes(p.id)));
  };

  if (parquesFavoritos.length === 0) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.vacio}>
          <Text style={styles.vacioIcon}>🤍</Text>
          <Text style={styles.vacioTitulo}>Sin favoritos todavía</Text>
          <Text style={styles.vacioTexto}>
            Pulsa el corazón en cualquier parque para guardarlo aquí.
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <FlatList
        data={parquesFavoritos}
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
        ListHeaderComponent={
          <Text style={styles.contador}>
            {parquesFavoritos.length} parque
            {parquesFavoritos.length !== 1 ? 's' : ''} guardado
            {parquesFavoritos.length !== 1 ? 's' : ''}
          </Text>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  vacio: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  vacioIcon: { fontSize: 56, marginBottom: 16 },
  vacioTitulo: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 8,
  },
  vacioTexto: {
    fontSize: 15,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
  },
  contador: {
    fontSize: 13,
    color: COLORS.textSecondary,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
});
