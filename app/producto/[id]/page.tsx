'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { API_URL } from '@/lib/api';
import { slugify } from '@/components/store/constants';
import type { Producto } from '@/components/store/constants';
import StoreShell from '@/components/store/StoreShell';
import ProductPage from '@/components/store/ProductPage';

/**
 * Esta ruta cumple dos funciones:
 * 1) Compatibilidad: /producto/123 → redirige a /nombre-del-producto (por si algún
 *    link antiguo, ej. un anuncio ya publicado, apunta aquí).
 * 2) Vista previa de admin: /producto/123?preview=1 → muestra el producto tal como
 *    quedaría publicado (incluyendo cambios en borrador aún no publicados), usando
 *    el token de sesión del admin. Nunca redirige en este modo.
 */
export default function ProductoLegacyRoute() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [error, setError] = useState(false);
  const [productoPreview, setProductoPreview] = useState<Producto | null>(null);
  const id = Array.isArray(params?.id) ? params.id[0] : params?.id;
  const esVistaPrevia = searchParams?.get('preview') === '1';

  useEffect(() => {
    if (!id) return;
    (async () => {
      try {
        if (esVistaPrevia) {
          const token = typeof window !== 'undefined' ? localStorage.getItem('pyr_token') : null;
          const res = await fetch(`${API_URL}/api/productos/${id}?preview=1`, {
            headers: token ? { Authorization: `Bearer ${token}` } : {},
          });
          if (res.ok) {
            setProductoPreview(await res.json());
            return;
          }
          setError(true);
          return;
        }

        const res = await fetch(`${API_URL}/api/productos/${id}`);
        if (res.ok) {
          const data = await res.json();
          const slug = slugify(data.nombre);
          router.replace(slug ? `/${slug}` : '/');
          return;
        }
      } catch {}
      setError(true);
    })();
  }, [id, router, esVistaPrevia]);

  if (esVistaPrevia) {
    if (error) {
      return (
        <div className="min-h-screen flex items-center justify-center text-sm font-bold text-slate-400">
          No encontramos este producto.
        </div>
      );
    }
    if (!productoPreview) {
      return (
        <div className="min-h-screen flex items-center justify-center text-sm font-bold text-slate-400">
          Cargando vista previa...
        </div>
      );
    }
    return (
      <StoreShell hideFloatingCart>
        {!productoPreview.es_publico && (
          <div className="bg-yellow-400 text-yellow-900 text-center text-xs font-black py-2">
            👁️ VISTA PREVIA — este producto todavía NO está publicado en la tienda
          </div>
        )}
        {productoPreview.es_publico && productoPreview.tiene_borrador && (
          <div className="bg-yellow-400 text-yellow-900 text-center text-xs font-black py-2">
            👁️ VISTA PREVIA — mostrando cambios sin publicar todavía
          </div>
        )}
        <ProductPage slug={slugify(productoPreview.nombre) || String(id)} productoInicial={productoPreview} />
      </StoreShell>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center text-sm font-bold text-slate-400">
      {error ? 'No encontramos este producto.' : 'Redirigiendo...'}
    </div>
  );
}
