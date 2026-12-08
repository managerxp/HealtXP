import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

export default function DataTable({
  columns = [],
  rows = [],
  rowKey = (row, idx) => idx,
  loading = false,
  emptyMessage = "No records found.",
  page,
  totalPages,
  totalItems,
  pageSize,
  onPageChange,
  onRowClick,
}) {
  if (loading) {
    return (
      <div style={{ padding: "36px 16px", textAlign: "center", color: "#969696", fontSize: "13px" }}>
        Loading records...
      </div>
    );
  }

  if (!rows.length) {
    return (
      <div style={{ padding: "36px 16px", textAlign: "center", color: "#969696", fontSize: "13px" }}>
        {emptyMessage}
      </div>
    );
  }

  const start = page && pageSize ? (page - 1) * pageSize + 1 : 1;
  const end = page && pageSize && totalItems ? Math.min(page * pageSize, totalItems) : rows.length;

  return (
    <div>
      <div className="hxp-table-wrap">
        <table className="hxp-table">
          <thead>
            <tr>
              {columns.map((col) => (
                <th key={col.key} style={{ textAlign: col.align || "left", width: col.width }}>
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, idx) => (
              <tr
                key={rowKey(row, idx)}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                style={{ cursor: onRowClick ? "pointer" : "default" }}
              >
                {columns.map((col) => (
                  <td key={col.key} style={{ textAlign: col.align || "left" }}>
                    {col.render ? col.render(row) : row[col.key] ?? "—"}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && onPageChange && (
        <footer
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px",
            flexWrap: "wrap",
            paddingTop: "14px",
            marginTop: "8px",
            borderTop: "1px solid #EFEFEF",
            fontSize: "12.5px",
            color: "#969696",
          }}
        >
          <span>
            {totalItems ? `${start}–${end} of ${totalItems}` : `Page ${page} of ${totalPages}`}
          </span>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <button
              type="button"
              className="hxp-circle-btn is-white"
              style={{ width: "34px", height: "34px" }}
              disabled={page <= 1}
              onClick={() => onPageChange(page - 1)}
              aria-label="Previous page"
            >
              <ChevronLeft size={16} />
            </button>
            <span style={{ color: "#161616", fontWeight: 600 }}>
              {page} / {totalPages}
            </span>
            <button
              type="button"
              className="hxp-circle-btn is-white"
              style={{ width: "34px", height: "34px" }}
              disabled={page >= totalPages}
              onClick={() => onPageChange(page + 1)}
              aria-label="Next page"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </footer>
      )}
    </div>
  );
}
