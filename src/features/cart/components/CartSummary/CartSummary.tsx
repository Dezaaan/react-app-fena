import { useId } from "react";

import { subtotal, type Subtotal } from "@/features/cart/helpers/cartTotals";
import type { CartItem } from "@/features/cart/types";
import { formatMoney, type Currency } from "@/shared/utils/formatMoney";
import styles from "./CartSummary.module.scss";

const CURRENCIES: Currency[] = ["GBP", "EUR"];

/** "Desk Lamp isn't sold in GBP", "Desk Lamp and Sofa aren't …", "3 products aren't …". */
const notSoldReason = (
  { notSold }: Extract<Subtotal, { available: false }>,
  currency: Currency,
) => {
  if (notSold.length === 1) {
    return `${notSold[0].name} isn't sold in ${currency}`;
  }
  if (notSold.length === 2) {
    return `${notSold[0].name} and ${notSold[1].name} aren't sold in ${currency}`;
  }
  return `${notSold.length} products aren't sold in ${currency}`;
};

/**
 * Item count and subtotal in each currency. The order is charged in the
 * customer's currency, known only once the order is created, so both are
 * shown; a currency some products aren't sold in says which ones.
 */
export const CartSummary = ({ items }: { items: CartItem[] }) => {
  const headingId = useId();
  const count = items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <section aria-labelledby={headingId} className={styles.summary}>
      <h2 id={headingId} className={styles.heading}>
        Summary
      </h2>

      <dl className={styles.rows}>
        <div className={styles.row}>
          <dt>Items</dt>
          <dd>{count}</dd>
        </div>

        {CURRENCIES.map((currency) => {
          const total = subtotal(items, currency);

          return (
            <div key={currency} className={styles.row}>
              <dt>Subtotal ({currency})</dt>
              <dd>
                {total.available ? (
                  formatMoney(total.amountMinor, currency)
                ) : (
                  <span className={styles.unavailable}>
                    Not available
                    <span className={styles.reason}>
                      {notSoldReason(total, currency)}
                    </span>
                  </span>
                )}
              </dd>
            </div>
          );
        })}
      </dl>

      <p className={styles.note}>
        Prices exclude VAT. The order is charged in the customer's currency; VAT
        and any discount coupon are added when the order is created.
      </p>
    </section>
  );
};
