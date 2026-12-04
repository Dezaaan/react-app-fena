import { Link } from "react-router-dom";

import { cn } from "@/shared/utils/cn";
import styles from "./Pagination.module.scss";

type CursorPaginationProps = {
  /** URL of the first page, where numbered pages start again. */
  firstHref: string;
  /** URL of the next page (a server cursor); null on the last page. */
  nextHref: string | null;
  /** Names the navigation landmark, e.g. "Projects pages". */
  label?: string;
};

/**
 * Links for a page reached by cursor: First page, Next. The server sends
 * no page number or total for these, and the back button returns to the
 * page before.
 */
export const CursorPagination = ({
  firstHref,
  nextHref,
  label = "Pagination",
}: CursorPaginationProps) => (
  <nav aria-label={label} className={styles.pagination}>
    <Link to={firstHref} className={styles.step}>
      First page
    </Link>

    {nextHref ? (
      <Link to={nextHref} className={styles.step}>
        Next
      </Link>
    ) : (
      <span className={cn(styles.step, styles.disabled)} aria-hidden="true">
        Next
      </span>
    )}
  </nav>
);
