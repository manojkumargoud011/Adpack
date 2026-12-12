import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, ShoppingBag, Sparkles, ShieldCheck } from 'lucide-react';
import { api } from '../services/api';
import { useCart } from '../context/CartContext';
import StatusBadge from '../components/StatusBadge';

export default function ProductDetailPage() {
  const { id } = useParams();
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const { addToCart } = useCart();

  useEffect(() => {
    async function load() {
      setLoading(true);
      setError('');
      try {
        const data = await api.getMarketplaceProductById(id);
        setProduct(data);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [id]);

  if (loading) {
    return <div className="py-12 text-center text-sm text-slate-500">Loading product...</div>;
  }

  if (error || !product) {
    return (
      <div className="space-y-4">
        <Link to="/" className="inline-flex items-center gap-1 text-sm text-indigo-600 hover:underline">
          <ArrowLeft className="h-4 w-4" /> Back to Marketplace
        </Link>
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {error || 'Product not found.'}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Link to="/" className="inline-flex items-center gap-1.5 text-sm font-medium text-indigo-600 hover:underline">
        <ArrowLeft className="h-4 w-4" /> Back to Marketplace
      </Link>

      <div className="grid gap-8 rounded-2xl border border-slate-200 bg-white p-6 lg:grid-cols-2">
        <div className="overflow-hidden rounded-xl bg-slate-100">
          <img src={product.image} alt={product.name} className="h-80 w-full object-cover" />
        </div>

        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {product.isSponsored && (
              <span className="inline-flex items-center gap-1 rounded-full bg-indigo-600 px-3 py-1 text-xs font-semibold text-white">
                <Sparkles className="h-3.5 w-3.5" /> Sponsored Placement
              </span>
            )}
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">
              {product.category}
            </span>
          </div>

          <h1 className="text-2xl font-bold text-slate-900">{product.name}</h1>
          <p className="text-sm text-slate-600">{product.description}</p>

          <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
            <div>
              <span className="text-slate-500">Brand</span>
              <p className="font-semibold text-slate-900">{product.brand}</p>
            </div>
            <div>
              <span className="text-slate-500">FairSlot Product ID</span>
              <p className="font-mono font-semibold text-slate-900">{product.fairSlotProductId}</p>
            </div>
            <div>
              <span className="text-slate-500">Model Number</span>
              <p className="font-semibold text-slate-900">{product.modelNumber || 'N/A'}</p>
            </div>
            <div>
              <span className="text-slate-500">External ID (GTIN/UPC)</span>
              <p className="font-mono font-semibold text-slate-900">{product.externalIdentifier || 'Not provided'}</p>
            </div>
          </div>

          <div className="space-y-3 pt-2">
            <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              Approved Seller Offers ({product.listings.length})
            </h2>

            {product.listings.map((listing) => (
              <div
                key={listing._id}
                className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 ${
                  listing.isSponsored ? 'border-indigo-300 bg-indigo-50/40' : 'border-slate-200'
                }`}
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-900">
                      {listing.seller?.businessName || 'Verified Seller'}
                    </span>
                    {listing.seller && <StatusBadge value={listing.seller.sellerCategory} />}
                    {listing.isSponsored && <StatusBadge value="SPONSORED" label="Sponsored" />}
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    SKU: <span className="font-mono">{listing.sellerSku}</span> · Stock: {listing.stock}
                  </p>
                </div>

                <div className="flex items-center gap-4">
                  <span className="text-lg font-bold text-slate-900">₹{listing.sellingPrice}</span>
                  <button
                    type="button"
                    onClick={() => addToCart(product, listing)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                  >
                    <ShoppingBag className="h-3.5 w-3.5" />
                    Add to Cart
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
