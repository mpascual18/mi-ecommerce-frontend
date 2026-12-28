'use client';

import { useEffect, useState } from 'react';
import DataTable from '@/components/ui/DataTable';
import Button from '@/components/ui/Button';
import { useToast } from '@/components/ui/ToastProvider';
import { useConfirm } from '@/components/ui/ConfirmDialogProvider';
import { API_URL, apiFetch } from '@/lib/api';
import ComprasNav from '@/components/compras/ComprasNav';

type Proveedor = {
  id: number;
  tipo_documento: 'RUC' | 'extranjero';
  numero_documento: string;
  razon_social: string;
  direccion: string;
  telefono: string;
  email: string;
  estado: string;
};

type NuevoProveedor = Omit<Proveedor, 'id' | 'estado'>;

const VACIO: NuevoProveedor = {
  tipo_documento: 'RUC',
  numero_documento: '',
  razon_social: '',
  direccion: '',
  telefono: '',
  email: '',
};

export default function ProveedoresPage() {
  const toast = useToast();
  const confirm = useConfirm();
  const [proveedores, setProveedores] = useState<Proveedor[]>([]);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [nuevo, setNuevo] = useState<NuevoProveedor>(VACIO);

  const cargar = async () => {
    setCargando(true);
    try {
      const res = await apiFetch(`${API_URL}/api/proveedores`);
      const data = await res.json();
      setProveedores(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Error al cargar proveedores:', err);
      toast.error('No se pudieron cargar los proveedores.');
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const agregar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nuevo.numero_documento.trim() || !nuevo.razon_social.trim()) {
      toast.error('Indica el número de documento y la razón social.');
      return;
    }
    setGuardando(true);
    try {
      const res = await apiFetch(`${API_URL}/api/proveedores`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(nuevo),
      });
      if (res.ok) {
        toast.success('Proveedor agregado.');
        setNuevo(VACIO);
        cargar();
      } else {
        const data = await res.json().catch(() => null);
        toast.error(data?.error || 'No se pudo agregar el proveedor.');
      }
    } catch (err) {
      console.error('Error al agregar proveedor:', err);
      toast.error('No se pudo conectar con el servidor.');
    } finally {
      setGuardando(false);
    }
  };

  const eliminar = async (p: Proveedor) => {
    const confirmado = await confirm({
      title: 'Eliminar proveedor',
      message: `¿Eliminar a ${p.razon_social}? Solo se puede si no tiene compras registradas.`,
      confirmLabel: 'Eliminar',
      danger: true,
    });
    if (!confirmado) return;
    try {
      const res = await apiFetch(`${API_URL}/api/proveedores/${p.id}`, { method: 'DELETE' });
      if (res.ok) {
        toast.success('Proveedor eliminado.');
        cargar();
      } else {
        toast.error('No se pudo eliminar el proveedor.');
      }
    } catch (err) {
      console.error('Error al eliminar proveedor:', err);
      toast.error('No se pudo conectar con el servidor.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-black text-gray-900">💰 Costos & Compras</h1>
        <p className="text-sm text-gray-500 mb-4">Proveedores, compras, gastos y la calculadora de margen por producto.</p>
        <ComprasNav />
      </div>

      <form onSubmit={agregar} className="bg-white p-6 rounded-3xl shadow-xs border border-gray-200 space-y-4">
        <h2 className="font-black text-gray-900">➕ Agregar Proveedor</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-bold text-gray-600 mb-1">Tipo de documento</label>
            <select
              value={nuevo.tipo_documento}
              onChange={(e) => setNuevo({ ...nuevo, tipo_documento: e.target.value as 'RUC' | 'extranjero' })}
              className="w-full bg-gray-50 border rounded-xl p-2.5 text-sm focus:ring-2 focus:ring-red-500 focus:outline-none"
            >
              <option value="RUC">RUC</option>
              <option value="extranjero">Identificación extranjera</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-600 mb-1">Número de documento *</label>
            <input
              value={nuevo.numero_documento}
              onChange={(e) => setNuevo({ ...nuevo, numero_documento: e.target.value })}
              className="w-full bg-gray-50 border rounded-xl p-2.5 text-sm focus:ring-2 focus:ring-red-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-600 mb-1">Razón social / Nombre *</label>
            <input
              value={nuevo.razon_social}
              onChange={(e) => setNuevo({ ...nuevo, razon_social: e.target.value })}
              className="w-full bg-gray-50 border rounded-xl p-2.5 text-sm focus:ring-2 focus:ring-red-500 focus:outline-none"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-gray-600 mb-1">Dirección</label>
            <input
              value={nuevo.direccion}
              onChange={(e) => setNuevo({ ...nuevo, direccion: e.target.value })}
              className="w-full bg-gray-50 border rounded-xl p-2.5 text-sm focus:ring-2 focus:ring-red-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-600 mb-1">Teléfono</label>
            <input
              value={nuevo.telefono}
              onChange={(e) => setNuevo({ ...nuevo, telefono: e.target.value })}
              className="w-full bg-gray-50 border rounded-xl p-2.5 text-sm focus:ring-2 focus:ring-red-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-600 mb-1">Email</label>
            <input
              value={nuevo.email}
              onChange={(e) => setNuevo({ ...nuevo, email: e.target.value })}
              className="w-full bg-gray-50 border rounded-xl p-2.5 text-sm focus:ring-2 focus:ring-red-500 focus:outline-none"
            />
          </div>
        </div>
        <Button type="submit" loading={guardando}>Agregar Proveedor</Button>
      </form>

      <DataTable
        loading={cargando}
        rows={proveedores}
        rowKey={(p) => p.id}
        searchPlaceholder="Buscar por razón social, documento..."
        searchableText={(p) => `${p.razon_social} ${p.numero_documento}`}
        emptyMessage="No hay proveedores registrados todavía."
        columns={[
          { key: 'razon_social', header: 'Razón social', sortable: true, sortValue: (p) => p.razon_social },
          { key: 'tipo_documento', header: 'Tipo doc.' },
          { key: 'numero_documento', header: 'N° documento' },
          { key: 'telefono', header: 'Teléfono' },
          { key: 'email', header: 'Email' },
          {
            key: 'acciones',
            header: 'Acciones',
            render: (p) => (
              <button className="text-red-600 font-bold hover:underline" onClick={() => eliminar(p)}>
                Eliminar
              </button>
            ),
          },
        ]}
      />
    </div>
  );
}
