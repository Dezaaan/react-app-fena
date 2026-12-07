import { getColumnLabel } from "@/shared/components/Table/helpers";
import type { TableFilterRowProps } from "@/shared/components/Table/types";
import styles from "./TableHeader.module.scss";

export const TableFilterRow = <T,>({
  columns,
  filters,
  onFilterChange,
  gridTemplateColumns,
}: TableFilterRowProps<T>) => {
  const handleFilterChange = (key: string, value: string) => {
    onFilterChange?.(key, value);
  };

  return (
    <div
      role="row"
      aria-rowindex={2}
      className={styles.filterRow}
      style={{ gridTemplateColumns }}
    >
      {columns.map((column) => {
        const label = getColumnLabel(column);
        const key = column.filterKey ?? column.id;
        const value = filters?.[key] ?? "";

        return (
          <div key={column.id} role="cell" className={styles.cell}>
            {column.filterOptions ? (
              <select
                aria-label={`Filter by ${label}`}
                value={value}
                onChange={(event) =>
                  handleFilterChange(key, event.target.value)
                }
              >
                <option value="">All</option>
                {column.filterOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            ) : (
              column.searchable && (
                <input
                  type="search"
                  // A placeholder disappears while typing and isn't a label.
                  aria-label={`Filter by ${label}`}
                  value={value}
                  onChange={(event) =>
                    handleFilterChange(key, event.target.value)
                  }
                  placeholder={`Search ${label}`}
                />
              )
            )}
          </div>
        );
      })}
    </div>
  );
};
