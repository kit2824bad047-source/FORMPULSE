const StudentRoster = require('../models/StudentRoster');
const User = require('../models/User');

/**
 * Resolves a student's email with the following priority:
 * 1. Valid Google Sheet email (sheetEmail)
 * 2. SUBMIVANTA registered student email (from Roster)
 * 3. SUBMIVANTA profile email (from User)
 * 
 * @param {string} sheetEmail - The email provided from the Google Sheet (can be null/empty)
 * @param {string} studentIdentifier - The student's unique identifier (e.g. register number)
 * @returns {Promise<string|null>} - The resolved valid email, or null if unavailable
 */
async function resolveStudentEmail(sheetEmail, studentIdentifier) {
  let resolvedEmail = sheetEmail;

  if (!resolvedEmail || typeof resolvedEmail !== 'string' || !resolvedEmail.includes('@')) {
    if (studentIdentifier) {
      // Try SUBMIVANTA Roster
      const rosterEntry = await StudentRoster.findOne({ registerNumber: studentIdentifier }).lean();
      if (rosterEntry && rosterEntry.email && rosterEntry.email.includes('@')) {
        resolvedEmail = rosterEntry.email;
      } else {
        // Try SUBMIVANTA User
        const userEntry = await User.findOne({ registerNumber: studentIdentifier }).lean();
        if (userEntry && userEntry.email && userEntry.email.includes('@')) {
          resolvedEmail = userEntry.email;
        }
      }
    }
  }

  if (!resolvedEmail || typeof resolvedEmail !== 'string' || !resolvedEmail.includes('@')) {
    return null;
  }

  return resolvedEmail;
}

module.exports = { resolveStudentEmail };
