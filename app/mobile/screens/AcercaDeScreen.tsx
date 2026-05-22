import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  SafeAreaView,
} from 'react-native';
import { COLORS } from '../constants/colors';
import { obtenerParquesLista, obtenerParquesImportadosPendientes } from '../services/parkService';

export default function AcercaDeScreen() {
  const parquesEnLista = obtenerParquesLista().length;
  const totalImportadosPendientes = obtenerParquesImportadosPendientes().length;

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        {/* Logo */}
        <View style={styles.logoBlock}>
          <Text style={styles.logoEmoji}>🌳</Text>
          <Text style={styles.titulo}>Parques Málaga</Text>
          <Text style={styles.version}>Versión 1.0.0 — MVP</Text>
        </View>

        {/* Qué es */}
        <View style={styles.seccion}>
          <Text style={styles.seccionTitulo}>¿Qué es esta app?</Text>
          <Text style={styles.texto}>
            Parques Málaga ayuda a madres, padres y cuidadores a encontrar parques
            y zonas infantiles en Málaga. Toda la información se muestra dentro de
            la app: no necesitas abrir otras páginas para decidir si un parque
            merece la pena visitar.
          </Text>
        </View>

        {/* Estado de los datos */}
        <View style={styles.seccion}>
          <Text style={styles.seccionTitulo}>Estado de los datos</Text>

          {/* Datos verificados parcialmente */}
          <View style={[styles.alertaBanner, styles.alertaBannerVerificado]}>
            <Text style={styles.alertaIcono}>✅</Text>
            <View style={styles.alertaTextoBlock}>
              <Text style={[styles.alertaTitulo, styles.alertaTituloVerificado]}>
                {parquesEnLista} parques en la lista principal
              </Text>
              <Text style={[styles.alertaTexto, styles.alertaTextoVerificado]}>
                Información revisada parcialmente a partir de fuentes públicas.
                Los datos pueden variar; recomendamos comprobarlos antes de visitar.
              </Text>
            </View>
          </View>

          {/* Datos importados OSM pendientes */}
          {totalImportadosPendientes > 0 && (
            <View style={[styles.alertaBanner, styles.alertaBannerImportado]}>
              <Text style={styles.alertaIcono}>📍</Text>
              <View style={styles.alertaTextoBlock}>
                <Text style={[styles.alertaTitulo, styles.alertaTituloImportado]}>
                  {totalImportadosPendientes} ubicaciones pendientes de revisión
                </Text>
                <Text style={[styles.alertaTexto, styles.alertaTextoImportado]}>
                  Importadas desde OpenStreetMap. Son visibles solo en el mapa
                  (pines grises) y no tienen ficha completa hasta que sean
                  verificadas manualmente.
                </Text>
              </View>
            </View>
          )}

          {/* Atribución OpenStreetMap */}
          <View style={styles.atribucionBlock}>
            <Text style={styles.atribucionTexto}>
              🗺️ Datos geoespaciales © OpenStreetMap contributors, disponibles
              bajo licencia ODbL (openstreetmap.org/copyright).
            </Text>
          </View>
        </View>

        {/* Próximas mejoras */}
        <View style={styles.seccion}>
          <Text style={styles.seccionTitulo}>Próximas mejoras</Text>
          {[
            'Datos reales de parques en Málaga',
            'Fotos de los parques',
            'Valoraciones de familias',
            'Reportar incidencias',
            'Planificador de rutas familiares',
            'Eventos infantiles cercanos',
          ].map((item, idx) => (
            <Text key={idx} style={styles.listaItem}>
              • {item}
            </Text>
          ))}
        </View>

        {/* No implementado */}
        <View style={styles.seccion}>
          <Text style={styles.seccionTitulo}>No incluido en el MVP</Text>
          <Text style={styles.textoSecundario}>
            Login, reseñas públicas, comunidad, notificaciones, rutas avanzadas
            y chat IA no están disponibles en esta versión.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { paddingBottom: 40 },
  logoBlock: {
    alignItems: 'center',
    backgroundColor: COLORS.primary,
    paddingVertical: 32,
  },
  logoEmoji: { fontSize: 56, marginBottom: 8 },
  titulo: { fontSize: 24, fontWeight: '800', color: '#fff' },
  version: { fontSize: 13, color: 'rgba(255,255,255,0.75)', marginTop: 4 },
  seccion: {
    backgroundColor: COLORS.card,
    marginTop: 12,
    padding: 16,
  },
  seccionTitulo: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 10,
  },
  texto: { fontSize: 15, color: COLORS.text, lineHeight: 22 },
  textoSecundario: { fontSize: 14, color: COLORS.textSecondary, lineHeight: 20 },
  alertaBanner: {
    flexDirection: 'row',
    backgroundColor: COLORS.secondaryLight,
    borderRadius: 8,
    padding: 12,
    gap: 10,
  },
  alertaIcono: { fontSize: 20 },
  alertaTextoBlock: { flex: 1 },
  alertaTitulo: {
    fontSize: 14,
    fontWeight: '700',
    color: '#92400E',
    marginBottom: 4,
  },
  alertaTexto: { fontSize: 13, color: '#92400E', lineHeight: 18 },
  alertaBannerImportado: { backgroundColor: '#EFF6FF', marginTop: 8 },
  alertaTituloImportado: { color: '#1D4ED8' },
  alertaTextoImportado: { color: '#1E40AF' },
  alertaBannerVerificado: { backgroundColor: '#F0FDF4' },
  alertaTituloVerificado: { color: '#166534' },
  alertaTextoVerificado: { color: '#15803D' },
  atribucionBlock: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.border,
  },
  atribucionTexto: { fontSize: 12, color: COLORS.textSecondary, lineHeight: 18 },
  listaItem: { fontSize: 14, color: COLORS.text, lineHeight: 26 },
});
