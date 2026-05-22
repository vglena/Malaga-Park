// Shim de react-native-maps para web.
// react-native-maps usa APIs nativas que no existen en el navegador.
// Este shim exporta la misma interfaz pero renderiza un placeholder.
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

const MapView = ({ style, children, ...rest }) => (
  <View style={[styles.container, style]}>
    <Text style={styles.emoji}>🗺️</Text>
    <Text style={styles.titulo}>Mapa no disponible en web</Text>
    <Text style={styles.subtitulo}>Abre la app en móvil para ver el mapa</Text>
  </View>
);

export const Marker = () => null;
export const Callout = ({ children }) => <>{children}</>;
export const Polyline = () => null;
export const Polygon = () => null;
export const Circle = () => null;
export const Overlay = () => null;

export default MapView;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E8F5EE',
    borderRadius: 8,
  },
  emoji: { fontSize: 48, marginBottom: 12 },
  titulo: { fontSize: 16, fontWeight: '700', color: '#1A1A1A', marginBottom: 4 },
  subtitulo: { fontSize: 13, color: '#6B7280', textAlign: 'center' },
});
