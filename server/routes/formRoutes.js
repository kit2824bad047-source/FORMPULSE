const express = require('express');
const {
  getFacultyStats,
  createForm,
  getForms,
  getForm,
  updateForm,
  publishForm,
  closeForm,
  deleteForm,
  getFormPrefill,
} = require('../controllers/formController');

const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect);

// Student accessible route
router.get('/:id/prefill', getFormPrefill);

// All routes below require faculty role
router.use(authorize('faculty'));

router.get('/stats', getFacultyStats);
router.route('/').get(getForms).post(createForm);
router.route('/:id').get(getForm).patch(updateForm).delete(deleteForm);
router.patch('/:id/publish', publishForm);
router.patch('/:id/close', closeForm);

module.exports = router;
