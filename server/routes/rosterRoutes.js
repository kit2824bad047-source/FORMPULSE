const express = require('express');
const router = express.Router();
const multer = require('multer');

const {
  getRoster,
  createStudent,
  updateStudent,
  deleteStudent,
  getClasses,
  importPreview,
  importCommit,
  downloadTemplate,
  inviteToRegister
} = require('../controllers/rosterController');

const { protect, authorize } = require('../middleware/authMiddleware');
const { actionLimiter } = require('../middleware/rateLimiter');

const storage = multer.memoryStorage();
const upload = multer({ 
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: (req, file, cb) => {
    if (
      file.mimetype === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
      file.mimetype === 'text/csv' ||
      file.mimetype === 'application/csv' ||
      file.mimetype === 'application/vnd.ms-excel'
    ) {
      cb(null, true);
    } else {
      cb(new Error('Only .csv and .xlsx files are allowed!'), false);
    }
  }
});

router.use(protect);
router.use(authorize('admin', 'faculty'));

router.get('/classes', getClasses);
router.get('/template', downloadTemplate);

router.post('/import/preview', actionLimiter, upload.single('file'), importPreview);
router.post('/import/commit', express.json({ limit: '10mb' }), actionLimiter, importCommit);

router.post('/invite', actionLimiter, inviteToRegister);

router.route('/')
  .get(getRoster)
  .post(createStudent);

router.route('/:id')
  .put(updateStudent)
  .delete(deleteStudent);

module.exports = router;
