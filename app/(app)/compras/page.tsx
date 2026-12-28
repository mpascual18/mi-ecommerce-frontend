'use client';

import { useEffect, useState } from 'react';
import DataTable from '@/components/ui/DataTable';
import Button from '@/components/ui/Button';
import { useToast } from '@/components/ui/ToastProvider';
import { API_URL, apiFetch } from '@/lib/api';
import ComprasNav from '@/components/compras/ComprasNav';

type Proveedor = { id: number; razon_social: string; tipo_documento: 'RUC' | 'extranjero' };
type Producto = { id: number; nombre: string; stock: number };
type Compra = {
  id: number;
  proveedor_nombre: string;
  numero_comprobante: string;
  tipo_comprobante: string;
  fecha: string;
  moneda: string;
  base: string;
  igv: string;
  igv_aduanas: string;
  total: string;
  estado: 'registrada' | 'anulada';
  motivo_anulacion: string;
};

type LineaForm = { producto_id: string; cantidad: string; costo_unitario: string; con_igv: boolean };

const LINEA_VACIA: LineaForm = { producto_id: '', cantidad: '1', costo_unitario: '', con_igv: true };

export default function ComprasPage() {
  const toast = useToast();
  const [compras, setCompras] = useState<Compra[]>([]);
  const [proveedores, setProveedores] = useState<Proveedor[]>([]);
  const [productos, setProductos] = useState<Producto[]>([]);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [procesandoId, setProcesandoId] = useState<number | null>(null);

  const [proveedorId, setProveedorId] = useState('');
  const [numeroComprobante, setNumeroComprobante] = useState('');
  const [tipoComprobante, setTipoComprobante] = useState('factura');
  const [lineas, setLineas] = useState<LineaForm[]>([{ ...LINEA_VACIA }]);

  const [mostrarImportacion, setMostrarImportacion] = useState(false);
  const [moneda, setMoneda] = useState<'PEN' | 'USD'>('PEN');
  const [tipoCambio, setTipoCambio] = useState('3.80');
  const [flete, setFlete] = useState('0');
  const [seguro, setSeguro] = useState('0');
  const [aranceles, setAranceles] = useState('0');
  const [igvAduanas, setIgvAduanas] = useState('0');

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

  const proveedorSeleccionado = proveedores.find((p) => String(p.id) === proveedorId);
  const esExtranjero = proveedorSeleccionado?.tipo_documento === 'extranjero';
  const puedeTenerIgv = tipoComprobante === 'factura' && !esExtranjero;

  const actualizarLinea = (i: number, campo: keyof LineaForm, valor: string | boolean) => {
    setLineas((prev) => prev.map((l, idx) => (idx === i ? { ...l, [campo]: valor } : l)));
  };

  const agregarLinea = () => setLineas((prev) => [...prev, { ...LINEA_VACIA }]);
  const quitarLinea = (i: number) => setLineas((prev) => prev.filter((_, idx) => idx !== i));

  const tc = moneda === 'USD' ? Number(tipoCambio) || 0 : 1;
  const totalEstimado = lineas.reduce((acc, l) => {
    const cant = Number(l.cantidad) || 0;
    const costoPEN = (Number(l.costo_unitario) || 0) * tc;
    const conIgv = puedeTenerIgv && l.con_igv;
    return acc + cant * costoPEN * (conIgv ? 1.18 : 1);
  }, 0) + (Number(flete) || 0) + (Number(seguro) || 0) + (Number(aranceles) || 0) + (Number(igvAduanas) || 0);

  const registrarCompra = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!proveedorId) return toast.error('Selecciona un proveedor.');
    if (!numeroComprobante.trim()) return toast.error('Indica el número del comprobante del proveedor.');
    const detalle = lineas
      .filter((l) => l.producto_id && Number(l.cantidad) > 0)
      .map((l) => ({
        producto_id: Number(l.producto_id),
        cantidad: Number(l.cantidad),
        costo_unitario: Number(l.costo_unitario),
        con_igv: puedeTenerIgv ? l.con_igv : false,
      }));
    if (!detalle.length) return toast.error('Agrega al menos un producto con cantidad y costo.');

    setGuardando(true);
    try {
      const res = await apiFetch(`${API_URL}/api/compras`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          proveedor_id: Number(proveedorId),
          numero_comprobante: numeroComprobante,
          tipo_comprobante: tipoComprobante,
          detalle,
          moneda,
          tipo_cambio: tc,
          flete: Number(flete) || 0,
          seguro: Number(seguro) || 0,
          aranceles: Number(aranceles) || 0,
          igv_aduanas: Number(igvAduanas) || 0,
        }),
      });
      if (res.ok) {
        toast.success('¡Compra registrada! Se actualizó el stock y el costo promedio.');
        setProveedorId('');
        setNumeroComprobante('');
        setLineas([{ ...LINEA_VACIA }]);
        setFlete('0'); setSeguro('0'); setAranceles('0'); setIgvAduanas('0');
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

  const anularCompra = async (c: Compra) => {
    const motivo = window.prompt(`Motivo de la anulación de la compra #${c.id} (${c.proveedor_nombre}):`);
    if (!motivo) return;
    setProcesandoId(c.id);
    try {
      const res = await apiFetch(`${API_URL}/api/compras/${c.id}/anular`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ motivo }),
      });
      if (res.ok) {
        toast.success('Compra anulada. Se revirtió el stock y el costo promedio.');
        cargar();
      } else {
        const data = await res.json().catch(() => null);
        toast.error(data?.error || 'No se pudo anular la compra.');
      }
    } catch (err) {
      console.error('Error al anular compra:', err);
      toast.error('No se pudo conectar con el servidor.');
    } finally {
      setProcesandoId(null);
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
                <option key={p.id} value={p.id}>
                  {p.razon_social}{p.tipo_documento === 'extranjero' ? ' (extranjero)' : ''}
                </option>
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

        {esExtranjero && (
          <p className="text-xs font-bold text-amber-700 bg-amber-50 border border-amber-200 rounded-xl p-2.5">
            🌎 Proveedor extranjero: no se separa IGV de este comprobante (no cobra IGV peruano). El IGV de aduanas, si aplica, se ingresa abajo en &ldquo;Datos de importación&rdquo;.
          </p>
        )}
        {!esExtranjero && tipoComprobante !== 'factura' && (
          <p className="text-xs font-bold text-gray-600 bg-gray-50 border border-gray-200 rounded-xl p-2.5">
            ℹ️ {tipoComprobante === 'boleta' ? 'Boleta' : 'Este tipo de comprobante'}: no separa IGV como crédito fiscal — el monto pagado es costo completo.
          </p>
        )}

        <div className="space-y-2">
          <label className="block text-xs font-bold text-gray-600">
            Productos ({puedeTenerIgv ? 'costo unitario sin IGV' : 'costo unitario = monto pagado, sin IGV separado'})
          </label>
          {lineas.map((l, i) => (
            <div key={i} className="grid grid-cols-1 sm:grid-cols-[1fr_100px_130px_110px_auto] gap-2 items-center">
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
                placeholder={`Costo unit. ${moneda}`}
                className="w-full bg-gray-50 border rounded-xl p-2.5 text-sm focus:ring-2 focus:ring-red-500 focus:outline-none"
              />
              {puedeTenerIgv ? (
                <label className="flex items-center gap-1.5 text-xs font-bold text-gray-600">
                  <input type="checkbox" checked={l.con_igv} onChange={(e) => actualizarLinea(i, 'con_igv', e.target.checked)} />
                  Con IGV
                </label>
              ) : (
                <span className="text-xs text-gray-400 font-bold">Sin IGV</span>
              )}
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

        <div className="border-t border-gray-100 pt-3">
          <button
            type="button"
            onClick={() => setMostrarImportacion((v) => !v)}
            className="text-xs font-bold text-amber-600 hover:underline"
          >
            {mostrarImportacion ? '▾' : '▸'} Datos de importación (opcional: moneda, flete, seguro, aranceles, IGV de aduanas)
          </button>
          {mostrarImportacion && (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mt-3">
              <div>
                <label className="block text-xs font-bold text-gray-600 mb-1">Moneda</label>
                <select
                  value={moneda}
                  onChange={(e) => setMoneda(e.target.value as 'PEN' | 'USD')}
                  className="w-full bg-gray-50 border rounded-xl p-2.5 text-sm focus:ring-2 focus:ring-red-500 focus:outline-none"
                >
                  <option value="PEN">Soles (PEN)</option>
                  <option value="USD">Dólares (USD)</option>
                </select>
              </div>
              {moneda === 'USD' && (
                <div>
                  <label className="block text-xs font-bold text-gray-600 mb-1">Tipo de cambio</label>
                  <input type="number" step="0.0001" value={tipoCambio} onChange={(e) => setTipoCambio(e.target.value)}
                    className="w-full bg-gray-50 border rounded-xl p-2.5 text-sm focus:ring-2 focus:ring-red-500 focus:outline-none" />
                </div>
              )}
              <div>
                <label className="block text-xs font-bold text-gray-600 mb-1">Flete (S/)</label>
                <input type="number" min="0" step="0.01" value={flete} onChange={(e) => setFlete(e.target.value)}
                  className="w-full bg-gray-50 border rounded-xl p-2.5 text-sm focus:ring-2 focus:ring-red-500 focus:outline-none" />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-600 mb-1">Seguro (S/)</label>
                <input type="number" min="0" step="0.01" value={seguro} onChange={(e) => setSeguro(e.target.value)}
                  className="w-full bg-gray-50 border rounded-xl p-2.5 text-sm focus:ring-2 focus:ring-red-500 focus:outline-none" />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-600 mb-1">Aranceles (S/)</label>
                <input type="number" min="0" step="0.01" value={aranceles} onChange={(e) => setAranceles(e.target.value)}
                  className="w-full bg-gray-50 border rounded-xl p-2.5 text-sm focus:ring-2 focus:ring-red-500 focus:outline-none" />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-600 mb-1">IGV de aduanas (S/)</label>
                <input type="number" min="0" step="0.01" value={igvAduanas} onChange={(e) => setIgvAduanas(e.target.value)}
                  className="w-full bg-gray-50 border rounded-xl p-2.5 text-sm focus:ring-2 focus:ring-red-500 focus:outline-none" />
              </div>
              <p className="col-span-full text-xs text-gray-500">
                Flete, seguro y aranceles se reparten proporcionalmente entre los productos de esta compra (suben su costo).
                El IGV de aduanas se guarda aparte como crédito fiscal — no entra al costo del producto.
              </p>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-gray-100">
          <span className="text-sm font-bold text-gray-600">Total estimado: <span className="text-gray-900">S/ {totalEstimado.toFixed(2)}</span></span>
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
          {
            key: 'estado',
            header: 'Estado',
            render: (c) => (
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${c.estado === 'anulada' ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'}`}>
                {c.estado === 'anulada' ? 'Anulada' : 'Registrada'}
              </span>
            ),
          },
          {
            key: 'acciones',
            header: 'Acciones',
            render: (c) => (
              c.estado === 'anulada' ? (
                <span className="text-xs text-gray-400" title={c.motivo_anulacion}>— {c.motivo_anulacion}</span>
              ) : (
                <button
                  disabled={procesandoId === c.id}
                  className="text-red-600 font-bold hover:underline disabled:opacity-50"
                  onClick={() => anularCompra(c)}
                >
                  Anular
                </button>
              )
            ),
          },
        ]}
      />
    </div>
  );
}
