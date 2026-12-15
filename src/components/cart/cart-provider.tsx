"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
export type CartItem = {
  productId: string; variantId: string; slug: string; name: string; sku: string;
  size: string | null; colour: string | null; unitPrice: number; stockQuantity: number;
  quantity: number; imageUrl: string | null;
};
type CartContextValue = {
  items: CartItem[]; ready: boolean; itemCount: number; subtotal: number;
  addItem: (item: Omit<CartItem, "quantity">, quantity: number) => boolean;
  updateQuantity: (variantId: string, quantity: number) => void;
  removeItem: (variantId: string) => void; replaceItems: (items: CartItem[]) => void; clearCart: () => void;
};
const CartContext = createContext<CartContextValue | null>(null);
const STORAGE_KEY = "mobolaji-threads-cart";
export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let parsed: CartItem[] = [];
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      const value: unknown = raw ? JSON.parse(raw) : [];
      if (Array.isArray(value)) parsed = value.filter((item): item is CartItem =>
        item && typeof item.productId === "string" && typeof item.variantId === "string" &&
        typeof item.name === "string" && typeof item.unitPrice === "number" &&
        typeof item.quantity === "number" && Number.isInteger(item.quantity) && item.quantity > 0
      );
    } catch { parsed = []; }
    Promise.resolve().then(() => { setItems(parsed); setReady(true); });
  }, []);
  useEffect(() => {
    if (ready) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  }, [items, ready]);
  const addItem = useCallback((item: Omit<CartItem, "quantity">, quantity: number) => {
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > item.stockQuantity) return false;
    const existing = items.find(line => line.variantId === item.variantId);
    const nextQuantity = (existing?.quantity ?? 0) + quantity;
    if (nextQuantity > item.stockQuantity) return false;
    setItems(current => existing
      ? current.map(line => line.variantId === item.variantId ? { ...line, quantity: nextQuantity, stockQuantity: item.stockQuantity, unitPrice: item.unitPrice } : line)
      : [...current, { ...item, quantity }]);
    return true;
  }, [items]);
  const updateQuantity = useCallback((variantId: string, quantity: number) => {
    setItems(current => current.map(item => item.variantId === variantId ? { ...item, quantity: Math.max(1, Math.min(item.stockQuantity, Math.floor(quantity))) } : item));
  }, []);
  const removeItem = useCallback((variantId: string) => setItems(current => current.filter(item => item.variantId !== variantId)), []);
  const replaceItems = useCallback((nextItems: CartItem[]) => setItems(nextItems), []);\n  const clearCart = useCallback(() => setItems([]), []);
  const value = useMemo(() => ({
    items, ready, itemCount: items.reduce((sum, item) => sum + item.quantity, 0),
    subtotal: items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0),
    addItem, updateQuantity, removeItem, replaceItems, clearCart,
  }), [items, ready, addItem, updateQuantity, removeItem, replaceItems, clearCart]);
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error("useCart must be used inside CartProvider.");
  return context;
}
