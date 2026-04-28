const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const {
  register, getUsers, getUsersWithDescriptors, getDepartments,
  updateUser, deleteUser, deleteFingerprint, bulkImport,
} = require('../controllers/userController');

const uploadsDir = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadsDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname) || '.jpg';
    cb(null, `face-${Date.now()}${ext}`);
  },
});
const upload = multer({ storage, limits: { fileSize: 10 * 1024 * 1024 } });

router.post('/register', upload.single('photo'), register);
router.post('/bulk-import', bulkImport);
router.get('/', getUsers);
router.get('/descriptors', getUsersWithDescriptors);
router.get('/departments', getDepartments);
router.put('/:id', updateUser);
router.delete('/:id/fingerprint', deleteFingerprint);
router.delete('/:id', deleteUser);

module.exports = router;
