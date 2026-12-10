import type { ReactNode } from "react";
import clsx from "clsx";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";

export interface Column<T> {
  key: string;
  header: ReactNode;
  cell: (row: T) => ReactNode;
  align?: "left" | "right";
  sortable?: boolean;
  className?: string; // extra classes for every cell in this column
}

export interface TableSort {
  key: string;
  dir: "asc" | "desc";
}

interface Props<T> {
  caption: string; // read by screen readers only
  rows: T[];
  rowKey: (row: T) => string;
  columns: Column<T>[];
  minWidth?: number; // below this width the table scrolls sideways instead of squishing
  sort?: TableSort;
  onSort?: (key: string) => void;
}

export default function DataTable<T>({
  caption,
  rows,
  rowKey,
  columns,
  minWidth = 560,
  sort,
  onSort,
}: Props<T>) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-sm" style={{ minWidth }}>
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-canvas text-left text-xs text-muted">
            {columns.map((col) => {
              const dir = sort && sort.key === col.key ? sort.dir : undefined;
              const sortable = Boolean(col.sortable && onSort);
              return (
                <th
                  key={col.key}
                  scope="col"
                  aria-sort={
                    sortable
                      ? dir === "desc"
                        ? "descending"
                        : dir === "asc"
                          ? "ascending"
                          : "none"
                      : undefined
                  }
                  className={clsx(
                    "pr-3 pb-3 font-medium last:pr-0",
                    col.align === "right" && "text-right",
                  )}
                >
                  {sortable ? (
                    <button
                      type="button"
                      onClick={() => onSort?.(col.key)}
                      className={clsx(
                        "inline-flex items-center gap-1 rounded hover:text-ink [&_*]:cursor-pointer",
                        dir && "text-ink",
                      )}
                    >
                      {col.header}
                      {dir === "desc" ? (
                        <ArrowDown className="h-3 w-3" />
                      ) : dir === "asc" ? (
                        <ArrowUp className="h-3 w-3" />
                      ) : (
                        <ArrowUpDown className="h-3 w-3 opacity-50" />
                      )}
                    </button>
                  ) : (
                    col.header
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={rowKey(row)}
              className="border-b border-canvas/60 last:border-0 hover:bg-canvas/50"
            >
              {columns.map((col) => (
                <td
                  key={col.key}
                  className={clsx(
                    "py-3 pr-3 last:pr-0",
                    col.align === "right" && "text-right",
                    col.className,
                  )}
                >
                  {col.cell(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
