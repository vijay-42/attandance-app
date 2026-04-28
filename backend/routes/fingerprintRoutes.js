const express = require('express');
const router = express.Router();
const {
  registerOptions,
  registerVerify,
  authOptions,
  authVerify,
} = require('../controllers/fingerprintController');

router.post('/register-options', registerOptions);
router.post('/register-verify', registerVerify);
router.post('/auth-options', authOptions);
router.post('/auth-verify', authVerify);

module.exports = router;
