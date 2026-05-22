import React from 'react';
import { View, TextInput, StyleSheet, TouchableOpacity, Text } from 'react-native';
import { COLORS } from '../constants/colors';

interface Props {
  valor: string;
  onCambio: (texto: string) => void;
  placeholder?: string;
}

export default function BuscadorParques({
  valor,
  onCambio,
  placeholder = 'Buscar por nombre o barrio...',
}: Props) {
  return (
    <View style={styles.container}>
      <Text style={styles.icono}>🔍</Text>
      <TextInput
        style={styles.input}
        value={valor}
        onChangeText={onCambio}
        placeholder={placeholder}
        placeholderTextColor={COLORS.textSecondary}
        returnKeyType="search"
        clearButtonMode="while-editing"
        autoCapitalize="none"
        autoCorrect={false}
      />
      {valor.length > 0 && (
        <TouchableOpacity
          onPress={() => onCambio('')}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Text style={styles.limpiar}>✕</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.card,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginHorizontal: 16,
    marginVertical: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
    elevation: 1,
  },
  icono: { fontSize: 16, marginRight: 8 },
  input: { flex: 1, fontSize: 15, color: COLORS.text, padding: 0 },
  limpiar: { fontSize: 16, color: COLORS.textSecondary, marginLeft: 8 },
});
