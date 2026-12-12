import { useState } from 'react';
import { X, Trash2, Plus, Minus, CheckCircle2 } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { api } from '../services/api';

export default function CartDrawer({ open, onClose }) {
  const { items, totalAmount, updateQuantity, removeItem, clearCart } = useCart();
  const [customerName, setCustomerName] = useState('Rahul Sharma');
  const [shippingAddress, setShippingAddress] = useState('B.Tech Hostel Block B, Campus');
  const [submitting, setSubmitting] = useState(false);
  const [orderConfirmation, setOrderConfirmation] = useState(null);
  const [error, setError] = useState('');

  if (!open) return null;

  async function handleCheckout(e) {
    e.preventDefault();
    if (items.length === 0) return;

    setSubmitting(true);
    setError('');
    try {
      const order = await api.checkout({
        customerName,
        shippingAddress,
        items: items.map((item) => ({
          listingId: item.listingId,
          quantity: item.quantity,
        })),
      });
      setOrderConfirmation(order);
      clearCart();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40">
      <div className="flex h-full w-full max-w-md flex-col bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h2 className="text-lg font-semibold text-slate-900">Your Cart</h2>
          <button
            type="button"
            onClick={() => {
              setOrderConfirmation(null);
              onClose();
            }}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {orderConfirmation ? (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-emerald-900">
              <div className="flex items-center gap-2 text-base font-semibold">
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                <span>Simulated Order Confirmed</span>
              </div>
              <p className="mt-2 text-sm">
                Order ID: <span className="font-mono font-semibold">{orderConfirmation.orderId}</span>
              </p>
              <p className="mt-1 text-sm">
                Total Paid: <span className="font-semibold">₹{orderConfirmation.totalAmount}</span>
              </p>
              <p className="mt-2 text-xs text-emerald-700">
                This is a simulated marketplace checkout for demonstration purposes (no real payment processed).
              </p>
              <button
                type="button"
                onClick={() => {
                  setOrderConfirmation(null);
                  onClose();
                }}
                className="mt-4 w-full rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
              >
                Continue Shopping
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500">
              Your cart is empty. Add products from the Marketplace to test checkout.
            </div>
          ) : (
            <div className="space-y-4">
              {items.map((item) => (
                <div
                  key={item.listingId}
                  className="flex gap-3 rounded-xl border border-slate-200 p-3"
                >
                  <img
                    src={item.image}
                    alt={item.name}
                    className="h-16 w-16 rounded-lg object-cover bg-slate-100"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <p className="truncate text-sm font-semibold text-slate-900">
                        {item.name}
                      </p>
                      <button
                        type="button"
                        onClick={() => removeItem(item.listingId)}
                        className="text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <p className="text-xs text-slate-500">Sold by {item.sellerName}</p>
                    <div className="mt-2 flex items-center justify-between">
                      <span className="text-sm font-semibold text-slate-900">
                        ₹{item.sellingPrice * item.quantity}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.listingId, -1)}
                          className="rounded border border-slate-200 p-1 hover:bg-slate-100"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="w-6 text-center text-xs font-medium">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.listingId, 1)}
                          className="rounded border border-slate-200 p-1 hover:bg-slate-100"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {items.length > 0 && !orderConfirmation && (
          <form onSubmit={handleCheckout} className="border-t border-slate-200 p-5 space-y-3">
            {error && (
              <div className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {error}
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-slate-600">
                Customer Name
              </label>
              <input
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600">
                Delivery Address
              </label>
              <input
                type="text"
                required
                value={shippingAddress}
                onChange={(e) => setShippingAddress(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>
            <div className="flex items-center justify-between pt-1 text-base font-bold text-slate-900">
              <span>Total</span>
              <span>₹{totalAmount}</span>
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {submitting ? 'Processing...' : 'Place Simulated Order'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
