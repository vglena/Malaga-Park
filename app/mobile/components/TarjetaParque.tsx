import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { Parque, ETIQUETAS_TIPO } from '../database/types';
import { COLORS } from '../constants/colors';

interface Props {
  parque: Parque;
  esFavorito: boolean;
  onPress: () => void;
  onToggleFavorito: () => void;
}

export default function TarjetaParque({
  parque,
  esFavorito,
  onPress,
  onToggleFavorito,
}: Props) {
  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.85}>
      <View style={styles.header}>
        <View style={styles.titleBlock}>
          <Text style={styles.nombre} numberOfLines={1}>
            {parque.nombre}
          </Text>
          <Text style={styles.barrio}>📍 {parque.barrio}</Text>
        </View>
        <TouchableOpacity
          onPress={onToggleFavorito}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Text style={styles.fav}>{esFavorito ? '❤️' : '🤍'}</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.chips}>
        <View style={styles.chip}>
          <Text style={styles.chipText}>{ETIQUETAS_TIPO[parque.tipo]}</Text>
        </View>
        {parque.sombra && (
          <View style={styles.chip}>
            <Text style={styles.chipText}>🌳 Sombra</Text>
          </View>
        )}
        {parque.vallado && (
          <View style={styles.chip}>
            <Text style={styles.chipText}>🚧 Vallado</Text>
          </View>
        )}
        {parque.accesibleCarrito && (
          <View style={styles.chip}>
            <Text style={styles.chipText}>🛒 Carrito</Text>
          </View>
        )}
        {parque.banos && (
          <View style={styles.chip}>
            <Text style={styles.chipText}>🚻 Baños</Text>
          </View>
        )}
      </View>

      <View style={styles.footer}>
        {parque.puntuacionFamiliar > 0 ? (
          <Text style={styles.puntuacion}>⭐ {parque.puntuacionFamiliar.toFixed(1)}</Text>
        ) : (
          <Text style={styles.sinValorar}>Sin valorar</Text>
        )}
        {parque.estadoVerificacion !== 'importado' && (
          <Text style={styles.estado}>
            {parque.estadoGeneral === 'bueno'
              ? '✅ Buen estado'
              : parque.estadoGeneral === 'regular'
              ? '⚠️ Regular'
              : '❌ Mal estado'}
          </Text>
        )}
        {parque.estadoVerificacion === 'importado' && !parque.esDemoData && (
          <View style={styles.importadoBadge}>
            <Text style={styles.importadoText}>Pendiente</Text>
          </View>
        )}
        {parque.esDemoData && (
          <View style={styles.demoBadge}>
            <Text style={styles.demoText}>DEMO</Text>
          </View>
        )}
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 12,
    padding: 14,
    marginHorizontal: 16,
    marginVertical: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  titleBlock: { flex: 1, marginRight: 8 },
  nombre: { fontSize: 16, fontWeight: '700', color: COLORS.text },
  barrio: { fontSize: 13, color: COLORS.textSecondary, marginTop: 2 },
  fav: { fontSize: 22 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 },
  chip: {
    backgroundColor: COLORS.primaryLight,
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  chipText: { fontSize: 12, color: COLORS.primary, fontWeight: '600' },
  footer: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  puntuacion: { fontSize: 14, fontWeight: '700', color: COLORS.text },
  estado: { fontSize: 13, color: COLORS.textSecondary, flex: 1 },
  demoBadge: {
    backgroundColor: COLORS.secondaryLight,
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  demoText: { fontSize: 10, fontWeight: '700', color: COLORS.secondary },
  importadoBadge: {
    backgroundColor: '#EFF6FF',
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  importadoText: { fontSize: 10, fontWeight: '700', color: '#3B82F6' },
  sinValorar: { fontSize: 13, color: COLORS.textSecondary, fontStyle: 'italic' },
});
