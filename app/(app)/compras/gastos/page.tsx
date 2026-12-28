'use client';

import { useEffect, useState } from 'react';
import DataTable from '@/components/ui/DataTable';
import Button from '@/components/ui/Button';
import { useToast } from '@/components/ui/ToastProvider';
import { useConfirm } from '@/components/ui/ConfirmDialogProvider';
import { API_URL, apiFetch } from '@/lib/api';
import ComprasNav from '@/components/compras/ComprasNav';

type Gasto = {
  id: number;
  categoria: 'publicidad' | 'envios' | 'empaque' | 'otros';
  descripcion: string;
  monto: string;
  fecha: string;
};

const CATEGORIAS: { value: Gasto['categoria']; label: string }[] = [
  { value: 'publicidad', label: '📣 Publicidad' },
  { value: 'envios', label: '🚚 Envíos' },
  { value: 'empaque', label: '📦 Empaque' },
  { value: 'otros', label: '🗂️ Otros' },
];

export default function GastosPage() {
  const toast = useToast();
  const confirm = useConfirm();
  const [gastos, setGastos] = useState<Gasto[]>([]);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [categoria, setCategoria] = useState<Gasto['categoria']>('publicidad');
  const [descripcion, setDescripcion] = useState('');
  const [monto, setMonto] = useState('');

  const cargar = async () => {
    setCargando(true);
    try {
      const res = await apiFetch(`${API_URL}/api/gastos`);
      const data = await res.json();
      setGastos(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Error al cargar gastos:', err);
      toast.error('No se pudieron cargar los gastos.');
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
    if (!(Number(monto) > 0)) return toast.error('El monto debe ser mayor a 0.');
    setGuardando(true);
    try {
      const res = await apiFetch(`${API_URL}/api/gastos`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ categoria, descripcion, monto: Number(monto) }),
      });
      if (res.ok) {
        toast.success('Gasto registrado.');
        setDescripcion('');
        setMonto('');
        cargar();
      } else {
        const data = await res.json().catch(() => null);
        toast.error(data?.error || 'No se pudo registrar el gasto.');
      }
    } catch (err) {
      console.error('Error al registrar gasto:', err);
      toast.error('No se pudo conectar con el servidor.');
    } finally {
      setGuardando(false);
    }
  };

  const eliminar = async (g: Gasto) => {
    const confirmado = await confirm({
      title: 'Eliminar gasto',
      message: `¿Eliminar el gasto de S/ ${Number(g.monto).toFixed(2)} (${g.categoria})?`,
      confirmLabel: 'Eliminar',
      danger: true,
    });
    if (!confirmado) return;
    try {
      const res = await apiFetch(`${API_URL}/api/gastos/${g.id}`, { method: 'DELETE' });
      if (res.ok) {
        toast.success('Gasto eliminado.');
        cargar();
      } else {
        toast.error('No se pudo eliminar el gasto.');
      }
    } catch (err) {
      console.error('Error al eliminar gasto:', err);
      toast.error('No se pudo conectar con el servidor.');
    }
  };

  const totalPorCategoria = CATEGORIAS.map((c) => ({
    ...c,
    total: gastos.filter((g) => g.categoria === c.value).reduce((acc, g) => acc + Number(g.monto), 0),
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-black text-gray-900">💰 Costos & Compras</h1>
        <p className="text-sm text-gray-500 mb-4">Proveedores, compras, gastos y la calculadora de margen por producto.</p>
        <ComprasNav />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {totalPorCategoria.map((c) => (
          <div key={c.value} className="bg-white p-4 rounded-2xl border border-gray-200 shadow-xs">
            <div className="text-xs font-bold text-gray-500">{c.label}</div>
            <div className="text-lg font-black text-gray-900">S/ {c.total.toFixed(2)}</div>
          </div>
        ))}
      </div>

      <form onSubmit={agregar} className="bg-white p-6 rounded-3xl shadow-xs border border-gray-200 space-y-4">
        <h2 className="font-black text-gray-900">➕ Registrar Gasto</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-bold text-gray-600 mb-1">Categoría</label>
            <select
              value={categoria}
              onChange={(e) => setCategoria(e.target.value as Gasto['categoria'])}
              className="w-full bg-gray-50 border rounded-xl p-2.5 text-sm focus:ring-2 focus:ring-red-500 focus:outline-none"
            >
              {CATEGORIAS.map((c) => (
                <option key={c.value} value={c.value}>{c.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-600 mb-1">Monto (S/) *</label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={monto}
              onChange={(e) => setMonto(e.target.value)}
              className="w-full bg-gray-50 border rounded-xl p-2.5 text-sm focus:ring-2 focus:ring-red-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-600 mb-1">Descripción</label>
            <input
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              placeholder="Ej: Campaña de Facebook Ads..."
              className="w-full bg-gray-50 border rounded-xl p-2.5 text-sm focus:ring-2 focus:ring-red-500 focus:outline-none"
            />
          </div>
        </div>
        <Button type="submit" loading={guardando}>Registrar Gasto</Button>
      </form>

      <DataTable
        loading={cargando}
        rows={gastos}
        rowKey={(g) => g.id}
        searchPlaceholder="Buscar por descripción..."
        searchableText={(g) => `${g.categoria} ${g.descripcion}`}
        emptyMessage="No hay gastos registrados todavía."
        columns={[
          { key: 'fecha', header: 'Fecha', render: (g) => new Date(g.fecha).toLocaleDateString('es-PE') },
          { key: 'categoria', header: 'Categoría' },
          { key: 'descripcion', header: 'Descripción' },
          { key: 'monto', header: 'Monto', render: (g) => `S/ ${Number(g.monto).toFixed(2)}` },
          {
            key: 'acciones',
            header: 'Acciones',
            render: (g) => (
              <button className="text-red-600 font-bold hover:underline" onClick={() => eliminar(g)}>
                Eliminar
              </button>
            ),
          },
        ]}
      />
    </div>
  );
}
