import { useCart } from "@/lib/cart";

// Phones: the way to the cart that is always in sight, white on black like
// the price labels, with the number of pieces in it (Julia, 26 Dec).
export function CartTag({ className = "" }: { className?: string }) {
  const { totalQuantity, openCart } = useCart();
  return (
    <button
      type="button"
      onClick={openCart}
      aria-label={totalQuantity > 0 ? `Cart, ${totalQuantity} in it` : "Cart"}
      className={`min-w-[48px] min-h-[48px] px-[14px] py-[10px] ${className}`}
    >
      <span className="block bg-black text-white font-blackletter text-[21px] leading-none px-2 pt-[3px] pb-1 whitespace-nowrap">
        Cart{totalQuantity > 0 ? ` ${totalQuantity}` : ""}
      </span>
    </button>
  );
}
