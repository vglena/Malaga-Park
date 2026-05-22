import React from 'react';
import { Text } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import InicioScreen from '../screens/InicioScreen';
import ListaParquesScreen from '../screens/ListaParquesScreen';
import MapaScreen from '../screens/MapaScreen';
import FavoritosScreen from '../screens/FavoritosScreen';
import DetalleParqueScreen from '../screens/DetalleParqueScreen';
import FiltrosScreen from '../screens/FiltrosScreen';
import AcercaDeScreen from '../screens/AcercaDeScreen';
import { COLORS } from '../constants/colors';
import { FiltrosActivos } from '../database/types';

// ─────────────────────────────────────────────
// Tipos de navegación
// ─────────────────────────────────────────────

export type RootStackParamList = {
  MainTabs: { screen?: string; params?: Record<string, unknown> } | undefined;
  DetalleParque: { parqueId: string };
  Filtros: { filtrosActuales: FiltrosActivos };
  AcercaDe: undefined;
};

export type MainTabParamList = {
  Inicio: undefined;
  Lista: {
    busquedaInicial?: string;
    filtroRapido?: string;
    filtrosActualizados?: FiltrosActivos;
  } | undefined;
  Mapa: undefined;
  Favoritos: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<MainTabParamList>();

// ─────────────────────────────────────────────
// Pestañas principales
// ─────────────────────────────────────────────

function MainTabs() {
  return (
    <Tab.Navigator
      screenOptions={{
        tabBarActiveTintColor: COLORS.primary,
        tabBarInactiveTintColor: COLORS.textSecondary,
        tabBarStyle: { paddingBottom: 4, height: 60 },
        headerStyle: { backgroundColor: COLORS.primary },
        headerTintColor: '#fff',
        headerTitleStyle: { fontWeight: 'bold' },
      }}
    >
      <Tab.Screen
        name="Inicio"
        component={InicioScreen}
        options={{
          title: 'Inicio',
          tabBarIcon: ({ color }) => (
            <Text style={{ fontSize: 20, color }}>🏠</Text>
          ),
        }}
      />
      <Tab.Screen
        name="Lista"
        component={ListaParquesScreen}
        options={{
          title: 'Parques',
          tabBarIcon: ({ color }) => (
            <Text style={{ fontSize: 20, color }}>📋</Text>
          ),
        }}
      />
      <Tab.Screen
        name="Mapa"
        component={MapaScreen}
        options={{
          title: 'Mapa',
          tabBarIcon: ({ color }) => (
            <Text style={{ fontSize: 20, color }}>🗺️</Text>
          ),
        }}
      />
      <Tab.Screen
        name="Favoritos"
        component={FavoritosScreen}
        options={{
          title: 'Favoritos',
          tabBarIcon: ({ color }) => (
            <Text style={{ fontSize: 20, color }}>❤️</Text>
          ),
        }}
      />
    </Tab.Navigator>
  );
}

// ─────────────────────────────────────────────
// Navegador raíz
// ─────────────────────────────────────────────

export default function AppNavigator() {
  return (
    <NavigationContainer>
      <Stack.Navigator>
        <Stack.Screen
          name="MainTabs"
          component={MainTabs}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="DetalleParque"
          component={DetalleParqueScreen}
          options={{
            title: 'Detalle del parque',
            headerBackTitle: 'Volver',
            headerStyle: { backgroundColor: COLORS.primary },
            headerTintColor: '#fff',
            headerTitleStyle: { fontWeight: 'bold' },
          }}
        />
        <Stack.Screen
          name="Filtros"
          component={FiltrosScreen}
          options={{
            title: 'Filtros',
            presentation: 'modal',
            headerStyle: { backgroundColor: COLORS.primary },
            headerTintColor: '#fff',
            headerTitleStyle: { fontWeight: 'bold' },
          }}
        />
        <Stack.Screen
          name="AcercaDe"
          component={AcercaDeScreen}
          options={{
            title: 'Acerca de',
            headerStyle: { backgroundColor: COLORS.primary },
            headerTintColor: '#fff',
            headerTitleStyle: { fontWeight: 'bold' },
          }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
