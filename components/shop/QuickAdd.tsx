"use client";

import { useState } from "react";
import { useCart, type CartItem } from "./CartProvider";

/** One-tap "Add to cart" on product cards. */
export default function QuickAdd({ item }: { item: Omit<CartItem, "quantity"> }) {
  const { add } = useCart();
  const [added, setAdded] = useState(false);
  return (
    <button
      type="button"
      className={`pcard__add${added ? " is-added" : ""}`}
      onClick={() => {
        add(item, 1);
        setAdded(true);
        window.setTimeout(() => setAdded(false), 1600);
      }}
    >
      {added ? "Added ✓" : "Add to cart"}
    </button>
  );
}
