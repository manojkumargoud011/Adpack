import { createContext, useContext, useState } from 'react';

const CartContext = createContext(null);

export function CartProvider({ children }) {
  const [items, setItems] = useState([]);

  function addToCart(product, listing) {
    if (!listing) return;
    setItems((prev) => {
      const existing = prev.find((item) => item.listingId === listing._id);
      if (existing) {
        return prev.map((item) =>
          item.listingId === listing._id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }
      return [
        ...prev,
        {
          productId: product._id,
          listingId: listing._id,
          name: product.name,
          brand: product.brand,
          image: product.image,
          sellerName: listing.seller?.businessName || listing.seller?.name || 'Seller',
          sellingPrice: listing.sellingPrice,
          isSponsored: Boolean(listing.isSponsored),
          quantity: 1,
        },
      ];
    });
  }

  function updateQuantity(listingId, delta) {
    setItems((prev) =>
      prev
        .map((item) =>
          item.listingId === listingId
            ? { ...item, quantity: item.quantity + delta }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  }

  function removeItem(listingId) {
    setItems((prev) => prev.filter((item) => item.listingId !== listingId));
  }

  function clearCart() {
    setItems([]);
  }

  const totalCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const totalAmount = items.reduce(
    (sum, item) => sum + item.sellingPrice * item.quantity,
    0
  );

  return (
    <CartContext.Provider
      value={{
        items,
        totalCount,
        totalAmount,
        addToCart,
        updateQuantity,
        removeItem,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used within CartProvider');
  }
  return ctx;
}
