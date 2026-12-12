import { useState } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { CartProvider } from './context/CartContext';
import Navbar from './components/Navbar';
import CartDrawer from './components/CartDrawer';
import MarketplacePage from './pages/MarketplacePage';
import ProductDetailPage from './pages/ProductDetailPage';
import SellerDashboardPage from './pages/SellerDashboardPage';
import AdminDashboardPage from './pages/AdminDashboardPage';
import BenchmarkPage from './pages/BenchmarkPage';
import FairnessAnalyticsPage from './pages/FairnessAnalyticsPage';

export default function App() {
  const [cartOpen, setCartOpen] = useState(false);

  return (
    <BrowserRouter>
      <CartProvider>
        <div className="min-h-screen bg-slate-50 text-slate-900">
          <Navbar onOpenCart={() => setCartOpen(true)} />
          <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
            <Routes>
              <Route path="/" element={<MarketplacePage />} />
              <Route path="/products/:id" element={<ProductDetailPage />} />
              <Route path="/seller" element={<SellerDashboardPage />} />
              <Route path="/admin" element={<AdminDashboardPage />} />
              <Route path="/benchmark" element={<BenchmarkPage />} />
              <Route path="/fairness" element={<FairnessAnalyticsPage />} />
            </Routes>
          </main>
          <CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} />
        </div>
      </CartProvider>
    </BrowserRouter>
  );
}
