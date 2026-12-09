import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Inbox, Search } from 'lucide-react';
import './DataTable.css';

export const DataTable = ({
  columns,
  data,
  keyField = '_id',
  loading = false,
  emptyMessage = "No data found.",
  onRowClick,
  searchPlaceholder = "Search...",
  searchValue,
  onSearchChange,
  actions
}) => {
  return (
    <div className="ds-table-container">
      {/* Table Controls (Search / Filters / Custom Actions) */}
      {(onSearchChange || actions) && (
        <div className="ds-table-controls">
          {onSearchChange && (
            <div className="ds-table-search">
              <Search size={16} className="search-icon" />
              <input 
                type="text" 
                placeholder={searchPlaceholder} 
                value={searchValue || ''}
                onChange={(e) => onSearchChange(e.target.value)}
                className="search-input"
              />
            </div>
          )}
          <div className="ds-table-actions">
            {actions}
          </div>
        </div>
      )}

      <div className="ds-table-wrapper">
        <table className="ds-table">
          <thead>
            <tr>
              {columns.map((col, i) => (
                <th key={i} style={{ width: col.width, textAlign: col.align || 'left' }}>
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <AnimatePresence mode="popLayout">
              {loading ? (
                // Skeleton Loading
                Array.from({ length: 5 }).map((_, i) => (
                  <motion.tr key={`skeleton-${i}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                    {columns.map((col, j) => (
                      <td key={j} style={{ textAlign: col.align || 'left' }}>
                        <div className="skeleton-loader ds-table-skeleton" />
                      </td>
                    ))}
                  </motion.tr>
                ))
              ) : data.length === 0 ? (
                // Empty State
                <motion.tr initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  <td colSpan={columns.length}>
                    <div className="ds-table-empty">
                      <Inbox size={40} className="empty-icon" />
                      <p>{emptyMessage}</p>
                    </div>
                  </td>
                </motion.tr>
              ) : (
                // Data Rows
                data.map((row, i) => (
                  <motion.tr 
                    key={row[keyField] || i}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: -10 }}
                    transition={{ delay: i * 0.03 }}
                    className={onRowClick ? 'clickable-row' : ''}
                    role={onRowClick ? 'button' : undefined}
                    tabIndex={onRowClick ? 0 : undefined}
                    onClick={() => onRowClick && onRowClick(row)}
                    onKeyDown={(e) => {
                      if (onRowClick && (e.key === 'Enter' || e.key === ' ')) {
                        e.preventDefault();
                        onRowClick(row);
                      }
                    }}
                  >
                    {columns.map((col, j) => (
                      <td key={j} style={{ textAlign: col.align || 'left' }} data-label={col.header}>
                        {col.render ? col.render(row) : row[col.field]}
                      </td>
                    ))}
                  </motion.tr>
                ))
              )}
            </AnimatePresence>
          </tbody>
        </table>
      </div>
    </div>
  );
};
