'use client';

import { useEffect, useState } from 'react';
import DataTable from '@/components/ui/DataTable';
import Button from '@/components/ui/Button';
import { useToast } from '@/components/ui/ToastProvider';
import { API_URL, apiFetch } from '@/lib/api';
import ComprasNav from '@/components/compras/ComprasNav';

type Proveedor = { id: number; razon_social: string };
type Producto = { id: number; nombre: string; stock: number };
type Compra = {
  id: number;
  proveedor_nombre: string;
  numero_comprobante: string;
  tipo_comprobante: string;
  fecha: string;
  base: string;
  igv: string;
  total: string;
};

type LineaForm = { producto_id: string; cantidad: string; costo_unitario: string };

const LINEA_VACIA: LineaForm = { producto_id: '', cantidad: '1', costo_unitario: '' };

export default function ComprasPage() {
  const toast = useToast();
  const [compras, setCompras] = useState<Compra[]>([]);
  const [proveedores, setProveedores] = useState<Proveedor[]>([]);
  const [productos, setProductos] = useState<Producto[]>([]);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);

  const [proveedorId, setProveedorId] = useState('');
  const [numeroComprobante, setNumeroComprobante] = useState('');
  const [tipoComprobante, setTipoComprobante] = useState('factura');
  const [lineas, setLineas] = useState<LineaForm[]>([{ ...LINEA_VACIA }]);

  const cargar = async () => {
    setCargando(true);
    try {
      const [resCompras, resProveedores, resProductos] = await Promise.all([
        apiFetch(`${API_URL}/api/compras`),
        apiFetch(`${API_URL}/api/proveedores`),
        apiFetch(`${API_URL}/api/productos/admin`),
      ]);
      const [dataCompras, dataProveedores, dataProductos] = await Promise.all([
        resCompras.json().catch(() => []),
        resProveedores.json().catch(() => []),
        resProductos.json().catch(() => []),
      ]);
      setCompras(Array.isArray(dataCompras) ? dataCompras : []);
      setProveedores(Array.isArray(dataProveedores) ? dataProveedores : []);
      setProductos(Array.isArray(dataProductos) ? dataProductos : []);
    } catch (err) {
      console.error('Error al cargar compras:', err);
      toast.error('No se pudieron cargar las compras.');
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const actualizarLinea = (i: number, campo: keyof LineaForm, valor: string) => {
    setLineas((prev) => prev.map((l, idx) => (idx === i ? { ...l, [campo]: valor } : l)));
  };

  const agregarLinea = () => setLineas((prev) => [...prev, { ...LINEA_VACIA }]);
  const quitarLinea = (i: number) => setLineas((prev) => prev.filter((_, idx) => idx !== i));

  const totalEstimado = lineas.reduce((acc, l) => {
    const cant = Number(l.cantidad) || 0;
    const costo = Number(l.costo_unitario) || 0;
    return acc + cant * costo * 1.18;
  }, 0);

  const registrarCompra = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!proveedorId) return toast.error('Selecciona un proveedor.');
    if (!numeroComprobante.trim()) return toast.error('Indica el número del comprobante del proveedor.');
    const detalle = lineas
      .filter((l) => l.producto_id && Number(l.cantidad) > 0)
      .map((l) => ({ producto_id: Number(l.producto_id), cantidad: Number(l.cantidad), costo_unitario: Number(l.costo_unitario) }));
    if (!detalle.length) return toast.error('Agrega al menos un producto con cantidad y costo.');

    setGuardando(true);
    try {
      const res = await apiFetch(`${API_URL}/api/compras`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ proveedor_id: Number(proveedorId), numero_comprobante: numeroComprobante, tipo_comprobante: tipoComprobante, detalle }),
      });
      if (res.ok) {
        toast.success('¡Compra registrada! Se actualizó el stock y el costo promedio.');
        setProveedorId('');
        setNumeroComprobante('');
        setLineas([{ ...LINEA_VACIA }]);
        cargar();
      } else {
        const data = await res.json().catch(() => null);
        toast.error(data?.error || 'No se pudo registrar la compra.');
      }
    } catch (err) {
      console.error('Error al registrar compra:', err);
      toast.error('No se pudo conectar con el servidor.');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-black text-gray-900">💰 Costos & Compras</h1>
        <p className="text-sm text-gray-500 mb-4">Proveedores, compras, gastos y la calculadora de margen por producto.</p>
        <ComprasNav />
      </div>

      <form onSubmit={registrarCompra} className="bg-white p-6 rounded-3xl shadow-xs border border-gray-200 space-y-4">
        <h2 className="font-black text-gray-900">➕ Registrar Compra</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-bold text-gray-600 mb-1">Proveedor *</label>
            <select
              value={proveedorId}
              onChange={(e) => setProveedorId(e.target.value)}
              className="w-full bg-gray-50 border rounded-xl p-2.5 text-sm focus:ring-2 focus:ring-red-500 focus:outline-none"
            >
              <option value="">Selecciona...</option>
              {proveedores.map((p) => (
                <option key={p.id} value={p.id}>{p.razon_social}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-600 mb-1">N° Comprobante del proveedor *</label>
            <input
              value={numeroComprobante}
              onChange={(e) => setNumeroComprobante(e.target.value)}
              placeholder="Ej: F001-00012345"
              className="w-full bg-gray-50 border rounded-xl p-2.5 text-sm focus:ring-2 focus:ring-red-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-600 mb-1">Tipo</label>
            <select
              value={tipoComprobante}
              onChange={(e) => setTipoComprobante(e.target.value)}
              className="w-full bg-gray-50 border rounded-xl p-2.5 text-sm focus:ring-2 focus:ring-red-500 focus:outline-none"
            >
              <option value="factura">Factura</option>
              <option value="boleta">Boleta</option>
              <option value="otro">Otro</option>
            </select>
          </div>
        </div>

        <div className="space-y-2">
          <label className="block text-xs font-bold text-gray-600">Productos (costo unitario sin IGV)</label>
          {lineas.map((l, i) => (
            <div key={i} className="grid grid-cols-1 sm:grid-cols-[1fr_120px_140px_auto] gap-2 items-center">
              <select
                value={l.producto_id}
                onChange={(e) => actualizarLinea(i, 'producto_id', e.target.value)}
                className="w-full bg-gray-50 border rounded-xl p-2.5 text-sm focus:ring-2 focus:ring-red-500 focus:outline-none"
              >
                <option value="">Selecciona un producto...</option>
                {productos.map((p) => (
                  <option key={p.id} value={p.id}>{p.nombre} (stock: {p.stock})</option>
                ))}
              </select>
              <input
                type="number"
                min="1"
                value={l.cantidad}
                onChange={(e) => actualizarLinea(i, 'cantidad', e.target.value)}
                placeholder="Cantidad"
                className="w-full bg-gray-50 border rounded-xl p-2.5 text-sm focus:ring-2 focus:ring-red-500 focus:outline-none"
              />
              <input
                type="number"
                min="0"
                step="0.01"
                value={l.costo_unitario}
                onChange={(e) => actualizarLinea(i, 'costo_unitario', e.target.value)}
                placeholder="Costo unit. S/"
                className="w-full bg-gray-50 border rounded-xl p-2.5 text-sm focus:ring-2 focus:ring-red-500 focus:outline-none"
              />
              {lineas.length > 1 && (
                <button type="button" onClick={() => quitarLinea(i)} className="text-red-600 font-bold text-xs hover:underline">
                  Quitar
                </button>
              )}
            </div>
          ))}
          <button type="button" onClick={agregarLinea} className="text-xs font-bold text-amber-600 hover:underline">
            + Agregar otro producto
          </button>
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-gray-100">
          <span className="text-sm font-bold text-gray-600">Total estimado (con IGV): <span className="text-gray-900">S/ {totalEstimado.toFixed(2)}</span></span>
          <Button type="submit" loading={guardando}>Registrar Compra</Button>
        </div>
      </form>

      <DataTable
        loading={cargando}
        rows={compras}
        rowKey={(c) => c.id}
        searchPlaceholder="Buscar por proveedor, comprobante..."
        searchableText={(c) => `${c.proveedor_nombre} ${c.numero_comprobante}`}
        emptyMessage="No hay compras registradas todavía."
        columns={[
          { key: 'fecha', header: 'Fecha', render: (c) => new Date(c.fecha).toLocaleDateString('es-PE') },
          { key: 'proveedor_nombre', header: 'Proveedor' },
          { key: 'numero_comprobante', header: 'Comprobante' },
          { key: 'tipo_comprobante', header: 'Tipo' },
          { key: 'base', header: 'Base', render: (c) => `S/ ${Number(c.base).toFixed(2)}` },
          { key: 'igv', header: 'IGV', render: (c) => `S/ ${Number(c.igv).toFixed(2)}` },
          { key: 'total', header: 'Total', render: (c) => `S/ ${Number(c.total).toFixed(2)}` },
        ]}
      />
    </div>
  );
}
