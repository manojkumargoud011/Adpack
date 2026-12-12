import { NavLink } from 'react-router-dom';
import {
  Store,
  PackagePlus,
  SlidersHorizontal,
  BarChart3,
  Scale,
  ShoppingCart,
} from 'lucide-react';
import { useCart } from '../context/CartContext';

const navItems = [
  { to: '/', label: 'Marketplace', icon: Store },
  { to: '/seller', label: 'Seller Dashboard', icon: PackagePlus },
  { to: '/admin', label: 'Admin Dashboard', icon: SlidersHorizontal },
  { to: '/benchmark', label: 'Benchmarking', icon: BarChart3 },
  { to: '/fairness', label: 'Fairness Analytics', icon: Scale },
];

export default function Navbar({ onOpenCart }) {
  const { totalCount } = useCart();

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-sm font-bold text-white">
            FS
          </div>
          <div>
            <div className="text-base font-bold tracking-tight text-slate-900">
              FairSlot
            </div>
            <div className="text-xs text-slate-500">
              0/1 Knapsack Visibility Allocator
            </div>
          </div>
        </div>

        <nav className="flex flex-wrap items-center gap-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-indigo-50 text-indigo-700'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`
                }
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={onOpenCart}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <ShoppingCart className="h-4 w-4 text-indigo-600" />
          <span>Cart</span>
          <span className="rounded-full bg-indigo-600 px-2 py-0.5 text-xs font-semibold text-white">
            {totalCount}
          </span>
        </button>
      </div>
    </header>
  );
}
