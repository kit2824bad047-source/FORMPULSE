'use strict';

const mongoose = require('mongoose');
const User     = require('../models/User');

// Allowed role values — used for query-param and body validation
const VALID_ROLES = ['admin', 'faculty', 'student'];

/**
 * Escape a string so it is safe to use inside a MongoDB $regex operator.
 * Without this, user-supplied characters like ()+*?^$ can trigger catastrophic
 * backtracking (ReDoS) or change the meaning of the pattern.
 */
function escapeRegex(str) {
  // Escape all special regex metacharacters
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// @desc    Get dashboard stats
// @route   GET /api/admin/dashboard-stats
// @access  Private/Admin
exports.getDashboardStats = async (req, res) => {
  try {
    const [totalUsers, totalStudents, totalFaculty, totalAdmins] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ role: 'student' }),
      User.countDocuments({ role: 'faculty' }),
      User.countDocuments({ role: 'admin' }),
    ]);

    res.status(200).json({
      success: true,
      data: { totalUsers, totalStudents, totalFaculty, totalAdmins },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Could not retrieve stats.' });
  }
};

// @desc    Get all users with pagination, search, and filtering
// @route   GET /api/admin/users?search=&role=&page=&limit=
// @access  Private/Admin
exports.getUsers = async (req, res) => {
  try {
    const page  = Math.max(1, parseInt(req.query.page,  10) || 1);
    const limit = Math.min(100, parseInt(req.query.limit, 10) || 10);
    const skip  = (page - 1) * limit;

    const query = {};

    // ── Search: escape input before embedding in $regex to prevent ReDoS ─────
    if (req.query.search && typeof req.query.search === 'string') {
      const safeSearch = escapeRegex(req.query.search.trim().slice(0, 100));
      if (safeSearch) {
        query.$or = [
          { name:  { $regex: safeSearch, $options: 'i' } },
          { email: { $regex: safeSearch, $options: 'i' } },
        ];
      }
    }

    // ── Role filter: validate against enum before using in query ──────────────
    // Without this check, ?role[$ne]=admin would pass a MongoDB operator object
    // into the query, turning a filter into an injection.
    if (req.query.role !== undefined) {
      if (typeof req.query.role !== 'string' || !VALID_ROLES.includes(req.query.role)) {
        return res.status(400).json({
          success: false,
          message: `Invalid role filter. Allowed values: ${VALID_ROLES.join(', ')}`,
        });
      }
      query.role = req.query.role;
    }

    const [total, users] = await Promise.all([
      User.countDocuments(query),
      User.find(query).skip(skip).limit(limit).sort({ createdAt: -1 }),
    ]);

    res.status(200).json({
      success: true,
      data: users,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Could not retrieve users.' });
  }
};

// @desc    Get a single user by ID
// @route   GET /api/admin/users/:id
// @access  Private/Admin
exports.getUserById = async (req, res) => {
  try {
    // Validate ObjectId before hitting the DB
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid user ID.' });
    }

    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    res.status(200).json({ success: true, data: user });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Could not retrieve user.' });
  }
};

// @desc    Update user name and/or role
// @route   PATCH /api/admin/users/:id
// @access  Private/Admin
exports.updateUser = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid user ID.' });
    }

    const { name, role, department } = req.body;

    // ── Validate role value against enum ──────────────────────────────────────
    if (role !== undefined) {
      if (typeof role !== 'string' || !VALID_ROLES.includes(role)) {
        return res.status(400).json({
          success: false,
          message: `Invalid role. Allowed values: ${VALID_ROLES.join(', ')}`,
        });
      }
    }

    // ── Validate name length ──────────────────────────────────────────────────
    if (name !== undefined) {
      if (typeof name !== 'string' || name.trim().length === 0) {
        return res.status(400).json({ success: false, message: 'Name cannot be empty.' });
      }
      if (name.trim().length > 100) {
        return res.status(400).json({ success: false, message: 'Name must be 100 characters or fewer.' });
      }
    }

    const userToUpdate = await User.findById(req.params.id);
    if (!userToUpdate) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    const finalRole = role !== undefined ? role : userToUpdate.role;
    const finalDept = department !== undefined ? department.trim() : (userToUpdate.department || '');

    if (finalRole === 'faculty' && finalDept === '') {
      return res.status(400).json({ success: false, message: 'Department is required for faculty accounts.' });
    }

    // ── Prevent admin from modifying their own role via this endpoint ─────────
    // Self-role changes must go through a dedicated flow (not implemented yet),
    // to prevent an admin from accidentally demoting themselves via the users list.
    if (
      userToUpdate._id.toString() === req.user.id.toString() &&
      role !== undefined &&
      role !== req.user.role
    ) {
      return res.status(400).json({
        success: false,
        message: 'You cannot change your own role. Contact another admin.',
      });
    }

    // ── Prevent demoting the last active admin ────────────────────────────────
    if (userToUpdate.role === 'admin' && role !== undefined && role !== 'admin') {
      const adminCount = await User.countDocuments({ role: 'admin' });
      if (adminCount <= 1) {
        return res.status(400).json({
          success: false,
          message: 'Cannot demote the last active admin.',
        });
      }
    }

    // Only update whitelisted fields — email and password are intentionally excluded
    // to prevent admin-level account takeover via this endpoint.
    if (name !== undefined) userToUpdate.name = name.trim();
    if (role !== undefined) userToUpdate.role = role;
    if (department !== undefined) {
      if (typeof department !== 'string') {
        return res.status(400).json({ success: false, message: 'Department must be a string.' });
      }
      userToUpdate.department = department.trim();
    }

    const updatedUser = await userToUpdate.save();

    res.status(200).json({ success: true, data: updatedUser });
  } catch (error) {
    if (error.name === 'ValidationError') {
      return res.status(400).json({ success: false, message: error.message });
    }
    res.status(500).json({ success: false, message: 'Could not update user.' });
  }
};

// @desc    Delete a user
// @route   DELETE /api/admin/users/:id
// @access  Private/Admin
exports.deleteUser = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid user ID.' });
    }

    const userToDelete = await User.findById(req.params.id);
    if (!userToDelete) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    // Prevent deleting the currently logged-in admin
    if (userToDelete._id.toString() === req.user.id.toString()) {
      return res.status(400).json({ success: false, message: 'You cannot delete your own account.' });
    }

    // Prevent deleting the last active admin
    if (userToDelete.role === 'admin') {
      const adminCount = await User.countDocuments({ role: 'admin' });
      if (adminCount <= 1) {
        return res.status(400).json({
          success: false,
          message: 'Cannot delete the last active admin.',
        });
      }
    }

    await userToDelete.deleteOne();

    res.status(200).json({ success: true, message: 'User deleted successfully.' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Could not delete user.' });
  }
};

// @desc    Create a new user (admin only)
// @route   POST /api/admin/users
// @access  Private/Admin
exports.createUser = async (req, res) => {
  try {
    const { name, email, password, role, department } = req.body;

    // validation
    if (!name || typeof name !== 'string' || name.trim().length === 0) {
      return res.status(400).json({ success: false, message: 'Name is required.' });
    }
    if (!email || typeof email !== 'string') {
      return res.status(400).json({ success: false, message: 'Email is required.' });
    }
    if (!password || typeof password !== 'string' || password.length < 6) {
      return res.status(400).json({ success: false, message: 'Password must be at least 6 characters.' });
    }
    if (role !== undefined && (!VALID_ROLES.includes(role) || typeof role !== 'string')) {
      return res.status(400).json({ success: false, message: `Invalid role. Allowed values: ${VALID_ROLES.join(', ')}` });
    }
    
    if (role === 'faculty' && (!department || department.trim() === '')) {
      return res.status(400).json({ success: false, message: 'Department is required for faculty accounts.' });
    }

    const existingUser = await User.findOne({ email: email.toLowerCase().trim() });
    if (existingUser) {
      return res.status(400).json({ success: false, message: 'An account with that email already exists.' });
    }

    const user = await User.create({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      password,
      role: role || 'student',
      department: department ? String(department).trim() : '',
    });

    res.status(201).json({ success: true, data: user });
  } catch (error) {
    if (error.name === 'ValidationError') {
      const msg = Object.values(error.errors).map(e => e.message).join('. ');
      return res.status(400).json({ success: false, message: msg });
    }
    res.status(500).json({ success: false, message: 'Could not create user.' });
  }
};

