'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const TABS = [
  { href: '/compras', label: '🧾 Compras' },
  { href: '/compras/proveedores', label: '🏭 Proveedores' },
  { href: '/compras/gastos', label: '💸 Gastos' },
  { href: '/compras/calculadora', label: '🧮 Calculadora de Margen' },
];

export default function ComprasNav() {
  const pathname = usePathname();
  return (
    <div className="flex flex-wrap gap-2">
      {TABS.map((t) => {
        const activo = pathname === t.href;
        return (
          <Link
            key={t.href}
            href={t.href}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
              activo ? 'bg-red-600 text-white shadow-md' : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
            }`}
          >
            {t.label}
          </Link>
        );
      })}
    </div>
  );
}
