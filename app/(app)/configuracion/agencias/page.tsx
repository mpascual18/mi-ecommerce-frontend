'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import DataTable from '@/components/ui/DataTable';
import Button from '@/components/ui/Button';
import { useToast } from '@/components/ui/ToastProvider';
import { useConfirm } from '@/components/ui/ConfirmDialogProvider';
import { API_URL, apiFetch } from '@/lib/api';
import { Agencia, limpiarCacheAgencias } from '@/lib/agencias';

const SUCURSAL_VACIA = {
  empresa: '',
  departamento: '',
  provincia: '',
  distrito: '',
  direccion: '',
  referencia: '',
};

export default function AgenciasEnvioPage() {
  const toast = useToast();
  const confirm = useConfirm();
  const [agencias, setAgencias] = useState<Agencia[]>([]);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [nueva, setNueva] = useState(SUCURSAL_VACIA);

  const cargar = async () => {
    setCargando(true);
    try {
      const res = await apiFetch(`${API_URL}/api/agencias`);
      const data = await res.json();
      setAgencias(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Error al cargar agencias:', err);
      toast.error('No se pudieron cargar las agencias de envío.');
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const empresasExistentes = Array.from(new Set(agencias.map((a) => a.empresa))).sort((a, b) => a.localeCompare(b, 'es'));

  const agregarSucursal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nueva.empresa.trim() || !nueva.departamento.trim() || !nueva.provincia.trim() || !nueva.distrito.trim() || !nueva.direccion.trim()) {
      toast.error('Empresa, departamento, provincia, distrito y dirección son obligatorios.');
      return;
    }
    setGuardando(true);
    try {
      const res = await apiFetch(`${API_URL}/api/agencias`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(nueva),
      });
      if (res.ok) {
        toast.success('¡Sucursal agregada! Ya aparece como opción en el ticket de pedidos.');
        setNueva(SUCURSAL_VACIA);
        limpiarCacheAgencias();
        cargar();
      } else {
        const data = await res.json().catch(() => null);
        toast.error(data?.error || 'No se pudo agregar la sucursal.');
      }
    } catch (err) {
      console.error('Error al agregar sucursal:', err);
      toast.error('No se pudo conectar con el servidor.');
    } finally {
      setGuardando(false);
    }
  };

  const eliminarSucursal = async (a: Agencia) => {
    const confirmado = await confirm({
      title: 'Eliminar sucursal',
      message: `¿Eliminar la sucursal de ${a.empresa} en ${a.distrito}? Dejará de aparecer como opción en los pedidos.`,
      confirmLabel: 'Eliminar',
      danger: true,
    });
    if (!confirmado) return;

    try {
      const res = await apiFetch(`${API_URL}/api/agencias/${a.id}`, { method: 'DELETE' });
      if (res.ok) {
        toast.success('Sucursal eliminada.');
        limpiarCacheAgencias();
        cargar();
      } else {
        toast.error('No se pudo eliminar la sucursal.');
      }
    } catch (err) {
      console.error('Error al eliminar sucursal:', err);
      toast.error('No se pudo conectar con el servidor.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <Link href="/configuracion" className="text-xs font-bold text-gray-500 hover:text-gray-700">← Volver a Configuración</Link>
        <h1 className="text-3xl font-black text-gray-900 mt-1">🚚 Agencias de Envío</h1>
        <p className="text-sm text-gray-500">
          Agrega aquí las agencias de transporte (Shalom, Olva Courier, Palomino, Marvisur, etc.) y sus sucursales por
          departamento/provincia/distrito. Todas aparecen automáticamente como opción al armar un pedido a provincia.
        </p>
      </div>

      <form onSubmit={agregarSucursal} className="bg-white p-6 rounded-3xl shadow-xs border border-gray-200 space-y-4">
        <h2 className="font-black text-gray-900">➕ Agregar Sucursal</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-bold text-gray-600 mb-1">Empresa *</label>
            <input
              list="empresas-existentes"
              value={nueva.empresa}
              onChange={(e) => setNueva({ ...nueva, empresa: e.target.value })}
              placeholder="Ej: Palomino, Marvisur..."
              className="w-full bg-gray-50 border rounded-xl p-2.5 text-sm focus:ring-2 focus:ring-red-500 focus:outline-none"
            />
            <datalist id="empresas-existentes">
              {empresasExistentes.map((e) => (
                <option key={e} value={e} />
              ))}
            </datalist>
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-600 mb-1">Departamento *</label>
            <input
              value={nueva.departamento}
              onChange={(e) => setNueva({ ...nueva, departamento: e.target.value })}
              className="w-full bg-gray-50 border rounded-xl p-2.5 text-sm focus:ring-2 focus:ring-red-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-600 mb-1">Provincia *</label>
            <input
              value={nueva.provincia}
              onChange={(e) => setNueva({ ...nueva, provincia: e.target.value })}
              className="w-full bg-gray-50 border rounded-xl p-2.5 text-sm focus:ring-2 focus:ring-red-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-600 mb-1">Distrito *</label>
            <input
              value={nueva.distrito}
              onChange={(e) => setNueva({ ...nueva, distrito: e.target.value })}
              className="w-full bg-gray-50 border rounded-xl p-2.5 text-sm focus:ring-2 focus:ring-red-500 focus:outline-none"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-gray-600 mb-1">Dirección *</label>
            <input
              value={nueva.direccion}
              onChange={(e) => setNueva({ ...nueva, direccion: e.target.value })}
              className="w-full bg-gray-50 border rounded-xl p-2.5 text-sm focus:ring-2 focus:ring-red-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-600 mb-1">Referencia</label>
            <input
              value={nueva.referencia}
              onChange={(e) => setNueva({ ...nueva, referencia: e.target.value })}
              placeholder="Ej: Al costado del grifo..."
              className="w-full bg-gray-50 border rounded-xl p-2.5 text-sm focus:ring-2 focus:ring-red-500 focus:outline-none"
            />
          </div>
        </div>
        <Button type="submit" loading={guardando}>Agregar Sucursal</Button>
      </form>

      <DataTable
        loading={cargando}
        rows={agencias}
        rowKey={(a) => a.id}
        searchPlaceholder="Buscar por empresa, distrito..."
        searchableText={(a) => `${a.empresa} ${a.departamento} ${a.provincia} ${a.distrito}`}
        emptyMessage="No hay agencias registradas todavía."
        columns={[
          { key: 'empresa', header: 'Empresa', sortable: true, sortValue: (a) => a.empresa },
          { key: 'departamento', header: 'Departamento' },
          { key: 'provincia', header: 'Provincia' },
          { key: 'distrito', header: 'Distrito' },
          { key: 'direccion', header: 'Dirección' },
          {
            key: 'acciones',
            header: 'Acciones',
            render: (a) => (
              <button className="text-red-600 font-bold hover:underline" onClick={() => eliminarSucursal(a)}>
                Eliminar
              </button>
            ),
          },
        ]}
      />
    </div>
  );
}
