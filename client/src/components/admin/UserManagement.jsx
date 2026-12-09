import React, { useState, useEffect, useCallback } from 'react';
import { fetchUsers as apiFetchUsers, deleteUser, updateUser, createUser } from '../../services/adminService';
import { DataTable } from '../common/DataTable';
import { Button } from '../common/Button';
import { ConfirmModal } from '../common/ConfirmModal';
import UserEditModal from './UserEditModal';
import UserCreateModal from './UserCreateModal';
import { Trash2, UserPlus, Shield, GraduationCap, Users, Pencil } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const UserManagement = () => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  // Pagination & Search
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  
  const [feedback, setFeedback] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [userToDelete, setUserToDelete] = useState(null);
  const [userToEdit, setUserToEdit] = useState(null);
  const [showCreateModal, setShowCreateModal] = useState(false);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetchUsers(page, 10, search);
      if (res.success) {
        setUsers(res.data);
        setTotalPages(res.pagination.pages);
      }
    } catch (err) {
      setError(err.message || 'Failed to fetch users');
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  useEffect(() => {
    // Add small debounce for search
    const timer = setTimeout(() => {
      fetchUsers();
    }, 300);
    return () => clearTimeout(timer);
  }, [fetchUsers]);

  const showFeedback = (type, message) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 4000);
  };

  const handleSaveEdit = async (id, formData) => {
    const res = await updateUser(id, formData);
    if (res && res.success) {
      showFeedback('success', 'User updated successfully');
      fetchUsers();
    } else {
      throw new Error((res && res.message) || 'Failed to update user');
    }
  };

  const handleSaveCreate = async (formData) => {
    const res = await createUser(formData);
    if (res && res.success) {
      showFeedback('success', 'User created successfully');
      fetchUsers();
    } else {
      throw new Error((res && res.message) || 'Failed to create user');
    }
  };

  const handleDelete = async () => {
    if (!userToDelete) return;
    setIsDeleting(true);
    try {
      const res = await deleteUser(userToDelete._id);
      if (res.success) {
        showFeedback('success', 'User deleted successfully');
        if (users.length === 1 && page > 1) setPage(p => p - 1);
        else fetchUsers();
      }
    } catch (err) {
      showFeedback('error', err.message || 'Failed to delete user');
    } finally {
      setIsDeleting(false);
      setUserToDelete(null);
    }
  };

  const columns = [
    {
      header: 'User',
      field: 'name',
      render: (row) => (
        <div className="td-profile">
          <div className="td-avatar">
            {row.name.charAt(0).toUpperCase()}
          </div>
          <div className="td-profile-text">
            <span className="td-profile-name">{row.name}</span>
            <span className="td-profile-sub">{row.email}</span>
          </div>
        </div>
      )
    },
    {
      header: 'Role',
      field: 'role',
      render: (row) => {
        const icons = { admin: <Shield size={14}/>, faculty: <Users size={14}/>, student: <GraduationCap size={14}/> };
        const colors = { admin: 'ds-badge-error', faculty: 'ds-badge-warning', student: 'ds-badge-success' };
        return (
          <span className={`ds-badge ${colors[row.role]}`} style={{ display: 'inline-flex', gap: '0.4rem' }}>
            {icons[row.role]} {row.role}
          </span>
        );
      }
    },
    {
      header: 'Department / Class',
      field: 'department',
      render: (row) => (
        <div>
          {row.role === 'admin' ? <span style={{ color: 'var(--color-text-muted)' }}>—</span> : (
            <>
              <div style={{ fontWeight: 500 }}>{row.department || 'N/A'}</div>
              {row.role === 'student' && <div style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>Class: {row.class || 'N/A'}</div>}
            </>
          )}
        </div>
      )
    },
    {
      header: 'Joined',
      field: 'createdAt',
      render: (row) => new Date(row.createdAt).toLocaleDateString()
    },
    {
      header: 'Actions',
      field: 'actions',
      align: 'right',
      render: (row) => (
        <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
          <Button variant="outline" size="sm" onClick={() => setUserToEdit(row)} style={{ padding: '0.4rem' }} title="Edit user">
            <Pencil size={16} />
          </Button>
          <Button variant="outline" size="sm" onClick={() => setUserToDelete(row)} style={{ padding: '0.4rem' }} title="Delete user">
            <Trash2 size={16} style={{ color: 'var(--color-error-text)' }} />
          </Button>
        </div>
      )
    }
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', height: '100%' }}>
      <AnimatePresence>
        {feedback && (
          <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className={`ds-alert ds-alert-${feedback.type}`}>
            {feedback.message}
          </motion.div>
        )}
      </AnimatePresence>

      <DataTable 
        columns={columns}
        data={users}
        loading={loading}
        searchPlaceholder="Search users by name or email..."
        searchValue={search}
        onSearchChange={(val) => { setSearch(val); setPage(1); }}
        actions={
          <Button variant="primary" onClick={() => setShowCreateModal(true)}>
            <UserPlus size={16} style={{ marginRight: '0.5rem' }} /> Add User
          </Button>
        }
      />

      {/* Pagination Controls */}
      {totalPages > 1 && (
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '1rem', marginTop: '1rem' }}>
          <Button variant="outline" size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1 || loading}>
            Previous
          </Button>
          <span style={{ fontSize: '0.9rem', color: 'var(--color-text-secondary)' }}>
            Page {page} of {totalPages}
          </span>
          <Button variant="outline" size="sm" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages || loading}>
            Next
          </Button>
        </div>
      )}

      {userToEdit && (
        <UserEditModal
          user={userToEdit}
          onClose={() => setUserToEdit(null)}
          onSave={handleSaveEdit}
        />
      )}

      <ConfirmModal 
        isOpen={!!userToDelete}
        title="Delete User"
        message={`Are you sure you want to delete ${userToDelete?.name}? This action cannot be undone and will permanently remove their data.`}
        confirmText="Delete User"
        isDanger={true}
        onConfirm={handleDelete}
        onCancel={() => setUserToDelete(null)}
        isLoading={isDeleting}
      />

      {showCreateModal && (
        <UserCreateModal
          onClose={() => setShowCreateModal(false)}
          onSave={handleSaveCreate}
        />
      )}

    </div>
  );
};

export default UserManagement;
