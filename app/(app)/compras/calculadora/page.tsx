'use client';

import { useEffect, useMemo, useState } from 'react';
import { API_URL, apiFetch } from '@/lib/api';
import ComprasNav from '@/components/compras/ComprasNav';

type Producto = { id: number; nombre: string; price_soles: number; price_oferta: number | null };
type Rechazos = {
  cerrados: number;
  rechazados_entrega: number;
  tasa_real: number | null;
  usar_tasa_manual: boolean;
  minimo_para_tasa_real: number;
};

const TASA_IGV = 1.18;

export default function CalculadoraMargenPage() {
  const [productos, setProductos] = useState<Producto[]>([]);
  const [productoId, setProductoId] = useState('');
  const [cargando, setCargando] = useState(true);

  const [precioVenta, setPrecioVenta] = useState('0');
  const [costoSinIgv, setCostoSinIgv] = useState('0');
  const [envioUnitario, setEnvioUnitario] = useState('0');
  const [empaqueUnitario, setEmpaqueUnitario] = useState('0');
  const [tasaRechazo, setTasaRechazo] = useState('0');
  const [gananciaMinima, setGananciaMinima] = useState('0');
  const [rechazos, setRechazos] = useState<Rechazos | null>(null);

  useEffect(() => {
    (async () => {
      setCargando(true);
      try {
        const [resProductos, resConfig] = await Promise.all([
          apiFetch(`${API_URL}/api/productos/admin`),
          fetch(`${API_URL}/api/configuracion`),
        ]);
        const dataProductos = await resProductos.json().catch(() => []);
        const dataConfig = await resConfig.json().catch(() => null);
        setProductos(Array.isArray(dataProductos) ? dataProductos : []);
        if (dataConfig?.costoEnvioFijo != null) setEnvioUnitario(String(dataConfig.costoEnvioFijo));
      } catch (err) {
        console.error('Error al cargar datos para la calculadora:', err);
      } finally {
        setCargando(false);
      }
    })();
  }, []);

  const seleccionarProducto = async (id: string) => {
    setProductoId(id);
    if (!id) return;
    const producto = productos.find((p) => String(p.id) === id);
    if (producto) {
      const precio = producto.price_oferta ?? producto.price_soles ?? 0;
      setPrecioVenta(String(precio));
    }
    try {
      const res = await apiFetch(`${API_URL}/api/compras/costos/${id}`);
      const data = await res.json();
      setCostoSinIgv(String(data?.costo_promedio ?? 0));
    } catch (err) {
      console.error('Error al cargar el costo del producto:', err);
    }
    try {
      const res = await apiFetch(`${API_URL}/api/compras/rechazos/${id}`);
      const data: Rechazos = await res.json();
      setRechazos(data);
      // Hoy no se distingue "rechazado en la entrega" de "anulado antes del
      // despacho" por un estado propio: se infiere revisando si el pedido
      // pasó por 'en_camino' antes de anularse. Con suficientes pedidos
      // cerrados, se usa esa tasa real; si no, se mantiene la tasa manual.
      if (!data.usar_tasa_manual && data.tasa_real != null) {
        setTasaRechazo(String(Math.round(data.tasa_real * 10000) / 100));
      }
    } catch (err) {
      console.error('Error al cargar la tasa de rechazos del producto:', err);
      setRechazos(null);
    }
  };

  const resultado = useMemo(() => {
    const precio = Number(precioVenta) || 0;
    const costo = Number(costoSinIgv) || 0;
    const envio = Number(envioUnitario) || 0;
    const empaque = Number(empaqueUnitario) || 0;
    const tasa = (Number(tasaRechazo) || 0) / 100;
    const gananciaMin = Number(gananciaMinima) || 0;

    const precioSinIgv = precio / TASA_IGV;
    const perdidaRechazo = tasa * (costo + envio + empaque);
    const margen = precioSinIgv - costo - envio - empaque - perdidaRechazo;
    const cpaMaximo = margen - gananciaMin;

    return { precioSinIgv, perdidaRechazo, margen, cpaMaximo };
  }, [precioVenta, costoSinIgv, envioUnitario, empaqueUnitario, tasaRechazo, gananciaMinima]);

  const campo = (label: string, valor: string, set: (v: string) => void, placeholder?: string) => (
    <div>
      <label className="block text-xs font-bold text-gray-600 mb-1">{label}</label>
      <input
        type="number"
        step="0.01"
        value={valor}
        onChange={(e) => set(e.target.value)}
        placeholder={placeholder}
        className="w-full bg-gray-50 border rounded-xl p-2.5 text-sm focus:ring-2 focus:ring-red-500 focus:outline-none"
      />
    </div>
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-black text-gray-900">💰 Costos & Compras</h1>
        <p className="text-sm text-gray-500 mb-4">Proveedores, compras, gastos y la calculadora de margen por producto.</p>
        <ComprasNav />
      </div>

      <div className="bg-white p-6 rounded-3xl shadow-xs border border-gray-200 space-y-4">
        <h2 className="font-black text-gray-900">🧮 Calculadora de Margen y CPA Máximo</h2>
        <p className="text-xs text-gray-500">
          Margen = precio sin IGV − costo sin IGV − envío − empaque − pérdida por rechazos contraentrega.
          CPA máximo = margen − ganancia mínima que tú definas. El costo promedio ya viene calculado
          correctamente sin IGV sin importar si la compra fue factura, boleta o de proveedor extranjero.
        </p>

        <div>
          <label className="block text-xs font-bold text-gray-600 mb-1">Producto (opcional, para autocompletar precio y costo)</label>
          <select
            value={productoId}
            onChange={(e) => seleccionarProducto(e.target.value)}
            disabled={cargando}
            className="w-full bg-gray-50 border rounded-xl p-2.5 text-sm focus:ring-2 focus:ring-red-500 focus:outline-none"
          >
            <option value="">Selecciona un producto o ingresa los valores manualmente...</option>
            {productos.map((p) => (
              <option key={p.id} value={p.id}>{p.nombre}</option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {campo('Precio de venta (con IGV)', precioVenta, setPrecioVenta)}
          {campo('Costo sin IGV (costo promedio)', costoSinIgv, setCostoSinIgv)}
          {campo('Envío por unidad', envioUnitario, setEnvioUnitario)}
          {campo('Empaque por unidad', empaqueUnitario, setEmpaqueUnitario)}
          {campo('Tasa de rechazo contraentrega (%)', tasaRechazo, setTasaRechazo, 'Ej: 10')}
          {campo('Ganancia mínima deseada', gananciaMinima, setGananciaMinima)}
        </div>

        {rechazos && (
          <p className="text-xs font-bold text-gray-600 bg-gray-50 border border-gray-200 rounded-xl p-2.5">
            {rechazos.usar_tasa_manual ? (
              <>⚠️ Usando tu <strong>tasa manual</strong> ({tasaRechazo}%): este producto tiene {rechazos.cerrados} pedido(s) contraentrega cerrado(s), menos del mínimo ({rechazos.minimo_para_tasa_real}) para calcular una tasa real confiable.</>
            ) : (
              <>✅ Usando <strong>tasa real calculada</strong> de tus pedidos: {rechazos.rechazados_entrega} rechazados en la entrega de {rechazos.cerrados} pedidos contraentrega cerrados. Puedes sobrescribirla si quieres.</>
            )}
          </p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-gray-100">
          <div className="bg-gray-50 rounded-2xl p-4 space-y-1">
            <div className="flex justify-between text-xs text-gray-500">
              <span>Precio sin IGV</span><span>S/ {resultado.precioSinIgv.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-xs text-gray-500">
              <span>Pérdida por rechazos (prorrateada)</span><span>S/ {resultado.perdidaRechazo.toFixed(2)}</span>
            </div>
          </div>
          <div className="space-y-2">
            <div className={`rounded-2xl p-4 ${resultado.margen >= 0 ? 'bg-emerald-50 border border-emerald-200' : 'bg-red-50 border border-red-200'}`}>
              <div className="text-xs font-bold text-gray-500">Margen por unidad</div>
              <div className={`text-2xl font-black ${resultado.margen >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
                S/ {resultado.margen.toFixed(2)}
              </div>
            </div>
            <div className={`rounded-2xl p-4 ${resultado.cpaMaximo >= 0 ? 'bg-amber-50 border border-amber-200' : 'bg-red-50 border border-red-200'}`}>
              <div className="text-xs font-bold text-gray-500">CPA máximo (lo más que puedes pagar por venta en publicidad)</div>
              <div className={`text-2xl font-black ${resultado.cpaMaximo >= 0 ? 'text-amber-700' : 'text-red-700'}`}>
                S/ {resultado.cpaMaximo.toFixed(2)}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
