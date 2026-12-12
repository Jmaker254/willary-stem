import type { Metadata } from "next";
import Link from "next/link";
import CartView from "@/components/shop/CartView";
import { shopHref, shopAbsolute } from "@/lib/sites";

export const metadata: Metadata = {
  title: "Your cart",
  description: "Review the items in your Willary STEM shop cart.",
  alternates: { canonical: shopAbsolute("/cart") },
  robots: { index: false },
};

export default function CartPage() {
  return (
    <>
      <section className="page-hero">
        <div className="container">
          <p className="breadcrumb">
            <Link href={shopHref("/")}>Shop</Link> » Cart
          </p>
          <h1>Your cart</h1>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <CartView />
        </div>
      </section>
    </>
  );
}
