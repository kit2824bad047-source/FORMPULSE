const StudentRoster = require('../models/StudentRoster');
const User = require('../models/User');

/**
 * Automatically link a User to a StudentRoster entry if matching.
 * Tries matching by studentId (mapped to registerNumber) or email.
 * Copies roster details (department, year, section, batch) to User if they don't exist.
 */
const linkUserToRoster = async (user) => {
  if (user.role !== 'student') return;

  try {
    const conditions = [];
    if (user.studentId) {
      conditions.push({ registerNumber: user.studentId.toUpperCase() });
    }
    if (user.email) {
      conditions.push({ email: user.email.toLowerCase() });
    }

    if (conditions.length === 0) return;

    // Find a roster entry that either matches registerNumber or email, and isn't linked yet
    const roster = await StudentRoster.findOne({
      $or: conditions,
      linkedUser: null
    });

    if (roster) {
      roster.linkedUser = user._id;
      await roster.save();

      let needsUpdate = false;
      if (!user.studentId && roster.registerNumber) {
        user.studentId = roster.registerNumber;
        needsUpdate = true;
      }
      if (!user.department && roster.department) {
        user.department = roster.department;
        needsUpdate = true;
      }
      if (!user.year && roster.year) {
        user.year = roster.year;
        needsUpdate = true;
      }
      if (!user.section && roster.section) {
        user.section = roster.section;
        needsUpdate = true;
      }
      if (!user.batch && roster.batch) {
        user.batch = roster.batch;
        needsUpdate = true;
      }
      if (!user.class && roster.year && roster.section) {
        user.class = `${roster.year}-${roster.section}`;
        needsUpdate = true;
      }

      if (needsUpdate) {
        await user.save({ validateBeforeSave: false });
      }
    }
  } catch (error) {
    console.error('Error linking user to roster:', error);
  }
};

module.exports = { linkUserToRoster };
