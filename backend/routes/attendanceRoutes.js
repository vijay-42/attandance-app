const express = require('express');
const router = express.Router();
const {
  markAttendance, getAttendance, getAnalytics, getUserStats,
  getTodayContext, getLiveRoster, getHeatmap,
} = require('../controllers/attendanceController');

router.post('/', markAttendance);
router.get('/', getAttendance);
router.get('/analytics', getAnalytics);
router.get('/today-context', getTodayContext);
router.get('/live', getLiveRoster);
router.get('/heatmap', getHeatmap);
router.get('/stats/:userId', getUserStats);

module.exports = router;

