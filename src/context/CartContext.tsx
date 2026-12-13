"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { MenuItem, MenuVariant } from "@/types/database";
import { CART_STORAGE_KEY, COUPON_STORAGE_KEY } from "@/lib/constants";

export function makeCartLineKey(menuItemId: string, variantLabel: string): string {
  return `${menuItemId}::${variantLabel}`;
}

export interface CartLine {
  key: string;
  menuItemId: string;
  variantLabel: string;
  name: string;
  price: number;
  is_veg: boolean;
  image_url: string;
  quantity: number;
  /** Per-item kitchen instructions, e.g. "Less spicy". */
  instructions: string;
}

interface CartContextValue {
  lines: CartLine[];
  itemCount: number;
  subtotal: number;
  appliedCouponCode: string | null;
  isHydrated: boolean;
  isOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  addItem: (item: MenuItem, variant?: MenuVariant) => void;
  increment: (key: string) => void;
  decrement: (key: string) => void;
  removeItem: (key: string) => void;
  setInstructions: (key: string, instructions: string) => void;
  applyCouponCode: (code: string | null) => void;
  clearCart: () => void;
  getVariantQuantity: (menuItemId: string, variantLabel: string) => number;
  getItemTotalQuantity: (menuItemId: string) => number;
}

const CartContext = createContext<CartContextValue | null>(null);

const MAX_QTY_PER_LINE = 25;

function readStoredCart(): CartLine[] {
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((v): v is Record<string, unknown> => Boolean(v && typeof v === "object"))
      .filter(
        (v) =>
          typeof v.menuItemId === "string" &&
          typeof v.name === "string" &&
          typeof v.price === "number" &&
          typeof v.quantity === "number" &&
          v.quantity > 0,
      )
      .map((v) => {
        const variantLabel =
          typeof v.variantLabel === "string" && v.variantLabel.trim()
            ? v.variantLabel.trim()
            : "Standard";
        const menuItemId = String(v.menuItemId);
        return {
          key: makeCartLineKey(menuItemId, variantLabel),
          menuItemId,
          variantLabel,
          name: String(v.name),
          price: Number(v.price),
          is_veg: Boolean(v.is_veg),
          image_url: typeof v.image_url === "string" ? v.image_url : "",
          quantity: Math.min(MAX_QTY_PER_LINE, Math.floor(Number(v.quantity))),
          instructions: typeof v.instructions === "string" ? v.instructions : "",
        };
      });
  } catch {
    return [];
  }
}

function readStoredCoupon(): string | null {
  try {
    const raw = window.localStorage.getItem(COUPON_STORAGE_KEY);
    return raw && raw.trim() ? raw.trim().toUpperCase() : null;
  } catch {
    return null;
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [appliedCouponCode, setAppliedCouponCode] = useState<string | null>(null);
  const [isHydrated, setIsHydrated] = useState(false);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    setLines(readStoredCart());
    setAppliedCouponCode(readStoredCoupon());
    setIsHydrated(true);

    const onStorage = (e: StorageEvent) => {
      if (e.key === CART_STORAGE_KEY) setLines(readStoredCart());
      if (e.key === COUPON_STORAGE_KEY) setAppliedCouponCode(readStoredCoupon());
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  useEffect(() => {
    if (!isHydrated) return;
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(lines));
    } catch {
      // Storage unavailable
    }
  }, [lines, isHydrated]);

  useEffect(() => {
    if (!isHydrated) return;
    try {
      if (appliedCouponCode) {
        window.localStorage.setItem(COUPON_STORAGE_KEY, appliedCouponCode);
      } else {
        window.localStorage.removeItem(COUPON_STORAGE_KEY);
      }
    } catch {
      // Storage unavailable
    }
  }, [appliedCouponCode, isHydrated]);

  const addItem = useCallback((item: MenuItem, chosenVariant?: MenuVariant) => {
    if (!item.is_available) return;
    const variant = chosenVariant ?? item.variants?.[0] ?? { label: "Standard", price: item.price };
    const key = makeCartLineKey(item.id, variant.label);

    setLines((prev) => {
      const existing = prev.find((l) => l.key === key);
      if (existing) {
        return prev.map((l) =>
          l.key === key
            ? { ...l, price: variant.price, quantity: Math.min(MAX_QTY_PER_LINE, l.quantity + 1) }
            : l,
        );
      }
      return [
        ...prev,
        {
          key,
          menuItemId: item.id,
          variantLabel: variant.label,
          name: item.name,
          price: variant.price,
          is_veg: item.is_veg,
          image_url: item.image_url,
          quantity: 1,
          instructions: "",
        },
      ];
    });
  }, []);

  const increment = useCallback((key: string) => {
    setLines((prev) =>
      prev.map((l) =>
        l.key === key ? { ...l, quantity: Math.min(MAX_QTY_PER_LINE, l.quantity + 1) } : l,
      ),
    );
  }, []);

  const decrement = useCallback((key: string) => {
    setLines((prev) =>
      prev.flatMap((l) => {
        if (l.key !== key) return [l];
        return l.quantity > 1 ? [{ ...l, quantity: l.quantity - 1 }] : [];
      }),
    );
  }, []);

  const removeItem = useCallback((key: string) => {
    setLines((prev) => prev.filter((l) => l.key !== key));
  }, []);

  const setInstructions = useCallback((key: string, instructions: string) => {
    setLines((prev) =>
      prev.map((l) => (l.key === key ? { ...l, instructions: instructions.slice(0, 140) } : l)),
    );
  }, []);

  const applyCouponCode = useCallback((code: string | null) => {
    setAppliedCouponCode(code && code.trim() ? code.trim().toUpperCase() : null);
  }, []);

  const clearCart = useCallback(() => {
    setLines([]);
    setAppliedCouponCode(null);
  }, []);

  const openCart = useCallback(() => setIsOpen(true), []);
  const closeCart = useCallback(() => setIsOpen(false), []);

  const value = useMemo<CartContextValue>(() => {
    const itemCount = lines.reduce((sum, l) => sum + l.quantity, 0);
    const subtotal = lines.reduce((sum, l) => sum + l.price * l.quantity, 0);
    return {
      lines,
      itemCount,
      subtotal,
      appliedCouponCode,
      isHydrated,
      isOpen,
      openCart,
      closeCart,
      addItem,
      increment,
      decrement,
      removeItem,
      setInstructions,
      applyCouponCode,
      clearCart,
      getVariantQuantity: (menuItemId: string, variantLabel: string) => {
        const k = makeCartLineKey(menuItemId, variantLabel);
        return lines.find((l) => l.key === k)?.quantity ?? 0;
      },
      getItemTotalQuantity: (menuItemId: string) =>
        lines.filter((l) => l.menuItemId === menuItemId).reduce((s, l) => s + l.quantity, 0),
    };
  }, [
    lines,
    appliedCouponCode,
    isHydrated,
    isOpen,
    openCart,
    closeCart,
    addItem,
    increment,
    decrement,
    removeItem,
    setInstructions,
    applyCouponCode,
    clearCart,
  ]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within <CartProvider>");
  return ctx;
}
