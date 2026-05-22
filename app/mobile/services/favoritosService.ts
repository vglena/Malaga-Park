import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY = '@malaga_parques:favoritos';

export async function obtenerFavoritos(): Promise<string[]> {
  try {
    const data = await AsyncStorage.getItem(STORAGE_KEY);
    return data ? (JSON.parse(data) as string[]) : [];
  } catch {
    return [];
  }
}

export async function toggleFavorito(id: string): Promise<string[]> {
  const actuales = await obtenerFavoritos();
  const nuevos = actuales.includes(id)
    ? actuales.filter((fav) => fav !== id)
    : [...actuales, id];
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(nuevos));
  return nuevos;
}

export function esFavorito(favoritos: string[], id: string): boolean {
  return favoritos.includes(id);
}
