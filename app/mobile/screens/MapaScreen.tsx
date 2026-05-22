import React, { useState, useCallback } from 'react';
import { View, StyleSheet, Text } from 'react-native';
import MapView, { Marker, Callout } from 'react-native-maps';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { COLORS } from '../constants/colors';
import { obtenerPuntosMapa } from '../services/parkService';
import { Parque } from '../database/types';

const MALAGA_REGION = {
  latitude: 36.7155,
  longitude: -4.4380,
  latitudeDelta: 0.09,
  longitudeDelta: 0.09,
};

/** Un punto es "pendiente" si tiene nombre generado automáticamente o si su
 *  verificación está en estado importado SIN nombre real. */
function esPendienteVerificacion(p: Parque): boolean {
  return p.nombreEsGenerado === true;
}

export default function MapaScreen() {
  const navigation = useNavigation<any>();
  const [parques, setParques] = useState<Parque[]>([]);

  useFocusEffect(
    useCallback(() => {
      setParques(obtenerPuntosMapa());
    }, [])
  );

  return (
    <View style={styles.container}>
      <MapView
        style={styles.mapa}
        initialRegion={MALAGA_REGION}
        showsUserLocation
        showsMyLocationButton
      >
        {parques.map((p) => {
          const pendiente = esPendienteVerificacion(p);
          return (
            <Marker
              key={p.id}
              coordinate={{ latitude: p.latitud, longitude: p.longitud }}
              pinColor={
                pendiente
                  ? '#AAAAAA'
                  : p.puntuacionFamiliar >= 4
                  ? COLORS.primary
                  : COLORS.secondary
              }
              onCalloutPress={() => {
                if (!pendiente) {
                  navigation.navigate('DetalleParque', { parqueId: p.id });
                }
              }}
            >
              <Callout>
                {pendiente ? (
                  <View style={styles.callout}>
                    <Text style={styles.calloutPendienteTag}>
                      📍 Pendiente de verificación
                    </Text>
                    <Text style={styles.calloutNombre}>
                      {p.nombreGenerado ?? p.nombre}
                    </Text>
                    <Text style={styles.calloutDescPendiente}>
                      Ubicación importada desde OpenStreetMap.{'\n'}
                      Información pendiente de revisión.
                    </Text>
                  </View>
                ) : (
                  <View style={styles.callout}>
                    <Text style={styles.calloutNombre}>{p.nombre}</Text>
                    <Text style={styles.calloutBarrio}>{p.barrio}</Text>
                    {p.puntuacionFamiliar > 0 && (
                      <Text style={styles.calloutPuntuacion}>
                        ⭐ {p.puntuacionFamiliar.toFixed(1)}
                      </Text>
                    )}
                    <Text style={styles.calloutLink}>Ver detalles →</Text>
                  </View>
                )}
              </Callout>
            </Marker>
          );
        })}
      </MapView>
      <View style={styles.atribucion} pointerEvents="none">
        <Text style={styles.atribucionTexto}>© OpenStreetMap contributors</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  mapa: { flex: 1 },
  atribucion: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    backgroundColor: 'rgba(255,255,255,0.75)',
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 3,
  },
  atribucionTexto: { fontSize: 10, color: '#333333' },
  callout: {
    padding: 8,
    minWidth: 160,
    maxWidth: 240,
  },
  calloutNombre: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.text,
  },
  calloutBarrio: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  calloutPuntuacion: { fontSize: 13, marginTop: 4 },
  calloutLink: {
    fontSize: 12,
    color: COLORS.primary,
    fontWeight: '600',
    marginTop: 6,
  },
  calloutPendienteTag: {
    fontSize: 11,
    color: '#888888',
    fontWeight: '600',
    marginBottom: 4,
  },
  calloutDescPendiente: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 4,
    lineHeight: 16,
  },
});
