const mongoose = require('mongoose');
const User = require('../models/User');

// Standard department aliases for flexible matching (e.g., CSE <=> Computer Science and Engineering)
const DEPT_ALIASES = {
  'cse': [
    'computer science and engineering',
    'computer science & engineering',
    'computer science'
  ],
  'it': [
    'information technology'
  ],
  'ece': [
    'electronics and communication engineering',
    'electronics & communication engineering'
  ],
  'eee': [
    'electrical and electronics engineering',
    'electrical & electronics engineering'
  ],
  'mech': [
    'mechanical engineering'
  ],
  'civil': [
    'civil engineering'
  ],
  'aids': [
    'ai and data science',
    'artificial intelligence and data science',
    'ai & data science',
    'artificial intelligence & data science'
  ]
};

/**
 * Checks whether two department identifiers represent the same department.
 * - Trims whitespace
 * - Case-insensitive
 * - Handles known acronym aliases (e.g. CSE <=> Computer Science and Engineering)
 */
function departmentsMatch(deptA, deptB) {
  if (!deptA || !deptB) return false;
  const a = String(deptA).toLowerCase().trim();
  const b = String(deptB).toLowerCase().trim();

  if (a === b) return true;

  // Check aliases
  for (const [key, aliases] of Object.entries(DEPT_ALIASES)) {
    const group = [key, ...aliases];
    const aInGroup = group.some(item => item === a);
    const bInGroup = group.some(item => item === b);
    if (aInGroup && bInGroup) return true;
  }

  return false;
}

/**
 * Extracts a normalized department string from a string or object.
 */
function extractDepartmentString(dept) {
  if (!dept) return null;
  if (typeof dept === 'object') {
    const name = dept.name || dept.title || dept.code || dept.department;
    if (name) {
      const trimmed = String(name).trim();
      return trimmed.length > 0 ? trimmed : null;
    }
    return null;
  }
  const str = String(dept).trim();
  return str.length > 0 ? str : null;
}

/**
 * Resolves the faculty member's authoritative department.
 *
 * Requirements:
 *  - Retrieves the authoritative user record from DB using the authenticated user ID.
 *  - Resolves ObjectId references or populated objects if present.
 *  - Resolves through separate Faculty profile models if configured.
 *  - Falls back gracefully for plain user objects in memory (e.g. unit testing).
 *  - Never relies on client-supplied body department parameters.
 *
 * @param {string|mongoose.Types.ObjectId|Object} userOrId
 * @returns {Promise<string|null>} Authoritative trimmed department string, or null
 */
async function resolveFacultyDepartment(userOrId) {
  if (!userOrId) return null;

  let user = null;
  let userId = null;

  if (typeof userOrId === 'string' || userOrId instanceof mongoose.Types.ObjectId) {
    userId = userOrId;
  } else if (typeof userOrId === 'object') {
    userId = userOrId._id || userOrId.id;
    user = userOrId;
  }

  // Authoritatively re-fetch from database if ID is provided and DB is connected
  if (userId && mongoose.Types.ObjectId.isValid(userId) && mongoose.connection.readyState === 1) {
    try {
      const freshUser = await User.findById(userId).lean();
      if (freshUser) {
        user = freshUser;
      }
    } catch (err) {
      // Fall back to provided object on DB query error
    }
  }

  if (!user) return null;

  let dept = user.department;

  // If department is an ObjectId reference to a Department collection
  if (
    dept &&
    (dept instanceof mongoose.Types.ObjectId ||
      (typeof dept === 'string' && mongoose.Types.ObjectId.isValid(dept)))
  ) {
    if (mongoose.models.Department) {
      try {
        const deptDoc = await mongoose.models.Department.findById(dept).lean();
        if (deptDoc) {
          dept = deptDoc.name || deptDoc.title || deptDoc.code || deptDoc.department;
        }
      } catch (err) {
        // ignore
      }
    }
  }

  // If department is a populated object
  if (dept && typeof dept === 'object') {
    dept = dept.name || dept.title || dept.code || dept.department || '';
  }

  // If department is still not found, check if a separate Faculty profile model exists
  if ((!dept || String(dept).trim().length === 0) && userId && mongoose.models.Faculty) {
    try {
      const facultyDoc = await mongoose.models.Faculty.findOne({
        $or: [{ user: userId }, { userId }]
      }).lean();
      if (facultyDoc && facultyDoc.department) {
        let fDept = facultyDoc.department;
        if (typeof fDept === 'object') fDept = fDept.name || fDept.title || fDept.code || '';
        dept = fDept;
      }
    } catch (err) {
      // ignore
    }
  }

  return extractDepartmentString(dept);
}

/**
 * Pure synchronous resolver for in-memory objects (e.g. unit tests without DB)
 */
function resolveFacultyDepartmentSync(user) {
  if (!user) return null;
  return extractDepartmentString(user.department);
}

module.exports = {
  resolveFacultyDepartment,
  resolveFacultyDepartmentSync,
  departmentsMatch,
  extractDepartmentString
};
