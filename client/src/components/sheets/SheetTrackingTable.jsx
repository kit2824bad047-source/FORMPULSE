import React from 'react';
import { Card } from '../common/Card';
import { Search, X, ChevronLeft, ChevronRight, Send } from 'lucide-react';

const SheetTrackingTable = ({
  searchTerm,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  missingFieldFilter,
  onClearMissingFieldFilter,
  sortConfig,
  onSort,
  paginatedStudents = [],
  filteredStudentsCount = 0,
  currentPage,
  onPageChange,
  totalPages,
  itemsPerPage,
  onSelectStudent,
  onOpenReminderModal,
  sendingReminderStudentId,
}) => {
  const getStatusBadge = (status) => {
    switch (status) {
      case 'COMPLETE':
        return <span className="ds-badge ds-badge-success">Complete</span>;
      case 'PARTIAL':
        return <span className="ds-badge ds-badge-warning">Partial</span>;
      case 'NOT_STARTED':
        return <span className="ds-badge ds-badge-neutral">Not Started</span>;
      case 'INVALID':
        return <span className="ds-badge ds-badge-danger">Invalid</span>;
      default:
        return <span className="ds-badge ds-badge-neutral">{status}</span>;
    }
  };

  return (
    <>
      {/* ─── FILTER & SEARCH TOOLBAR ─── */}
      <Card padding="md" style={{ marginBottom: '1.25rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>

          {/* Search Input */}
          <div style={{ position: 'relative', minWidth: '260px', flex: 1 }}>
            <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--color-text-secondary)' }} />
            <input
              type="text"
              placeholder="Search by student name, ID, or email..."
              value={searchTerm}
              onChange={(e) => onSearchChange(e.target.value)}
              style={{
                width: '100%',
                padding: '0.55rem 1rem 0.55rem 2.3rem',
                borderRadius: '8px',
                border: '1px solid var(--color-border-subtle)',
                background: 'var(--color-bg-base)',
                color: 'var(--color-text-primary)',
                fontSize: '0.88rem',
                outline: 'none'
              }}
            />
          </div>

          {/* Status Pills */}
          <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
            {['ALL', 'COMPLETE', 'PARTIAL', 'NOT_STARTED', 'INVALID'].map(st => (
              <button
                key={st}
                onClick={() => onStatusFilterChange(st)}
                style={{
                  padding: '0.4rem 0.75rem',
                  borderRadius: '6px',
                  border: '1px solid',
                  borderColor: statusFilter === st ? '#3b82f6' : 'var(--color-border-subtle)',
                  background: statusFilter === st ? 'rgba(59, 130, 246, 0.15)' : 'transparent',
                  color: statusFilter === st ? '#3b82f6' : 'var(--color-text-secondary)',
                  fontSize: '0.8rem',
                  fontWeight: statusFilter === st ? 700 : 500,
                  cursor: 'pointer'
                }}
              >
                {st === 'ALL' ? 'All' : st.replace('_', ' ')}
              </button>
            ))}
          </div>

          {/* Active Missing Field Filter Chip */}
          {missingFieldFilter !== 'ALL' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.35rem 0.65rem', borderRadius: '6px', background: 'rgba(239, 68, 68, 0.12)', border: '1px solid rgba(239, 68, 68, 0.3)', color: '#ef4444', fontSize: '0.82rem' }}>
              <span>Missing: <strong>{missingFieldFilter.startsWith('Unnamed_Column_') ? '[blank]' : missingFieldFilter.split('__')[0]}</strong></span>
              <button
                onClick={onClearMissingFieldFilter}
                style={{ background: 'transparent', border: 'none', color: '#ef4444', cursor: 'pointer', padding: 0, display: 'flex' }}
              >
                <X size={14} />
              </button>
            </div>
          )}

        </div>
      </Card>

      {/* ─── STUDENT TRACKING TABLE ─── */}
      <Card padding="none" style={{ overflow: 'hidden', marginBottom: '2rem' }}>
        <div className="ds-table-wrapper">
          <table className="ds-table">
            <thead>
              <tr style={{ borderBottom: '1px solid var(--color-border-subtle)', background: 'var(--color-bg-base)', color: 'var(--color-text-secondary)', fontSize: '0.78rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                <th style={{ padding: '0.85rem 1.25rem', cursor: 'pointer' }} onClick={() => onSort('studentIdentifier')}>
                  Student ID {sortConfig.key === 'studentIdentifier' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
                </th>
                <th style={{ padding: '0.85rem 1rem', cursor: 'pointer' }} onClick={() => onSort('studentName')}>
                  Student Name {sortConfig.key === 'studentName' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
                </th>
                <th style={{ padding: '0.85rem 1rem' }}>Email</th>
                <th style={{ padding: '0.85rem 1rem', cursor: 'pointer' }} onClick={() => onSort('completionPercentage')}>
                  Completion {sortConfig.key === 'completionPercentage' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
                </th>
                <th style={{ padding: '0.85rem 1rem' }}>Status</th>
                <th style={{ padding: '0.85rem 1rem' }}>Reminder</th>
                <th style={{ padding: '0.85rem 1rem' }}>Missing Fields</th>
                <th style={{ padding: '0.85rem 1rem' }}>Last Synced</th>
                <th style={{ padding: '0.85rem 1.25rem', textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {paginatedStudents.length === 0 ? (
                <tr>
                  <td colSpan={9} style={{ textAlign: 'center', padding: '3rem', color: 'var(--color-text-secondary)' }}>
                    No student records match the selected filters.
                  </td>
                </tr>
              ) : (
                paginatedStudents.map((s) => (
                  <tr
                    key={s._id || s.studentIdentifier}
                    onClick={() => onSelectStudent(s)}
                    style={{
                      borderBottom: '1px solid var(--color-border-subtle)',
                      cursor: 'pointer',
                      transition: 'background 0.15s'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(255,255,255,0.02)'}
                    onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                  >
                    {/* ID */}
                    <td style={{ padding: '0.85rem 1.25rem', fontWeight: 700, color: 'var(--color-text-primary)' }}>
                      {s.studentIdentifier || <span style={{ color: '#ef4444' }}>INVALID</span>}
                    </td>

                    {/* Name */}
                    <td style={{ padding: '0.85rem 1rem', fontWeight: 600 }}>
                      {s.studentName || '—'}
                    </td>

                    {/* Email */}
                    <td style={{ padding: '0.85rem 1rem', color: 'var(--color-text-secondary)' }}>
                      {s.studentEmail || '—'}
                    </td>

                    {/* Completion % with Mini Bar */}
                    <td style={{ padding: '0.85rem 1rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <span style={{ fontWeight: 700, minWidth: '34px' }}>{s.completionPercentage}%</span>
                        <div style={{ width: '60px', height: '6px', background: 'rgba(255,255,255,0.08)', borderRadius: '3px', overflow: 'hidden' }}>
                          <div
                            style={{
                              height: '100%',
                              width: `${s.completionPercentage}%`,
                              background: s.completionPercentage === 100 ? '#10b981' : (s.completionPercentage >= 50 ? '#3b82f6' : '#f59e0b')
                            }}
                          />
                        </div>
                      </div>
                    </td>

                    {/* Status Badge */}
                    <td style={{ padding: '0.85rem 1rem' }}>
                      {getStatusBadge(s.status)}
                    </td>

                    {/* Reminder Milestone Status */}
                    <td style={{ padding: '0.85rem 1rem' }}>
                      {s.reminderMilestoneStatus ? (
                        <span style={{
                          fontSize: '0.75rem',
                          padding: '0.2rem 0.5rem',
                          borderRadius: '4px',
                          background: s.reminderMilestoneStatus.status === 'sent' ? 'rgba(16, 185, 129, 0.15)' : (s.reminderMilestoneStatus.status === 'failed' ? 'rgba(239, 68, 68, 0.15)' : 'rgba(107, 114, 128, 0.15)'),
                          color: s.reminderMilestoneStatus.status === 'sent' ? '#10b981' : (s.reminderMilestoneStatus.status === 'failed' ? '#f87171' : 'var(--color-text-secondary)'),
                          border: `1px solid ${s.reminderMilestoneStatus.status === 'sent' ? 'rgba(16, 185, 129, 0.3)' : (s.reminderMilestoneStatus.status === 'failed' ? 'rgba(239, 68, 68, 0.3)' : 'rgba(107, 114, 128, 0.3)')}`,
                          fontWeight: 600
                        }}>
                          {s.reminderMilestoneStatus.milestoneType || 'INITIAL'}: {s.reminderMilestoneStatus.status}
                        </span>
                      ) : (
                        <span style={{ color: 'var(--color-text-secondary)', fontSize: '0.8rem' }}>—</span>
                      )}
                    </td>

                    {/* Missing Fields Badges */}
                    <td style={{ padding: '0.85rem 1rem' }}>
                      {s.missingFields && s.missingFields.length > 0 ? (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', maxWidth: '280px' }}>
                          {s.missingFields.slice(0, 3).map(f => (
                            <span key={f} style={{ padding: '0.15rem 0.45rem', borderRadius: '4px', background: 'rgba(239, 68, 68, 0.1)', color: '#f87171', fontSize: '0.75rem', border: '1px solid rgba(239, 68, 68, 0.25)' }}>
                              {f.startsWith('Unnamed_Column_') ? '[blank]' : f.split('__')[0]}
                            </span>
                          ))}
                          {s.missingFields.length > 3 && (
                            <span style={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)', alignSelf: 'center' }}>
                              +{s.missingFields.length - 3} more
                            </span>
                          )}
                        </div>
                      ) : (
                        <span style={{ color: '#10b981', fontSize: '0.85rem' }}>—</span>
                      )}
                    </td>

                    {/* Last Synced */}
                    <td style={{ padding: '0.85rem 1rem', color: 'var(--color-text-secondary)', fontSize: '0.82rem' }}>
                      {s.lastSyncedAt ? new Date(s.lastSyncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Recently'}
                    </td>

                    {/* Actions */}
                    <td style={{ padding: '0.85rem 1.25rem', textAlign: 'right' }} onClick={(e) => e.stopPropagation()}>
                      {s.status !== 'COMPLETE' && s.status !== 'INVALID' && (
                        <button
                          className="ds-btn ds-btn-secondary"
                          onClick={() => onOpenReminderModal(s)}
                          disabled={sendingReminderStudentId === (s.studentIdentifier || s.id)}
                          style={{
                            padding: '0.3rem 0.6rem',
                            fontSize: '0.8rem',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.35rem',
                            borderColor: !s.studentEmail ? 'rgba(245, 158, 11, 0.4)' : undefined,
                            color: !s.studentEmail ? '#f59e0b' : undefined
                          }}
                          title={!s.studentEmail ? 'Email missing from sheet — SUBMIVANTA will search student profile' : 'Send reminder email'}
                        >
                          <Send size={12} />
                          <span>{sendingReminderStudentId === (s.studentIdentifier || s.id) ? 'Sending...' : 'Remind'}</span>
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Controls */}
        {totalPages > 1 && (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.85rem 1.25rem', borderTop: '1px solid var(--color-border-subtle)', fontSize: '0.85rem', color: 'var(--color-text-secondary)' }}>
            <span>Showing {((currentPage - 1) * itemsPerPage) + 1} to {Math.min(currentPage * itemsPerPage, filteredStudentsCount)} of {filteredStudentsCount} students</span>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button
                className="ds-btn ds-btn-secondary"
                disabled={currentPage === 1}
                onClick={() => onPageChange(currentPage - 1)}
                style={{ padding: '0.35rem 0.6rem' }}
              >
                <ChevronLeft size={16} />
              </button>
              <button
                className="ds-btn ds-btn-secondary"
                disabled={currentPage === totalPages}
                onClick={() => onPageChange(currentPage + 1)}
                style={{ padding: '0.35rem 0.6rem' }}
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        )}
      </Card>
    </>
  );
};

export default SheetTrackingTable;
