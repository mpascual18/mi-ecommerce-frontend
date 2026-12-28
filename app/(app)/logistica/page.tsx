'use client';

import { useEffect, useState } from 'react';
import { API_URL, apiFetch } from '@/lib/api';
import { ESTADOS_LOGISTICA, EstadoPedido, getEstadoConfig } from '@/lib/estadosPedido';

type ItemPedido = {
  producto_id: number;
  cantidad: number;
  precio_unitario: number;
  nombre: string | null;
  sku?: string;
};

type PedidoLogistica = {
  id: number;
  cliente_nombre: string;
  celular: string;
  items?: ItemPedido[];
  documento?: string;
  direccion: string;
  distrito: string;
  provincia?: string;
  departamento?: string;
  referencia?: string;
  ubicacion_maps?: string;
  region: 'lima' | 'provincia';
  origen: string;
  estado: EstadoPedido;
  total: number;
  metodo_pago: string;
  tracking_guia?: string;
  notas_seguimiento?: string;
  empresa_logistica?: string;
  agencia_nombre?: string;
  agencia_direccion?: string;
  fecha: string;
};

const TABS_LOGISTICA: { id: EstadoPedido | 'todos'; label: string; icon: string }[] = [
  { id: 'logistica', label: 'Por Empacar', icon: '📦' },
  { id: 'empacado', label: 'Empacado', icon: '🗳️' },
  { id: 'en_camino', label: 'En Tránsito', icon: '🚚' },
  { id: 'entregado', label: 'Entregados & Cobrados', icon: '✅' },
  { id: 'anulado', label: 'Anulados', icon: '🔴' },
  { id: 'todos', label: 'Ver Todos', icon: '📋' },
];

export default function LogisticaPage() {
  const [pedidos, setPedidos] = useState<PedidoLogistica[]>([]);
  const [cargando, setCargando] = useState(true);
  const [filtroEstado, setFiltroEstado] = useState<string>('logistica'); // Default: recien llegados de Ventas
  const [filtroRegion, setFiltroRegion] = useState<string>('todos');

  // Modal de ticket: detalle, notas y cambio manual de estado
  const [pedidoModal, setPedidoModal] = useState<PedidoLogistica | null>(null);
  const [notas, setNotas] = useState('');
  const [historial, setHistorial] = useState<{ estado: string; fecha: string }[]>([]);

  // Modal de rotulado/despacho: imprime etiqueta y asigna guia/agencia
  const [etiquetaModal, setEtiquetaModal] = useState<PedidoLogistica | null>(null);
  const [guiaInput, setGuiaInput] = useState('');
  const [agenciaInput, setAgenciaInput] = useState('Shalom');

  const cargarPedidos = async () => {
    setCargando(true);
    try {
      const res = await apiFetch(`${API_URL}/api/pedidos`);
      const data = await res.json();
      // Logistica solo ve tickets que Ventas ya envio (o que se resolvieron aqui mismo).
      const soloLogistica = Array.isArray(data) ? data.filter((p: PedidoLogistica) => ESTADOS_LOGISTICA.includes(p.estado)) : [];
      setPedidos(soloLogistica);
    } catch (err) {
      console.error('Error al cargar cola logística:', err);
      setPedidos([]);
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargarPedidos();
  }, []);

  const abrirTicket = (p: PedidoLogistica) => {
    setPedidoModal(p);
    setNotas(p.notas_seguimiento || '');
    setHistorial([]);
    apiFetch(`${API_URL}/api/pedidos/${p.id}/historial`)
      .then((r) => r.json())
      .then((h) => setHistorial(Array.isArray(h) ? h : []))
      .catch(() => {});
  };

  const cambiarEstado = async (id: number, nuevoEstado: string, guia = '', notasTexto = '') => {
    if (nuevoEstado === 'anulado') {
      if (!confirm('⚠️ Al anular este pedido, el stock reservado regresará automáticamente al inventario del almacén. ¿Deseas continuar?')) {
        return;
      }
    }

    try {
      const res = await apiFetch(`${API_URL}/api/pedidos/${id}/estado`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          estado: nuevoEstado,
          tracking_guia: guia,
          notas_seguimiento: notasTexto
        })
      });

      if (res.ok) {
        setEtiquetaModal(null);
        setPedidoModal(null);
        setGuiaInput('');
        cargarPedidos();
      }
    } catch (err) {
      console.error('Error al actualizar estado logístico:', err);
    }
  };

  const pedidosFiltrados = pedidos.filter(p => {
    if (filtroEstado !== 'todos' && p.estado !== filtroEstado) return false;
    if (filtroRegion !== 'todos' && p.region !== filtroRegion) return false;
    return true;
  });

  return (
    <div className="space-y-6">
      {/* HEADER DE MÓDULO LOGÍSTICO */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-5 rounded-2xl border border-gray-200 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <span className="bg-emerald-100 text-emerald-800 text-xs font-black px-2.5 py-0.5 rounded-full uppercase">Módulo de Almacén & Despacho</span>
          </div>
          <h1 className="text-2xl font-black text-gray-900 mt-1">📦 Cola de Empaque y Gestión Logística</h1>
          <p className="text-xs text-gray-500">Tickets enviados por Ventas: empaca, despacha y da seguimiento hasta la entrega</p>
        </div>

        {/* REGION FILTER SWITCH */}
        <div className="flex items-center gap-2 bg-gray-100 p-1.5 rounded-xl text-xs font-bold border border-gray-200">
          <button
            onClick={() => setFiltroRegion('todos')}
            className={`px-3 py-1.5 rounded-lg transition ${filtroRegion === 'todos' ? 'bg-white text-gray-900 shadow-xs' : 'text-gray-500'}`}
          >
            Todos
          </button>
          <button
            onClick={() => setFiltroRegion('lima')}
            className={`px-3 py-1.5 rounded-lg transition ${filtroRegion === 'lima' ? 'bg-red-600 text-white shadow-xs' : 'text-gray-500'}`}
          >
            🏢 Lima Motorizado
          </button>
          <button
            onClick={() => setFiltroRegion('provincia')}
            className={`px-3 py-1.5 rounded-lg transition ${filtroRegion === 'provincia' ? 'bg-blue-600 text-white shadow-xs' : 'text-gray-500'}`}
          >
            🚛 Agencia Provincia
          </button>
        </div>
      </div>

      {/* TABS DE ESTADO LOGÍSTICO */}
      <div className="flex items-center gap-2 border-b border-gray-200 pb-2 overflow-x-auto">
        {TABS_LOGISTICA.map(tab => (
          <button
            key={tab.id}
            onClick={() => setFiltroEstado(tab.id)}
            className={`px-4 py-2.5 rounded-xl font-bold text-xs border transition whitespace-nowrap flex items-center gap-2 ${filtroEstado === tab.id ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs' : 'bg-white text-gray-700 border-gray-200'}`}
          >
            <span>{tab.icon} {tab.label} ({tab.id === 'todos' ? pedidos.length : pedidos.filter(p => p.estado === tab.id).length})</span>
          </button>
        ))}
      </div>

      {/* COLA DE PAQUETES */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {cargando ? (
          <div className="col-span-full py-12 text-center text-gray-400 font-bold">
            ⌛ Cargando cola de empaque y logística...
          </div>
        ) : pedidosFiltrados.length === 0 ? (
          <div className="col-span-full py-12 text-center text-gray-400 font-bold bg-white rounded-2xl border border-gray-200 p-8">
            ✅ No hay paquetes pendientes en este estado.
          </div>
        ) : (
          pedidosFiltrados.map((p) => {
            const estadoCfg = getEstadoConfig(p.estado);
            return (
              <div
                key={p.id}
                onClick={() => abrirTicket(p)}
                className="bg-white rounded-2xl border border-gray-200 p-5 shadow-xs hover:shadow-md hover:border-emerald-300 transition space-y-3 flex flex-col justify-between cursor-pointer"
              >
                <div className="space-y-2">
                  <div className="flex justify-between items-start">
                    <span className={`text-[10px] font-black uppercase px-2.5 py-1 rounded-full border ${estadoCfg.color}`}>
                      {estadoCfg.icon} {estadoCfg.label}
                    </span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${p.region === 'lima' ? 'bg-red-50 text-red-700' : 'bg-blue-50 text-blue-700'}`}>
                      {p.region === 'lima' ? '🏢 Lima Express' : '🚛 Provincia Agencia'}
                    </span>
                  </div>

                  <div>
                    <h3 className="font-extrabold text-gray-900 text-sm">🎫 #{p.id} · {p.cliente_nombre}</h3>
                    <p className="text-xs text-blue-600 font-bold">📞 {p.celular}</p>
                    {p.region === 'provincia' && p.agencia_nombre ? (
                      <p className="text-xs text-gray-600 mt-1">🚛 {p.agencia_nombre}<br />{p.agencia_direccion}</p>
                    ) : (
                      <p className="text-xs text-gray-600 mt-1">📍 {p.direccion} ({p.distrito})</p>
                    )}
                  </div>

                  <div className="bg-indigo-50 border border-indigo-100 rounded-lg px-2.5 py-1.5 text-[11px] text-indigo-900 font-bold">
                    {Array.isArray(p.items) && p.items.length > 0
                      ? p.items.map((it, idx) => (
                          <span key={idx} className="block truncate">
                            📦 {it.nombre || `Producto #${it.producto_id}`} × {it.cantidad}
                          </span>
                        ))
                      : <span className="text-amber-700">⚠️ Sin producto vinculado</span>}
                  </div>

                  {p.tracking_guia && (
                    <div className="bg-purple-50 border border-purple-200 text-purple-900 text-xs p-2.5 rounded-xl font-bold flex justify-between items-center">
                      <span>🏷️ Guía: {p.tracking_guia}</span>
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-gray-100 space-y-2">
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-gray-500 font-bold">Cobrar al cliente:</span>
                    <span className="text-base font-black text-red-600">S/ {Number(p.total).toFixed(2)}</span>
                  </div>

                  <div className="grid grid-cols-1 gap-2 text-xs font-bold pt-1">
                    {p.estado === 'logistica' && (
                      <button
                        onClick={(e) => { e.stopPropagation(); cambiarEstado(p.id, 'empacado', p.tracking_guia, 'Pedido empacado, listo para despacho.'); }}
                        className="bg-cyan-600 hover:bg-cyan-700 text-white py-2 rounded-xl transition text-center"
                      >
                        🗳️ Marcar Empacado
                      </button>
                    )}

                    {p.estado === 'empacado' && (
                      <button
                        onClick={(e) => { e.stopPropagation(); setEtiquetaModal(p); setGuiaInput(p.tracking_guia || ''); }}
                        className="bg-purple-600 hover:bg-purple-700 text-white py-2 rounded-xl transition text-center"
                      >
                        🚚 Despachar (En Tránsito)
                      </button>
                    )}

                    {p.estado === 'en_camino' && (
                      <button
                        onClick={(e) => { e.stopPropagation(); cambiarEstado(p.id, 'entregado', p.tracking_guia, 'Entregado y cobrado en puerta.'); }}
                        className="bg-green-600 hover:bg-green-700 text-white py-2 rounded-xl transition text-center"
                      >
                        ✅ Marcar Entregado
                      </button>
                    )}

                    {(p.estado === 'logistica' || p.estado === 'empacado' || p.estado === 'en_camino') && (
                      <button
                        onClick={(e) => { e.stopPropagation(); cambiarEstado(p.id, 'anulado'); }}
                        className="bg-red-50 hover:bg-red-100 text-red-700 py-1.5 rounded-xl transition text-center border border-red-200"
                      >
                        🔴 Anular Pedido
                      </button>
                    )}

                    <button
                      onClick={(e) => { e.stopPropagation(); setEtiquetaModal(p); setGuiaInput(p.tracking_guia || ''); }}
                      className="bg-gray-100 hover:bg-gray-200 text-gray-800 py-2 rounded-xl transition text-center flex items-center justify-center gap-1"
                    >
                      🏷️ Imprimir Rotulado
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* MODAL DE TICKET: DETALLE, NOTAS Y CAMBIO MANUAL DE ESTADO */}
      {pedidoModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => setPedidoModal(null)}>
          <div className="bg-white rounded-3xl p-6 max-w-lg w-full space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center border-b pb-2">
              <h3 className="font-black text-lg text-gray-900">🎫 Ticket #{pedidoModal.id}</h3>
              <button onClick={() => setPedidoModal(null)} className="font-bold text-gray-400 hover:text-gray-600">✕</button>
            </div>

            <div className="bg-indigo-50 border border-indigo-200 rounded-2xl p-3 text-xs space-y-1">
              <p className="font-bold text-indigo-900 uppercase text-[11px]">📦 Producto(s)</p>
              {Array.isArray(pedidoModal.items) && pedidoModal.items.length > 0 ? (
                pedidoModal.items.map((it, idx) => (
                  <p key={idx} className="text-indigo-900 font-bold">{it.nombre || `Producto #${it.producto_id}`} × {it.cantidad}</p>
                ))
              ) : (
                <p className="text-amber-700 font-bold">⚠️ Sin producto vinculado en el inventario.</p>
              )}
            </div>

            <div className="bg-gray-50 border border-gray-200 rounded-2xl p-4 space-y-1 text-xs">
              <p className="font-black text-sm text-gray-900">{pedidoModal.cliente_nombre}</p>
              <p className="text-blue-600 font-bold">📞 {pedidoModal.celular}</p>
              {pedidoModal.documento && <p className="text-gray-500">DNI: <strong className="text-gray-700">{pedidoModal.documento}</strong></p>}
              {pedidoModal.region === 'provincia' && pedidoModal.agencia_nombre ? (
                <>
                  <p className="text-gray-600">🚛 <strong>{pedidoModal.agencia_nombre}</strong></p>
                  <p className="text-gray-600">📍 {pedidoModal.agencia_direccion}</p>
                </>
              ) : (
                <>
                  <p className="text-gray-600">📍 {pedidoModal.direccion} ({pedidoModal.distrito}{pedidoModal.provincia ? `, ${pedidoModal.provincia}` : ''})</p>
                  {pedidoModal.referencia && <p className="text-gray-500">Ref: {pedidoModal.referencia}</p>}
                  {pedidoModal.ubicacion_maps && (
                    <p className="text-gray-500">
                      🗺️ <a href={pedidoModal.ubicacion_maps} target="_blank" rel="noreferrer" className="text-blue-600 underline break-all">{pedidoModal.ubicacion_maps}</a>
                    </p>
                  )}
                </>
              )}
              <p className="text-gray-500">Método de pago: <strong className="text-gray-700">{pedidoModal.metodo_pago}</strong></p>
              {pedidoModal.tracking_guia && <p className="text-gray-500">Guía: <strong className="text-gray-700">{pedidoModal.tracking_guia}</strong></p>}
              <p className="text-red-600 font-black text-sm pt-1">Total a cobrar: S/ {Number(pedidoModal.total).toFixed(2)}</p>
            </div>

            <div>
              <label className="block font-bold text-gray-700 mb-1 text-xs">Notas de Almacén / Seguimiento</label>
              <textarea
                rows={3}
                value={notas}
                onChange={(e) => setNotas(e.target.value)}
                placeholder="Ej: Paquete revisado, falta confirmar horario con motorizado..."
                className="w-full bg-gray-50 border rounded-xl p-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
              ></textarea>
            </div>

            {historial.length > 0 && (
              <div className="space-y-1.5 text-[11px] bg-gray-50 border border-gray-100 rounded-2xl p-3">
                <p className="font-bold text-gray-700 uppercase text-[10px]">🕒 Historial del Ticket</p>
                {historial.map((h, i) => {
                  const cfg = getEstadoConfig(h.estado);
                  const prev = historial[i - 1];
                  const elapsedMin = prev ? Math.round((new Date(h.fecha).getTime() - new Date(prev.fecha).getTime()) / 60000) : null;
                  return (
                    <div key={i} className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5"><span>{cfg.icon}</span><span className="font-bold text-gray-700">{cfg.label}</span></span>
                      <span className="text-gray-400">
                        {new Date(h.fecha).toLocaleString('es-PE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                        {elapsedMin !== null && ` (+${elapsedMin} min)`}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="grid grid-cols-1 gap-2 pt-2 border-t text-xs">
              {pedidoModal.estado === 'logistica' && (
                <button
                  onClick={() => cambiarEstado(pedidoModal.id, 'empacado', pedidoModal.tracking_guia, notas || 'Pedido empacado, listo para despacho.')}
                  className="bg-cyan-600 hover:bg-cyan-700 text-white font-bold py-2.5 rounded-xl transition"
                >
                  🗳️ Marcar Empacado
                </button>
              )}
              {pedidoModal.estado === 'empacado' && (
                <button
                  onClick={() => { setEtiquetaModal(pedidoModal); setGuiaInput(pedidoModal.tracking_guia || ''); setPedidoModal(null); }}
                  className="bg-purple-600 hover:bg-purple-700 text-white font-bold py-2.5 rounded-xl transition"
                >
                  🚚 Despachar (En Tránsito)
                </button>
              )}
              {pedidoModal.estado === 'en_camino' && (
                <button
                  onClick={() => cambiarEstado(pedidoModal.id, 'entregado', pedidoModal.tracking_guia, notas || 'Entregado y cobrado en puerta.')}
                  className="bg-green-600 hover:bg-green-700 text-white font-bold py-2.5 rounded-xl transition"
                >
                  ✅ Marcar Entregado
                </button>
              )}
              <button
                onClick={() => cambiarEstado(pedidoModal.id, pedidoModal.estado, pedidoModal.tracking_guia, notas)}
                className="bg-gray-100 hover:bg-gray-200 text-gray-800 font-bold py-2 rounded-xl transition"
              >
                💾 Guardar Notas
              </button>
              {pedidoModal.estado !== 'entregado' && pedidoModal.estado !== 'anulado' && (
                <button
                  onClick={() => cambiarEstado(pedidoModal.id, 'anulado')}
                  className="bg-red-50 hover:bg-red-100 text-red-700 font-bold py-1.5 rounded-xl transition border border-red-200"
                >
                  🔴 Anular Pedido (Devuelve Stock)
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE ROTULADO Y ROTULO DE EMPAQUE IMPRIMIBLE */}
      {etiquetaModal && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 backdrop-blur-xs">
          <div className="bg-white rounded-3xl p-6 max-w-lg w-full space-y-4 shadow-2xl border-2 border-gray-900">
            <div className="flex justify-between items-center border-b pb-3">
              <h3 className="font-black text-lg text-gray-900">🏷️ Rotulado de Empaque - Orden #{etiquetaModal.id}</h3>
              <button onClick={() => setEtiquetaModal(null)} className="font-bold text-gray-400">✕</button>
            </div>

            {/* ETIQUETA IMPRIMIBLE DE DESPACHO (10x15cm) — al imprimir, solo sale esto,
                ver regla #rotulo-imprimible en globals.css. Sin montos: es un rótulo
                de empaque, no un comprobante de cobro. */}
            <div id="rotulo-imprimible" className="border-4 border-black p-4 rounded-2xl bg-white space-y-3 text-sm text-black print:border-2 print:rounded-none print:p-6">
              <div className="flex justify-between items-center border-b-2 border-black pb-2">
                <div>
                  <h2 className="font-black text-xl tracking-tighter">P&R STORE</h2>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-gray-700">Calidad que te acompaña</p>
                </div>
                <div className="text-right">
                  <span className="block font-black text-lg">PEDIDO #{etiquetaModal.id}</span>
                  <span className="text-[10px] font-bold uppercase">{etiquetaModal.region === 'provincia' ? '🚛 Provincia (Agencia)' : '🏢 Lima Metropolitana'}</span>
                </div>
              </div>

              <div className="border-2 border-black rounded-md p-3 space-y-1">
                <span className="text-[9px] font-black uppercase text-gray-500 block">Producto(s):</span>
                <p className="font-bold uppercase leading-tight">
                  {Array.isArray(etiquetaModal.items) && etiquetaModal.items.length > 0
                    ? etiquetaModal.items.map(it => `${it.nombre || `#${it.producto_id}`} x${it.cantidad}`).join(', ')
                    : '⚠️ Sin producto vinculado'}
                </p>
              </div>

              <div className="border-2 border-black rounded-md p-3 space-y-1">
                <span className="text-[9px] font-black uppercase text-gray-500 block">Destinatario:</span>
                <p className="font-black text-base uppercase leading-tight">{etiquetaModal.cliente_nombre}</p>
                <p className="font-bold">📞 {etiquetaModal.celular}</p>
                {etiquetaModal.documento && <p className="font-bold">DNI: {etiquetaModal.documento}</p>}
                {etiquetaModal.region === 'provincia' && etiquetaModal.agencia_nombre ? (
                  <>
                    <p className="font-bold uppercase mt-1">📍 Agencia: {etiquetaModal.agencia_nombre}</p>
                    <p className="font-bold uppercase">{etiquetaModal.agencia_direccion}</p>
                  </>
                ) : (
                  <>
                    <p className="font-bold uppercase mt-1">📍 {etiquetaModal.direccion}</p>
                    <p className="font-bold uppercase">{etiquetaModal.distrito}</p>
                    {etiquetaModal.referencia && <p className="font-bold uppercase text-gray-700">Ref: {etiquetaModal.referencia}</p>}
                  </>
                )}
              </div>

              {etiquetaModal.tracking_guia && (
                <div className="border-2 border-dashed border-black rounded-md p-2 text-center font-mono font-black">
                  🏷️ N° GUÍA: {etiquetaModal.tracking_guia}
                </div>
              )}

              <div className="pt-1 text-center border-t border-black">
                <p className="text-[9px] font-bold uppercase text-gray-600 pt-1">P&R Store Logistics Ecosystem</p>
              </div>
            </div>

            <div className="space-y-3 pt-2 text-xs">
              <div>
                <label className="block font-bold text-gray-700 mb-1">Agencia / Transportista</label>
                <select
                  value={agenciaInput}
                  onChange={(e) => setAgenciaInput(e.target.value)}
                  className="w-full bg-gray-50 border rounded-xl p-2.5 font-bold"
                >
                  <option value="Shalom">Agencia Shalom</option>
                  <option value="Olva Courier">Olva Courier</option>
                  <option value="Motorizado Lima Express">Motorizado Lima Express</option>
                  <option value="Marvisur">Agencia Marvisur</option>
                  <option value="Cavassa">Agencia Cavassa</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-gray-700 mb-1">Número de Guía / Tracking de Envío</label>
                <input
                  type="text"
                  value={guiaInput}
                  onChange={(e) => setGuiaInput(e.target.value)}
                  placeholder="Ej: SHALOM-998822"
                  className="w-full bg-gray-50 border rounded-xl p-2.5 font-bold"
                />
              </div>
            </div>

            <div className="flex justify-between items-center pt-3 border-t">
              <button onClick={() => window.print()} className="px-4 py-2 bg-gray-200 font-bold text-xs rounded-xl">
                🖨️ Imprimir Etiqueta
              </button>
              {etiquetaModal.estado === 'empacado' ? (
                <button
                  onClick={() => cambiarEstado(etiquetaModal.id, 'en_camino', guiaInput, `Despachado por almacén - ${agenciaInput}`)}
                  className="px-5 py-2.5 bg-purple-600 text-white font-black text-xs rounded-xl shadow-md"
                >
                  🚚 Confirmar Despacho
                </button>
              ) : (
                <span className="text-[11px] text-gray-400 font-bold">Solo imprime la etiqueta en este estado.</span>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
