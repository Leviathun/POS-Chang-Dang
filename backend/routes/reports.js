const express = require('express');
const router = express.Router();
const { attachUser, requireAuth, requireAdmin } = require('../middleware/auth');
const reportsService = require('../services/reports');
const { getPublicBaseUrl } = require('./images');

function getThailandDate() {
  return new Date(Date.now() + 7 * 60 * 60 * 1000);
}

// ใช้ middleware ตรวจสอบผู้ใช้ทุก route
router.use(attachUser);

// Helper to get branch filter (isolating by user branch by default, only admin can switch branch)
function getBranchFilter(req) {
  let branchId = req.user ? req.user.branch_id : null;
  if (req.query.branch_id !== undefined) {
    if (req.user && req.user.role === 'admin') {
      const qVal = req.query.branch_id;
      if (qVal === 'all' || qVal === 'null' || qVal === 'undefined' || qVal === '') {
        branchId = null;
      } else {
        const parsed = Number(qVal);
        branchId = isNaN(parsed) ? null : parsed;
      }
    }
  }
  return branchId;
}

// ─── GET /daily — รายงานยอดขายรายวัน ────────────────────
router.get('/daily', requireAuth, async (req, res) => {
  try {
    // ค่าเริ่มต้น = วันนี้
    let date = req.query.date;
    if (!date) {
      const today = getThailandDate();
      date = today.getUTCFullYear() + '-' +
        String(today.getUTCMonth() + 1).padStart(2, '0') + '-' +
        String(today.getUTCDate()).padStart(2, '0');
    }

    const branchId = getBranchFilter(req);
    const report = await reportsService.getDailyReport(date, branchId);

    res.json({
      success: true,
      data: report
    });
  } catch (error) {
    console.error('❌ Daily report error:', error.message);
    res.status(500).json({
      success: false,
      error: 'เกิดข้อผิดพลาดในการสร้างรายงานรายวัน'
    });
  }
});

// ─── GET /monthly — รายงานยอดขายรายเดือน ────────────────
router.get('/monthly', requireAuth, async (req, res) => {
  try {
    // ค่าเริ่มต้น = เดือนนี้
    let month = req.query.month;
    if (!month) {
      const today = getThailandDate();
      month = today.getUTCFullYear() + '-' +
        String(today.getUTCMonth() + 1).padStart(2, '0');
    }

    const branchId = getBranchFilter(req);
    const report = await reportsService.getMonthlyReport(month, branchId);

    res.json({
      success: true,
      data: report
    });
  } catch (error) {
    console.error('❌ Monthly report error:', error.message);
    res.status(500).json({
      success: false,
      error: 'เกิดข้อผิดพลาดในการสร้างรายงานรายเดือน'
    });
  }
});

// ─── GET /yearly — รายงานยอดขายรายปี ──────────────────
router.get('/yearly', requireAuth, async (req, res) => {
  try {
    let year = req.query.year;
    if (!year) {
      const today = getThailandDate();
      year = String(today.getUTCFullYear());
    }

    const branchId = getBranchFilter(req);
    const report = await reportsService.getYearlyReport(year, branchId);

    res.json({
      success: true,
      data: report
    });
  } catch (error) {
    console.error('❌ Yearly report error:', error.message);
    res.status(500).json({
      success: false,
      error: 'เกิดข้อผิดพลาดในการสร้างรายงานรายปี'
    });
  }
});

// ─── GET /top-items — สินค้าขายดี ───────────────────────
router.get('/top-items', requireAdmin, async (req, res) => {
  try {
    const days = parseInt(req.query.days) || 7;
    const branchId = getBranchFilter(req);
    const items = await reportsService.getTopItems(days, branchId, { date: req.query.date || null, month: req.query.month || null, year: req.query.year || null, start_time: req.query.start_time || null, end_time: req.query.end_time || null }, getPublicBaseUrl(req));

    res.json({
      success: true,
      data: items
    });
  } catch (error) {
    console.error('❌ Top items error:', error.message);
    res.status(500).json({
      success: false,
      error: 'เกิดข้อผิดพลาดในการดึงข้อมูลสินค้าขายดี'
    });
  }
});

// ─── GET /summary — ภาพรวม (วันนี้ + สัปดาห์ + เดือน) ──
router.get('/summary', requireAuth, async (req, res) => {
  try {
    const branchId = getBranchFilter(req);
    const summary = await reportsService.getSummary(branchId);

    res.json({
      success: true,
      data: summary
    });
  } catch (error) {
    console.error('❌ Summary error:', error.message);
    res.status(500).json({
      success: false,
      error: 'เกิดข้อผิดพลาดในการสร้างรายงานภาพรวม'
    });
  }
});

// ─── GET /branch-comparison — เปรียบเทียบสาขา & วิเคราะห์กำไร (Admin Only) ──
router.get('/branch-comparison', requireAdmin, async (req, res) => {
  try {
    const data = await reportsService.getBranchComparison({
      period_mode: req.query.period_mode,
      date: req.query.date,
      month: req.query.month,
      year: req.query.year,
      branch_ids: req.query.branch_ids
    });

    res.json({
      success: true,
      data
    });
  } catch (error) {
    console.error('❌ Branch comparison report error:', error.message);
    res.status(500).json({
      success: false,
      error: 'เกิดข้อผิดพลาดในการสร้างรายงานเปรียบเทียบสาขา'
    });
  }
});

module.exports = router;
