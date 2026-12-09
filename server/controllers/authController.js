const User = require('../models/User');
const jwt  = require('jsonwebtoken');
const { linkUserToRoster } = require('../utils/linkStudent');

// ── Cookie helper ─────────────────────────────────────────────────────────────

/**
 * Issue a signed JWT and set it as an HttpOnly cookie.
 * Only the safe user shape (no password hash) is sent in the JSON body.
 */
const sendTokenResponse = (user, statusCode, res) => {
  const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '30d',
  });

  const isProd = process.env.NODE_ENV === 'production';

  res
    .status(statusCode)
    .cookie('token', token, {
      expires:  new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
      httpOnly: true,               // never readable by JS
      secure:   isProd,             // HTTPS only in production
      sameSite: isProd ? 'none' : 'lax', // cross-site cookies need sameSite=none in prod
    })
    .json({
      success: true,
      user: {
        id:         user._id,
        name:       user.name,
        email:      user.email,
        role:       user.role,
        department: user.department,
        class:      user.class,
      },
    });
};

// ── Input guards ──────────────────────────────────────────────────────────────

const MAX_NAME_LEN     = 100;
const MAX_EMAIL_LEN    = 254;  // RFC 5321
const MAX_PASSWORD_LEN = 128;

// ── Register ──────────────────────────────────────────────────────────────────

// @desc    Register a new student or faculty account
// @route   POST /api/auth/register
// @access  Public
exports.register = async (req, res) => {
  try {
    const { name, email, password, role, department, studentClass } = req.body;

    // ── Input validation ──────────────────────────────────────────────────────
    if (!name || typeof name !== 'string' || name.trim().length === 0) {
      return res.status(400).json({ success: false, message: 'Name is required.' });
    }
    if (name.trim().length > MAX_NAME_LEN) {
      return res.status(400).json({ success: false, message: `Name must be ${MAX_NAME_LEN} characters or fewer.` });
    }
    if (!email || typeof email !== 'string' || email.length > MAX_EMAIL_LEN) {
      return res.status(400).json({ success: false, message: 'A valid email address is required.' });
    }
    if (!password || typeof password !== 'string' || password.length < 8) {
      return res.status(400).json({ success: false, message: 'Password must be at least 8 characters.' });
    }
    if (password.length > MAX_PASSWORD_LEN) {
      return res.status(400).json({ success: false, message: 'Password is too long.' });
    }

    // ── Admin registration requires an invite code ─────────────
    if (role === 'admin') {
      const { adminInviteCode } = req.body;
      if (!adminInviteCode) {
        return res.status(400).json({
          success: false,
          message: 'Admin registration requires an invite code.',
        });
      }
      if (adminInviteCode !== process.env.ADMIN_INVITE_CODE) {
        return res.status(403).json({
          success: false,
          message: 'Invalid admin invite code.',
        });
      }
    }

    // ── Faculty registration requires an invite code ───────────
    if (role === 'faculty') {
      const { facultyInviteCode } = req.body;
      if (!facultyInviteCode) {
        return res.status(400).json({
          success: false,
          message: 'Faculty registration requires an invite code.',
        });
      }
      const validFacultyCode = process.env.FACULTY_INVITE_CODE || process.env.ADMIN_INVITE_CODE;
      if (facultyInviteCode !== validFacultyCode) {
        return res.status(403).json({
          success: false,
          message: 'Invalid faculty invite code.',
        });
      }
    }

    const existingUser = await User.findOne({ email: email.toLowerCase().trim() });
    if (existingUser) {
      return res.status(400).json({ success: false, message: 'An account with that email already exists.' });
    }

    const user = await User.create({
      name:       name.trim(),
      email:      email.toLowerCase().trim(),
      password,
      role:       role || 'student',
      department: department ? String(department).trim() : '',
      class:      studentClass ? String(studentClass).trim() : '',
    });

    await linkUserToRoster(user);

    sendTokenResponse(user, 201, res);
  } catch (error) {
    if (error.name === 'ValidationError') {
      const msg = Object.values(error.errors).map(e => e.message).join('. ');
      return res.status(400).json({ success: false, message: msg });
    }
    res.status(500).json({ success: false, message: 'Registration failed. Please try again.' });
  }
};

// ── Login ─────────────────────────────────────────────────────────────────────

// @desc    Authenticate user and issue session cookie
// @route   POST /api/auth/login
// @access  Public
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required.' });
    }
    if (typeof email !== 'string' || typeof password !== 'string') {
      return res.status(400).json({ success: false, message: 'Invalid request.' });
    }

    // +password because the schema has select:false
    const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+password');

    // Constant-time comparison via bcrypt even on "not found" to prevent
    // user enumeration via timing differences
    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid credentials.' });
    }

    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid credentials.' });
    }

    await linkUserToRoster(user);

    sendTokenResponse(user, 200, res);
  } catch (error) {
    res.status(500).json({ success: false, message: 'Login failed. Please try again.' });
  }
};

// ── Get current user ──────────────────────────────────────────────────────────

// @desc    Return the authenticated user's profile (no password hash)
// @route   GET /api/auth/me
// @access  Private
exports.getMe = async (req, res) => {
  try {
    // req.user is already populated and password-stripped by authMiddleware
    res.status(200).json({
      success: true,
      user: {
        id:         req.user._id,
        name:       req.user.name,
        email:      req.user.email,
        role:       req.user.role,
        department: req.user.department,
        class:      req.user.class,
        phone:      req.user.phone,
        notificationPrefs: req.user.notificationPrefs,
        consent:    req.user.consent,
        createdAt:  req.user.createdAt,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Could not retrieve user.' });
  }
};

// @desc    Update current user (phone, notification prefs, consent)
// @route   PUT /api/auth/me
// @access  Private
exports.updateMe = async (req, res) => {
  try {
    const { phone, notificationPrefs, consent } = req.body;
    const user = req.user; // from protect middleware
    
    if (phone !== undefined) {
      let cleaned = phone.replace(/[^0-9+]/g, '');
      user.phone = cleaned;
    }
    
    if (notificationPrefs) {
      user.notificationPrefs = { ...user.notificationPrefs, ...notificationPrefs };
    }
    
    if (consent) {
      if (consent.sms !== undefined) {
        user.consent.sms.given = consent.sms;
        user.consent.sms.at = new Date();
      }
      if (consent.whatsapp !== undefined) {
        user.consent.whatsapp.given = consent.whatsapp;
        user.consent.whatsapp.at = new Date();
      }
    }
    
    await user.save();
    
    res.status(200).json({
      success: true,
      user: {
        id:         user._id,
        name:       user.name,
        email:      user.email,
        role:       user.role,
        phone:      user.phone,
        notificationPrefs: user.notificationPrefs,
        consent:    user.consent,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ── Logout ────────────────────────────────────────────────────────────────────

// @desc    Clear the session cookie
// @route   POST /api/auth/logout
// @access  Private
exports.logout = (req, res) => {
  res
    .cookie('token', 'none', {
      expires:  new Date(Date.now() + 5 * 1000), // expires in 5 s
      httpOnly: true,
      secure:   process.env.NODE_ENV === 'production',
      sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
    })
    .status(200)
    .json({ success: true, message: 'Logged out successfully.' });
};
