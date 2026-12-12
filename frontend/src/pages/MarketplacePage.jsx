import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Sparkles, ShoppingBag, Tag } from 'lucide-react';
import { api } from '../services/api';
import { useCart } from '../context/CartContext';
import StatusBadge from '../components/StatusBadge';

export default function MarketplacePage() {
  const [products, setProducts] = useState([]);
  const [activeMode, setActiveMode] = useState(null);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const { addToCart } = useCart();

  async function loadMarketplace(searchVal = search, catVal = category) {
    setLoading(true);
    setError('');
    try {
      const data = await api.getMarketplaceProducts({
        search: searchVal,
        category: catVal,
      });
      setProducts(data.products || []);
      setActiveMode(data.activeAllocationMode);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadMarketplace('', 'all');
  }, []);

  const categories = ['all', ...new Set(products.map((p) => p.category))];

  function handleSearchSubmit(e) {
    e.preventDefault();
    loadMarketplace(search, category);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            FairSlot Marketplace
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Approved products across independent and established sellers. Items marked{' '}
            <span className="font-semibold text-indigo-700">Sponsored</span> are selected
            by the active allocation round while organic products remain discoverable.
          </p>
        </div>
        {activeMode && (
          <div className="shrink-0 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-xs text-indigo-800">
            Active Placement Mode:{' '}
            <span className="font-bold">{activeMode}</span>
          </div>
        )}
      </div>

      {/* Search & Category Filter */}
      <form
        onSubmit={handleSearchSubmit}
        className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center"
      >
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search products, brands, or categories..."
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-indigo-500 focus:outline-none"
          />
        </div>
        <select
          value={category}
          onChange={(e) => {
            setCategory(e.target.value);
            loadMarketplace(search, e.target.value);
          }}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
        >
          {categories.map((cat) => (
            <option key={cat} value={cat}>
              {cat === 'all' ? 'All Categories' : cat}
            </option>
          ))}
        </select>
        <button
          type="submit"
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
        >
          Search
        </button>
      </form>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-sm text-slate-500">
          Loading approved marketplace products...
        </div>
      ) : products.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
          No approved products match your filter. Try clearing the search or approving pending submissions in the Admin Dashboard.
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {products.map((product) => {
            const primary = product.primaryListing;
            return (
              <div
                key={product._id}
                className={`flex flex-col overflow-hidden rounded-xl border bg-white transition-shadow hover:shadow-md ${
                  product.isSponsored ? 'border-indigo-300 ring-1 ring-indigo-100' : 'border-slate-200'
                }`}
              >
                <div className="relative h-48 bg-slate-100">
                  <img
                    src={product.image}
                    alt={product.name}
                    className="h-full w-full object-cover"
                  />
                  {product.isSponsored && (
                    <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-indigo-600 px-2.5 py-1 text-xs font-semibold text-white shadow-sm">
                      <Sparkles className="h-3 w-3" />
                      Sponsored
                    </span>
                  )}
                  <span className="absolute right-3 top-3 rounded-full bg-white/90 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                    {product.category}
                  </span>
                </div>

                <div className="flex flex-1 flex-col p-4">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span className="font-medium text-slate-700">{product.brand}</span>
                    <span className="font-mono">{product.fairSlotProductId}</span>
                  </div>

                  <Link
                    to={`/products/${product._id}`}
                    className="mt-1 text-base font-semibold text-slate-900 hover:text-indigo-600"
                  >
                    {product.name}
                  </Link>

                  <p className="mt-1 line-clamp-2 text-xs text-slate-600">
                    {product.description}
                  </p>

                  {primary?.seller && (
                    <div className="mt-3 flex items-center justify-between gap-2 text-xs text-slate-500">
                      <span className="truncate">
                        Seller: <strong className="text-slate-700">{primary.seller.businessName}</strong>
                      </span>
                      <StatusBadge value={primary.seller.sellerCategory} />
                    </div>
                  )}

                  {product.listings.length > 1 && (
                    <div className="mt-2 inline-flex items-center gap-1 text-xs text-indigo-600">
                      <Tag className="h-3.5 w-3.5" />
                      <span>{product.listings.length} seller offers available</span>
                    </div>
                  )}

                  <div className="mt-auto flex items-center justify-between border-t border-slate-100 pt-4">
                    <div>
                      <span className="text-lg font-bold text-slate-900">
                        ₹{product.startingPrice}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Link
                        to={`/products/${product._id}`}
                        className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        Details
                      </Link>
                      <button
                        type="button"
                        onClick={() => addToCart(product, primary)}
                        className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700"
                      >
                        <ShoppingBag className="h-3.5 w-3.5" />
                        Add
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
