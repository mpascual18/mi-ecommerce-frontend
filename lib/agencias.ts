import { API_URL, apiFetch } from './api';

export type Agencia = {
  id: number;
  empresa: string;
  departamento: string;
  provincia: string;
  distrito: string;
  direccion: string;
  referencia: string;
};

const cache: Record<string, Agencia[]> = {};
let empresasCache: string[] | null = null;

export async function getAgencias(empresa: string): Promise<Agencia[]> {
  if (cache[empresa]) return cache[empresa];
  const res = await apiFetch(`${API_URL}/api/agencias?empresa=${encodeURIComponent(empresa)}`);
  const data = await res.json();
  const list = Array.isArray(data) ? data : [];
  cache[empresa] = list;
  return list;
}

// Lista de empresas de transporte ya registradas (Shalom, Olva Courier, y
// cualquiera que se haya agregado desde Configuración > Agencias de Envío).
export async function getEmpresas(forzarRecarga = false): Promise<string[]> {
  if (empresasCache && !forzarRecarga) return empresasCache;
  const res = await apiFetch(`${API_URL}/api/agencias/empresas`);
  const data = await res.json();
  empresasCache = Array.isArray(data) ? data : [];
  return empresasCache;
}

export function limpiarCacheAgencias() {
  Object.keys(cache).forEach((k) => delete cache[k]);
  empresasCache = null;
}

export function valoresUnicos(valores: string[]): string[] {
  return Array.from(new Set(valores)).sort((a, b) => a.localeCompare(b, 'es'));
}
