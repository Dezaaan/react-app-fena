import { NavLink } from "react-router-dom";

import { ROUTES } from "@/app/router/routes";
import { useAppSelector } from "@/app/store/hooks";
import { selectCartCount } from "@/features/cart/cartSlice";
import { cn } from "@/shared/utils/cn";
import styles from "./CartButton.module.scss";

/** Past this the badge says "99+", so it stays round. */
const BADGE_MAX = 99;

const cartLabel = (count: number) => {
  if (count === 0) return "Cart, empty";
  return `Cart, ${count} ${count === 1 ? "item" : "items"}`;
};

/** Opens the cart; the badge counts the units in it. For the header. */
export const CartButton = () => {
  const count = useAppSelector(selectCartCount);

  return (
    <NavLink
      to={ROUTES.CART}
      aria-label={cartLabel(count)}
      className={({ isActive }) =>
        cn(styles.cartButton, isActive && styles.active)
      }
    >
      <svg
        className={styles.icon}
        viewBox="0 0 24 24"
        aria-hidden="true"
        focusable="false"
      >
        <path d="M3 4h2.2l2.3 11h10.8l2.2-8H7" />
        <circle cx="9.5" cy="19.5" r="1.5" />
        <circle cx="17" cy="19.5" r="1.5" />
      </svg>

      {count > 0 && (
        <span className={styles.badge} aria-hidden="true">
          {count > BADGE_MAX ? `${BADGE_MAX}+` : count}
        </span>
      )}
    </NavLink>
  );
};
