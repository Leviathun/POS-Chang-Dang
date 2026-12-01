const { getDb } = require('../config/database');
const { toCachedImageUrl } = require('../routes/images');

/**
 * รายงานยอดขายรายวัน
 * @param {string} date - วันที่ในรูปแบบ YYYY-MM-DD
 * @param {number} [branchId] - รหัสสาขา (ระบุหรือไม่ก็ได้)
 */
async function getDailyReport(date, branchId = null) {
  const db = getDb();
  let branchFilter = '';
  const startDate = `${date} 00:00:00`;
  const endDate = `${date} 23:59:59`;

  const params1 = [startDate, endDate];
  const params2 = [startDate, endDate];
  const params3 = [startDate, endDate];
  const params3_gov = [startDate, endDate];
  const params3_delivery = [startDate, endDate];
  const params4 = [startDate, endDate];
  const params5 = [startDate, endDate];

  if (branchId) {
    branchFilter = ' AND branch_id = ?';
    params1.push(branchId);
    params2.push(branchId);
    params3.push(branchId);
    params3_gov.push(branchId);
    params3_delivery.push(branchId);
    params4.push(branchId);
    params5.push(branchId);
  }

  // รันคำสั่งคิวรีข้อมูลทั้งหมดพร้อมกันเพื่อลดดีเลย์
  const paramsHist = branchId ? [startDate, branchId] : [startDate];
  const [totals, cashStats, qrStats, govStats, deliveryStats, hourlyBreakdown, orders, histStats] = await Promise.all([
    db.prepare(`
      SELECT 
        COUNT(*) as total_orders,
        COALESCE(SUM(total), 0) as total_revenue,
        COALESCE(AVG(total), 0) as avg_order_value
      FROM orders 
      WHERE created_at >= ? AND created_at <= ? AND status = 'completed'${branchFilter}
    `).get(params1),
    db.prepare(`
      SELECT 
        COUNT(*) as count,
        COALESCE(SUM(total), 0) as total
      FROM orders 
      WHERE created_at >= ? AND created_at <= ? AND status = 'completed' AND payment_method = 'cash'${branchFilter}
    `).get(params2),
    db.prepare(`
      SELECT 
        COUNT(*) as count,
        COALESCE(SUM(total), 0) as total
      FROM orders 
      WHERE created_at >= ? AND created_at <= ? AND status = 'completed' AND payment_method = 'qr'${branchFilter}
    `).get(params3),
    db.prepare(`
      SELECT 
        COUNT(*) as count,
        COALESCE(SUM(total), 0) as total
      FROM orders 
      WHERE created_at >= ? AND created_at <= ? AND status = 'completed' AND payment_method = 'gov'${branchFilter}
    `).get(params3_gov),
    db.prepare(`
      SELECT 
        COUNT(*) as count,
        COALESCE(SUM(total), 0) as total
      FROM orders 
      WHERE created_at >= ? AND created_at <= ? AND status = 'completed' AND payment_method = 'delivery'${branchFilter}
    `).get(params3_delivery),
    db.prepare(`
      SELECT 
        CAST(strftime('%H', created_at) AS INTEGER) as hour,
        COUNT(*) as order_count,
        COALESCE(SUM(total), 0) as revenue
      FROM orders 
      WHERE created_at >= ? AND created_at <= ? AND status = 'completed'${branchFilter}
      GROUP BY strftime('%H', created_at)
      ORDER BY hour
    `).all(params4),
    db.prepare(`
      SELECT o.id, o.order_number, o.subtotal, o.discount, o.total, o.payment_method, o.status, o.note, o.cancel_reason, o.created_at,
             b.name as branch_name, u.name as staff_name
      FROM orders o
      LEFT JOIN branches b ON b.id = o.branch_id
      LEFT JOIN users u ON u.id = o.staff_id
      WHERE o.created_at >= ? AND o.created_at <= ? AND o.status IN ('completed', 'cancelled')${branchFilter.replace(/branch_id/g, 'o.branch_id')}
      ORDER BY o.id DESC
    `).all(params5),
    db.prepare(`
      SELECT COALESCE(AVG(CASE WHEN created_at < ? THEN total END), AVG(total), 0) as avg_order_value
      FROM orders
      WHERE status = 'completed'${branchFilter}
    `).get(paramsHist)
  ]);
 
  const breakdownData = {
    cash_count: cashStats.count,
    cash_total: cashStats.total,
    qr_count: qrStats.count,
    qr_total: qrStats.total,
    gov_count: govStats.count,
    gov_total: govStats.total,
    delivery_count: deliveryStats.count,
    delivery_total: deliveryStats.total
  };

  return {
    date,
    total_orders: totals.total_orders,
    total_revenue: totals.total_revenue,
    avg_order_value: Math.round(totals.avg_order_value * 100) / 100,
    historical_avg_value: Math.round((histStats?.avg_order_value || 0) * 100) / 100,
    payment_breakdown: breakdownData,
    payment: breakdownData,
    hourly_breakdown: hourlyBreakdown,
    orders: orders
  };
}

/**
 * รายงานยอดขายรายเดือน
 * @param {string} month - เดือนในรูปแบบ YYYY-MM
 * @param {number} [branchId] - รหัสสาขา (ระบุหรือไม่ก็ได้)
 */
async function getMonthlyReport(month, branchId = null) {
  const db = getDb();
  let branchFilter = '';
  
  const [yr, mo] = month.split('-');
  let nextYr = Number(yr);
  let nextMo = Number(mo) + 1;
  if (nextMo > 12) {
    nextMo = 1;
    nextYr += 1;
  }
  const startStr = `${month}-01 00:00:00`;
  const endStr = `${nextYr}-${String(nextMo).padStart(2, '0')}-01 00:00:00`;

  const params1 = [startStr, endStr];
  const params2 = [startStr, endStr];
  const paramsOrders = [startStr, endStr];
  const paramsHist = [startStr];

  if (branchId) {
    branchFilter = ' AND branch_id = ?';
    params1.push(branchId);
    params2.push(branchId);
    paramsOrders.push(branchId);
    paramsHist.push(branchId);
  }

  // รันคำสั่งคิวรีข้อมูลทั้งหมดพร้อมกันเพื่อลดดีเลย์
  const [dailyBreakdown, totals, cashStats, qrStats, govStats, deliveryStats, orders, histStats] = await Promise.all([
    db.prepare(`
      SELECT 
        date(created_at) as date,
        COUNT(*) as order_count,
        COALESCE(SUM(total), 0) as revenue
      FROM orders 
      WHERE created_at >= ? AND created_at < ? AND status = 'completed'${branchFilter}
      GROUP BY date(created_at)
      ORDER BY date
    `).all(params1),
    db.prepare(`
      SELECT 
        COUNT(*) as total_orders,
        COALESCE(SUM(total), 0) as total_revenue,
        COALESCE(AVG(total), 0) as avg_order_value
      FROM orders 
      WHERE created_at >= ? AND created_at < ? AND status = 'completed'${branchFilter}
    `).get(params2),
    db.prepare(`
      SELECT COUNT(*) as count, COALESCE(SUM(total), 0) as total
      FROM orders 
      WHERE created_at >= ? AND created_at < ? AND status = 'completed' AND payment_method = 'cash'${branchFilter}
    `).get(params2),
    db.prepare(`
      SELECT COUNT(*) as count, COALESCE(SUM(total), 0) as total
      FROM orders 
      WHERE created_at >= ? AND created_at < ? AND status = 'completed' AND payment_method = 'qr'${branchFilter}
    `).get(params2),
    db.prepare(`
      SELECT COUNT(*) as count, COALESCE(SUM(total), 0) as total
      FROM orders 
      WHERE created_at >= ? AND created_at < ? AND status = 'completed' AND payment_method = 'gov'${branchFilter}
    `).get(params2),
    db.prepare(`
      SELECT COUNT(*) as count, COALESCE(SUM(total), 0) as total
      FROM orders 
      WHERE created_at >= ? AND created_at < ? AND status = 'completed' AND payment_method = 'delivery'${branchFilter}
    `).get(params2),
    db.prepare(`
      SELECT o.id, o.order_number, o.subtotal, o.discount, o.total, o.payment_method, o.status, o.note, o.cancel_reason, o.created_at,
             b.name as branch_name, u.name as staff_name
      FROM orders o
      LEFT JOIN branches b ON b.id = o.branch_id
      LEFT JOIN users u ON u.id = o.staff_id
      WHERE o.created_at >= ? AND o.created_at < ? AND o.status IN ('completed', 'cancelled')${branchFilter.replace(/branch_id/g, 'o.branch_id')}
      ORDER BY o.id DESC
    `).all(paramsOrders),
    db.prepare(`
      SELECT COALESCE(AVG(CASE WHEN created_at < ? THEN total END), AVG(total), 0) as avg_order_value
      FROM orders
      WHERE status = 'completed'${branchFilter}
    `).get(paramsHist)
  ]);

  if (orders && orders.length > 0) {
    try {
      const orderIds = orders.map(o => o.id);
      const placeholders = orderIds.map(() => '?').join(',');
      const allItems = await db.prepare(`SELECT * FROM order_items WHERE order_id IN (${placeholders})`).all(orderIds);
      const itemsByOrderId = {};
      for (const item of allItems) {
        if (!itemsByOrderId[item.order_id]) itemsByOrderId[item.order_id] = [];
        itemsByOrderId[item.order_id].push({
          ...item,
          options: item.options ? (typeof item.options === 'string' ? JSON.parse(item.options) : item.options) : null
        });
      }
      for (const o of orders) {
        o.items = itemsByOrderId[o.id] || [];
      }
    } catch (e) {
      console.warn('⚠️ Error batch loading items in reports.js:', e.message);
    }
  }
  const breakdownData = {
    cash_count: cashStats.count,
    cash_total: cashStats.total,
    qr_count: qrStats.count,
    qr_total: qrStats.total,
    gov_count: govStats.count,
    gov_total: govStats.total,
    delivery_count: deliveryStats.count,
    delivery_total: deliveryStats.total
  };

  return {
    month,
    total_orders: totals.total_orders,
    total_revenue: totals.total_revenue,
    avg_order_value: Math.round(totals.avg_order_value * 100) / 100,
    historical_avg_value: Math.round((histStats?.avg_order_value || 0) * 100) / 100,
    payment_breakdown: breakdownData,
    payment: breakdownData,
    daily_breakdown: dailyBreakdown,
    orders: orders
  };
}

/**
 * รายงานยอดขายรายปี
 * @param {string} year - ปี ค.ศ.
 * @param {number} [branchId] - รหัสสาขา
 */
async function getYearlyReport(year, branchId = null) {
  const db = getDb();
  let branchFilter = '';
  
  const startStr = `${year}-01-01 00:00:00`;
  const endStr = `${Number(year) + 1}-01-01 00:00:00`;

  const params1 = [startStr, endStr];
  const params2 = [startStr, endStr];
  const paramsOrders = [startStr, endStr];
  const paramsHist = [startStr];

  if (branchId) {
    branchFilter = ' AND branch_id = ?';
    params1.push(branchId);
    params2.push(branchId);
    paramsOrders.push(branchId);
    paramsHist.push(branchId);
  }

  // รันคำสั่งคิวรีข้อมูลทั้งหมดพร้อมกันเพื่อลดดีเลย์
  const [monthlyBreakdown, totals, cashStats, qrStats, govStats, deliveryStats, orders, histStats] = await Promise.all([
    db.prepare(`
      SELECT 
        strftime('%Y-%m', created_at) as month,
        COUNT(*) as order_count,
        COALESCE(SUM(total), 0) as revenue
      FROM orders 
      WHERE created_at >= ? AND created_at < ? AND status = 'completed'${branchFilter}
      GROUP BY strftime('%Y-%m', created_at)
      ORDER BY month
    `).all(params1),
    db.prepare(`
      SELECT 
        COUNT(*) as total_orders,
        COALESCE(SUM(total), 0) as total_revenue,
        COALESCE(AVG(total), 0) as avg_order_value
      FROM orders 
      WHERE created_at >= ? AND created_at < ? AND status = 'completed'${branchFilter}
    `).get(params2),
    db.prepare(`
      SELECT COUNT(*) as count, COALESCE(SUM(total), 0) as total
      FROM orders 
      WHERE created_at >= ? AND created_at < ? AND status = 'completed' AND payment_method = 'cash'${branchFilter}
    `).get(params2),
    db.prepare(`
      SELECT COUNT(*) as count, COALESCE(SUM(total), 0) as total
      FROM orders 
      WHERE created_at >= ? AND created_at < ? AND status = 'completed' AND payment_method = 'qr'${branchFilter}
    `).get(params2),
    db.prepare(`
      SELECT COUNT(*) as count, COALESCE(SUM(total), 0) as total
      FROM orders 
      WHERE created_at >= ? AND created_at < ? AND status = 'completed' AND payment_method = 'gov'${branchFilter}
    `).get(params2),
    db.prepare(`
      SELECT COUNT(*) as count, COALESCE(SUM(total), 0) as total
      FROM orders 
      WHERE created_at >= ? AND created_at < ? AND status = 'completed' AND payment_method = 'delivery'${branchFilter}
    `).get(params2),
    db.prepare(`
      SELECT o.id, o.order_number, o.subtotal, o.discount, o.total, o.payment_method, o.status, o.note, o.cancel_reason, o.created_at,
             b.name as branch_name, u.name as staff_name
      FROM orders o
      LEFT JOIN branches b ON b.id = o.branch_id
      LEFT JOIN users u ON u.id = o.staff_id
      WHERE o.created_at >= ? AND o.created_at < ? AND o.status IN ('completed', 'cancelled')${branchFilter.replace(/branch_id/g, 'o.branch_id')}
      ORDER BY o.id DESC
    `).all(paramsOrders),
    db.prepare(`
      SELECT COALESCE(AVG(CASE WHEN created_at < ? THEN total END), AVG(total), 0) as avg_order_value
      FROM orders
      WHERE status = 'completed'${branchFilter}
    `).get(paramsHist)
  ]);
  const breakdownData = {
    cash_count: cashStats.count,
    cash_total: cashStats.total,
    qr_count: qrStats.count,
    qr_total: qrStats.total,
    gov_count: govStats.count,
    gov_total: govStats.total,
    delivery_count: deliveryStats.count,
    delivery_total: deliveryStats.total
  };

  return {
    year,
    total_orders: totals.total_orders,
    total_revenue: totals.total_revenue,
    avg_order_value: Math.round(totals.avg_order_value * 100) / 100,
    historical_avg_value: Math.round((histStats?.avg_order_value || 0) * 100) / 100,
    payment_breakdown: breakdownData,
    payment: breakdownData,
    monthly_breakdown: monthlyBreakdown,
    orders: orders
  };
}

/**
 * สินค้าขายดี
 * @param {number} days - จำนวนวันย้อนหลัง
 * @param {number} [branchId] - รหัสสาขา
 * @param {object} [periodOpts] - ตัวเลือกช่วงเวลา { date, month, year, start_time, end_time }
 */
async function getTopItems(days = 7, branchId = null, periodOpts = {}, imageBaseUrl = '') {
  const db = getDb();
  let branchFilter = '';
  const params = [];

  if (branchId) {
    branchFilter = ' AND o.branch_id = ?';
    params.push(branchId);
  }

  let dateFilterSql = '';
  if (periodOpts.date) {
    const startTime = periodOpts.start_time ? periodOpts.start_time.replace('.', ':') + ':00' : '00:00:00';
    const endTime = periodOpts.end_time ? periodOpts.end_time.replace('.', ':') + ':59' : '23:59:59';
    dateFilterSql = ' AND o.created_at >= ? AND o.created_at <= ?';
    params.push(`${periodOpts.date} ${startTime}`, `${periodOpts.date} ${endTime}`);
  } else if (periodOpts.month) {
    const [y, m] = periodOpts.month.split('-').map(Number);
    const nextMonthDate = new Date(Date.UTC(y, m, 1));
    const endStr = nextMonthDate.toISOString().split('T')[0] + ' 00:00:00';
    dateFilterSql = ' AND o.created_at >= ? AND o.created_at < ?';
    params.push(`${periodOpts.month}-01 00:00:00`, endStr);
  } else if (periodOpts.year) {
    dateFilterSql = ' AND o.created_at >= ? AND o.created_at < ?';
    params.push(`${periodOpts.year}-01-01 00:00:00`, `${Number(periodOpts.year) + 1}-01-01 00:00:00`);
  } else {
    const offsetDays = (Number(days) || 7) - 1;
    dateFilterSql = " AND o.created_at >= datetime('now', 'localtime', 'start of day', ?)";
    params.push(`-${offsetDays} days`);
  }

  const sql = `
    SELECT 
      oi.item_name,
      oi.menu_item_id,
      oi.quantity,
      oi.subtotal,
      oi.options
    FROM order_items oi
    JOIN orders o ON o.id = oi.order_id
    WHERE o.status = 'completed'
      ${branchFilter}
      ${dateFilterSql}
  `;

  const allOrderItems = await db.prepare(sql).all(params);
  
  // Fetch UOM and image_url map from menu_items
  const dbMenuItems = await db.prepare('SELECT id, name, uom, image_url FROM menu_items').all();
  const uomMap = {};
  const imageMap = {};
  const imageByNameMap = {};
  dbMenuItems.forEach(item => {
    uomMap[item.id] = item.uom;
    if (item.image_url) {
      const resolvedUrl = toCachedImageUrl(imageBaseUrl, 'menu_items', item.id, item.image_url);
      imageMap[item.id] = resolvedUrl;
      imageByNameMap[item.name] = resolvedUrl;
    }
  });

  const aggregation = {};

  allOrderItems.forEach(oi => {
    let optionsObj = null;
    if (oi.options) {
      try { optionsObj = JSON.parse(oi.options); } catch (e) {}
    }

    if (optionsObj && Array.isArray(optionsObj.selected_items) && optionsObj.selected_items.length > 0) {
      const ingredientCount = optionsObj.selected_items.length;
      const splitRevenue = oi.subtotal / ingredientCount;

      optionsObj.selected_items.forEach(ingredient => {
        const id = Number(ingredient.id);
        const name = ingredient.name;
        const totalWeight = Number(ingredient.weight) * oi.quantity;
        const portions = oi.quantity;

        if (!aggregation[id]) {
          aggregation[id] = {
            menu_item_id: id,
            item_name: name,
            total_qty: 0,
            portion_count: 0,
            total_revenue: 0,
            unit: uomMap[id] || 'กรัม',
            image_url: imageMap[id] || imageByNameMap[name] || null
          };
        }
        aggregation[id].total_qty += totalWeight;
        aggregation[id].portion_count += portions;
        aggregation[id].total_revenue += splitRevenue;
      });
    } else {
      const id = oi.menu_item_id;
      const name = oi.item_name;
      const qty = oi.quantity;
      const subtotal = oi.subtotal;

      const aggKey = `${id}-${name}`;

      if (!aggregation[aggKey]) {
        aggregation[aggKey] = {
          menu_item_id: id,
          item_name: name,
          total_qty: 0,
          portion_count: 0,
          total_revenue: 0,
          unit: uomMap[id] || 'ชิ้น',
          image_url: imageMap[id] || imageByNameMap[name] || null
        };
      }
      aggregation[aggKey].total_qty += qty;
      aggregation[aggKey].portion_count += qty;
      aggregation[aggKey].total_revenue += subtotal;
    }
  });

  const aggregatedList = Object.values(aggregation);
  
  // Sort by portion_count descending (and secondary total_revenue descending)
  aggregatedList.sort((a, b) => (b.portion_count - a.portion_count) || (b.total_revenue - a.total_revenue));

  // Map to property contract returning all ranked items
  const allRankedItems = aggregatedList.map(item => ({
    menu_item_id: item.menu_item_id,
    item_name: item.item_name,
    total_qty: item.total_qty,
    total_revenue: Math.round(item.total_revenue * 100) / 100,
    unit: item.unit,
    image_url: item.image_url || null
  }));

  return allRankedItems;
}

/**
 * สรุปภาพรวม: วันนี้ + สัปดาห์นี้ + เดือนนี้
 * @param {number} [branchId] - รหัสสาขา
 */
async function getSummary(branchId = null) {
  const db = getDb();
  let branchFilter = '';
  const params = [];

  if (branchId) {
    branchFilter = ' AND branch_id = ?';
    params.push(branchId);
  }

  // วันนี้ (Range Comparison)
  const today = await db.prepare(`
    SELECT 
      COUNT(*) as total_orders,
      COALESCE(SUM(total), 0) as total_revenue
    FROM orders 
    WHERE created_at >= datetime('now', 'localtime', 'start of day') 
      AND created_at <= datetime('now', 'localtime', 'start of day', '+1 day', '-1 second') 
      AND status = 'completed'${branchFilter}
  `).get(params);

  // สัปดาห์นี้ (7 วันย้อนหลัง)
  const weekParams = branchId ? [`-${7} days`, branchId] : [`-${7} days`];
  const week = await db.prepare(`
    SELECT 
      COUNT(*) as total_orders,
      COALESCE(SUM(total), 0) as total_revenue
    FROM orders 
    WHERE created_at >= datetime('now', 'localtime', ?) AND status = 'completed'${branchFilter}
  `).get(weekParams);

  // เดือนนี้ (Range Comparison)
  const month = await db.prepare(`
    SELECT 
      COUNT(*) as total_orders,
      COALESCE(SUM(total), 0) as total_revenue
    FROM orders 
    WHERE created_at >= datetime('now', 'localtime', 'start of month') 
      AND created_at < datetime('now', 'localtime', 'start of month', '+1 month') 
      AND status = 'completed'${branchFilter}
  `).get(params);

  return {
    today: {
      total_orders: today.total_orders,
      total_revenue: today.total_revenue
    },
    week: {
      total_orders: week.total_orders,
      total_revenue: week.total_revenue
    },
    month: {
      total_orders: month.total_orders,
      total_revenue: month.total_revenue
    }
  };
}

const EXPENSE_LABELS = {
  raw_materials: 'ครัวกลาง',
  raw_chicken: 'ของสด: ไก่ดิบ',
  ice: 'ของสด: น้ำแข็ง',
  sticky_rice: 'ของสด: ข้าวเหนียว',
  meatballs: 'ของสด: ลูกชิ้น',
  salapao: 'ของสด: ซาลาเปา',
  cooking_oil: 'น้ำมันพืช/น้ำมันทอด',
  fuel_oil: 'น้ำมันพืช/ทอด',
  packaging: 'บรรจุภัณฑ์/แพ็คเกจ',
  salary: 'ค่าแรงพนักงาน/เงินเดือน',
  gas_fuel: 'แก๊สและเชื้อเพลิง',
  gas_lpg: 'แก๊ส LPG',
  utility_bills: 'ค่าน้ำ/ค่าไฟ/ค่าเน็ต',
  fuel_transport: 'น้ำมันรถ/การเดินทาง',
  debt: 'ชำระหนี้/ยอดค้าง',
  other: 'ค่าใช้จ่ายอื่นๆ'
};

const COGS_CATEGORIES = new Set([
  'raw_materials', 'raw_chicken', 'ice', 'sticky_rice',
  'meatballs', 'salapao', 'cooking_oil', 'fuel_oil', 'packaging'
]);

const UTILITIES_CATEGORIES = new Set([
  'gas_fuel', 'gas_lpg', 'utility_bills', 'fuel_transport'
]);

function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

function getThaiTodayStr() {
  const d = new Date(Date.now() + 7 * 60 * 60 * 1000);
  return d.toISOString().split('T')[0];
}

function addDaysStr(dateStr, deltaDays) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().split('T')[0];
}

function resolvePeriodWindow(opts = {}) {
  const today = getThaiTodayStr();
  const mode = ['daily', 'monthly', 'yearly'].includes(opts.period_mode) ? opts.period_mode : 'monthly';

  if (mode === 'daily') {
    const date = /^\d{4}-\d{2}-\d{2}$/.test(opts.date || '') ? opts.date : today;
    const endExcl = addDaysStr(date, 1);
    const prevStart = addDaysStr(date, -1);
    return {
      mode,
      start_date: date,
      end_date_excl: endExcl,
      end_date_incl: date,
      prev_start_date: prevStart,
      prev_end_date_excl: date,
      prev_label: 'เทียบเมื่อวาน'
    };
  }

  if (mode === 'yearly') {
    const yearNum = /^\d{4}$/.test(String(opts.year || '')) ? Number(opts.year) : Number(today.slice(0, 4));
    const start = `${yearNum}-01-01`;
    const endExcl = `${yearNum + 1}-01-01`;
    return {
      mode,
      start_date: start,
      end_date_excl: endExcl,
      end_date_incl: `${yearNum}-12-31`,
      prev_start_date: `${yearNum - 1}-01-01`,
      prev_end_date_excl: start,
      prev_label: 'เทียบปีก่อน'
    };
  }

  const month = /^\d{4}-\d{2}$/.test(opts.month || '') ? opts.month : today.slice(0, 7);
  const [y, m] = month.split('-').map(Number);
  const start = `${month}-01`;
  const endExcl = new Date(Date.UTC(y, m, 1)).toISOString().split('T')[0];
  const endIncl = addDaysStr(endExcl, -1);
  const prevStart = new Date(Date.UTC(y, m - 2, 1)).toISOString().split('T')[0];
  return {
    mode: 'monthly',
    start_date: start,
    end_date_excl: endExcl,
    end_date_incl: endIncl,
    prev_start_date: prevStart,
    prev_end_date_excl: start,
    prev_label: 'เทียบเดือนก่อน'
  };
}

function classifyExpenseGroup(category, note = '') {
  const noteStr = String(note || '');
  const isCentralKitchen = category === 'raw_materials' || noteStr.includes('เบิกของจากครัวกลาง');
  if (isCentralKitchen) return { group: 'cogs', isCk: true };
  if (COGS_CATEGORIES.has(category)) return { group: 'cogs', isCk: false };
  if (category === 'salary') return { group: 'labor', isCk: false };
  if (UTILITIES_CATEGORIES.has(category)) return { group: 'utilities', isCk: false };
  return { group: 'other', isCk: false };
}

function calcGrowthPct(current, previous) {
  const cur = Number(current) || 0;
  const prev = Number(previous) || 0;
  if (prev === 0) return cur === 0 ? 0 : null;
  return round2(((cur - prev) / Math.abs(prev)) * 100);
}

function computeBranchStockPar({ branchMap, activeDayRows, orderItemRows, wasteRows, uomMap }) {
  const activeDaysByBranch = new Map();
  for (const row of activeDayRows) {
    const bId = Number(row.branch_id);
    if (!activeDaysByBranch.has(bId)) {
      activeDaysByBranch.set(bId, { weekday: 0, weekend: 0, total: 0 });
    }
    const stat = activeDaysByBranch.get(bId);
    const dow = Number(row.dow);
    if (dow === 0 || dow === 5 || dow === 6) stat.weekend += 1;
    else stat.weekday += 1;
    stat.total += 1;
  }

  const itemStats = new Map();
  const ensureEntry = (branchId, menuItemId, itemName, fallbackUnit) => {
    const key = `${branchId}::${menuItemId || itemName}`;
    if (!itemStats.has(key)) {
      itemStats.set(key, {
        branch_id: branchId,
        branch_name: branchMap.get(branchId) || `สาขา #${branchId}`,
        menu_item_id: menuItemId || null,
        item_name: itemName,
        unit: (menuItemId && uomMap[menuItemId]) || fallbackUnit || 'ชิ้น',
        weekday_sold: 0,
        weekend_sold: 0,
        total_sold: 0,
        total_waste: 0
      });
    }
    return itemStats.get(key);
  };

  for (const oi of orderItemRows) {
    const bId = Number(oi.branch_id);
    const dow = Number(oi.dow);
    const isWeekend = dow === 0 || dow === 5 || dow === 6;
    let optionsObj = null;
    if (oi.options) {
      try { optionsObj = typeof oi.options === 'string' ? JSON.parse(oi.options) : oi.options; } catch (e) {}
    }

    if (optionsObj && Array.isArray(optionsObj.selected_items) && optionsObj.selected_items.length > 0) {
      for (const ing of optionsObj.selected_items) {
        const ingId = Number(ing.id) || null;
        const qty = (Number(ing.weight) || 0) * (Number(oi.quantity) || 0);
        if (!qty) continue;
        const entry = ensureEntry(bId, ingId, ing.name || oi.item_name, 'กรัม');
        if (isWeekend) entry.weekend_sold += qty;
        else entry.weekday_sold += qty;
        entry.total_sold += qty;
      }
    } else {
      const qty = Number(oi.quantity) || 0;
      if (!qty) continue;
      const entry = ensureEntry(bId, oi.menu_item_id ? Number(oi.menu_item_id) : null, oi.item_name, 'ชิ้น');
      if (isWeekend) entry.weekend_sold += qty;
      else entry.weekday_sold += qty;
      entry.total_sold += qty;
    }
  }

  for (const w of wasteRows) {
    const bId = Number(w.branch_id);
    const qty = Math.abs(Number(w.waste_qty) || 0);
    if (!qty) continue;
    const entry = ensureEntry(bId, w.menu_item_id ? Number(w.menu_item_id) : null, w.item_name || `สินค้า #${w.menu_item_id}`, 'ชิ้น');
    entry.total_waste += qty;
  }

  const results = [];
  for (const item of itemStats.values()) {
    const days = activeDaysByBranch.get(item.branch_id) || { weekday: 1, weekend: 1, total: 1 };
    const totalDays = Math.max(1, days.total);
    const weekdayDays = Math.max(1, days.weekday);
    const weekendDays = Math.max(1, days.weekend);

    const avgDailySold = item.total_sold / totalDays;
    const weekdayAvg = days.weekday > 0 ? item.weekday_sold / weekdayDays : avgDailySold;
    const weekendAvg = days.weekend > 0 ? item.weekend_sold / weekendDays : avgDailySold;
    const avgDailyWaste = item.total_waste / totalDays;
    const denom = item.total_sold + item.total_waste;
    const wasteRatioPct = denom > 0 ? (item.total_waste / denom) * 100 : 0;

    let bufferPct = 0.10;
    let status = 'healthy';
    let recommendation = 'เตรียมเพิ่มได้ 10%';
    if (wasteRatioPct >= 10) {
      bufferPct = 0;
      status = 'reduce';
      recommendation = 'ลดเตรียม (เหลือทิ้งบ่อย)';
    } else if (wasteRatioPct >= 5) {
      bufferPct = 0.05;
      status = 'watch';
      recommendation = 'พอดี (คุมของเสีย)';
    }

    const roundStep = item.unit === 'กรัม' ? 50 : 1;
    const snapPar = (val) => val <= 0 ? 0 : Math.ceil((val * (1 + bufferPct)) / roundStep) * roundStep;

    results.push({
      branch_id: item.branch_id,
      branch_name: item.branch_name,
      menu_item_id: item.menu_item_id,
      item_name: item.item_name,
      unit: item.unit,
      total_sold_30d: round2(item.total_sold),
      total_waste_30d: round2(item.total_waste),
      weekday_avg_sold: round2(weekdayAvg),
      weekend_avg_sold: round2(weekendAvg),
      avg_daily_sold: round2(avgDailySold),
      avg_daily_waste: round2(avgDailyWaste),
      waste_ratio_pct: round2(wasteRatioPct),
      recommended_weekday_par: snapPar(weekdayAvg),
      recommended_weekend_par: snapPar(weekendAvg),
      status,
      recommendation
    });
  }

  results.sort((a, b) => (b.total_sold_30d - a.total_sold_30d) || (b.total_waste_30d - a.total_waste_30d));
  return results;
}

/**
 * รายงานเปรียบเทียบสาขา & วิเคราะห์กำไรเชิงลึก (Owner / Admin Only)
 * @param {object} opts - { period_mode, date, month, year, branch_ids }
 */
async function getBranchComparison(opts = {}) {
  const db = getDb();
  const period = resolvePeriodWindow(opts);

  const retailBranches = await db.prepare(`
    SELECT id, name
    FROM branches
    WHERE (is_central_kitchen = 0 OR is_central_kitchen IS NULL)
      AND name NOT LIKE '%ครัวกลาง%'
      AND name NOT LIKE '%ทดสอบ%'
      AND LOWER(name) NOT LIKE '%test%'
    ORDER BY id ASC
  `).all();

  const availableBranches = (retailBranches || []).map(b => ({ id: Number(b.id), name: b.name }));
  const availableIdSet = new Set(availableBranches.map(b => b.id));

  let selectedIds = [];
  if (Array.isArray(opts.branch_ids) && opts.branch_ids.length > 0) {
    selectedIds = opts.branch_ids.map(Number).filter(id => availableIdSet.has(id));
  } else if (typeof opts.branch_ids === 'string' && opts.branch_ids.trim()) {
    selectedIds = opts.branch_ids.split(',').map(s => Number(s.trim())).filter(id => availableIdSet.has(id));
  }
  if (selectedIds.length === 0) {
    selectedIds = availableBranches.map(b => b.id);
  }

  if (selectedIds.length === 0) {
    return {
      period,
      available_branches: [],
      selected_branch_ids: [],
      totals: {},
      branches: [],
      hourly_velocity: [],
      peak_hour: null,
      day_of_week_trend: [],
      dow_source_label: '',
      expense_breakdown: [],
      stock_par_recommendations: [],
      par_window: { start_date: period.start_date, end_date: period.end_date_incl }
    };
  }

  const ph = selectedIds.map(() => '?').join(',');
  const startTs = `${period.start_date} 00:00:00`;
  const endTs = `${period.end_date_excl} 00:00:00`;
  const prevStartTs = `${period.prev_start_date} 00:00:00`;
  const prevEndTs = `${period.prev_end_date_excl} 00:00:00`;

  // 30-day rolling window ending at min(period.end_date_incl, today) for Dynamic Stock Par & Daily-mode Day-of-Week
  const today = getThaiTodayStr();
  const parEndIncl = period.end_date_incl > today ? today : period.end_date_incl;
  const parStart = addDaysStr(parEndIncl, -29);
  const parEndExcl = addDaysStr(parEndIncl, 1);
  const parStartTs = `${parStart} 00:00:00`;
  const parEndTs = `${parEndExcl} 00:00:00`;

  const dowStartTs = period.mode === 'daily' ? parStartTs : startTs;
  const dowEndTs = period.mode === 'daily' ? parEndTs : endTs;
  const dowSourceLabel = period.mode === 'daily'
    ? `ค่าเฉลี่ย 30 วันล่าสุด (${parStart} ถึง ${parEndIncl})`
    : 'ช่วงเวลาที่เลือก';

  const [
    orderRows,
    prevOrderRows,
    expenseRows,
    prevExpenseRows,
    drawerRows,
    wastePeriodRows,
    hourlyRows,
    dowRows,
    parActiveDayRows,
    parOrderItemRows,
    parWasteRows,
    menuUomRows
  ] = await Promise.all([
    db.prepare(`
      SELECT
        branch_id,
        COUNT(CASE WHEN status = 'completed' THEN 1 END) as completed_orders,
        COUNT(CASE WHEN status = 'cancelled' THEN 1 END) as cancelled_orders,
        COALESCE(SUM(CASE WHEN status = 'completed' THEN total ELSE 0 END), 0) as total_sales,
        COALESCE(SUM(CASE WHEN status = 'completed' THEN discount ELSE 0 END), 0) as total_discount,
        COALESCE(SUM(CASE WHEN status = 'completed' AND payment_method = 'cash' THEN total ELSE 0 END), 0) as cash_sales,
        COALESCE(SUM(CASE WHEN status = 'completed' AND payment_method = 'qr' THEN total ELSE 0 END), 0) as qr_sales,
        COALESCE(SUM(CASE WHEN status = 'completed' AND payment_method = 'gov' THEN total ELSE 0 END), 0) as gov_sales,
        COALESCE(SUM(CASE WHEN status = 'completed' AND payment_method = 'delivery' THEN total ELSE 0 END), 0) as delivery_sales
      FROM orders
      WHERE branch_id IN (${ph}) AND created_at >= ? AND created_at < ?
      GROUP BY branch_id
    `).all(...selectedIds, startTs, endTs),

    db.prepare(`
      SELECT branch_id, COALESCE(SUM(total), 0) as prev_sales
      FROM orders
      WHERE branch_id IN (${ph}) AND status = 'completed' AND created_at >= ? AND created_at < ?
      GROUP BY branch_id
    `).all(...selectedIds, prevStartTs, prevEndTs),

    // status = 'completed' matches central_kitchen profit-settlement (excludes cancelled & refund contra rows)
    db.prepare(`
      SELECT branch_id, category, note, amount
      FROM expenses
      WHERE branch_id IN (${ph}) AND status = 'completed'
        AND expense_date >= ? AND expense_date < ?
    `).all(...selectedIds, period.start_date, period.end_date_excl),

    db.prepare(`
      SELECT branch_id, COALESCE(SUM(amount), 0) as prev_expenses
      FROM expenses
      WHERE branch_id IN (${ph}) AND status = 'completed'
        AND expense_date >= ? AND expense_date < ?
      GROUP BY branch_id
    `).all(...selectedIds, period.prev_start_date, period.prev_end_date_excl),

    db.prepare(`
      SELECT branch_id, COUNT(*) as closed_sessions, COALESCE(SUM(difference), 0) as cash_variance
      FROM cash_drawer_sessions
      WHERE branch_id IN (${ph}) AND status = 'closed'
        AND session_date >= ? AND session_date < ?
      GROUP BY branch_id
    `).all(...selectedIds, period.start_date, period.end_date_excl),

    db.prepare(`
      SELECT
        sl.branch_id,
        sl.reason,
        COALESCE(SUM(ABS(sl.change_qty)), 0) as total_qty,
        COALESCE(SUM(ABS(sl.change_qty) * COALESCE(mi.price, 0)), 0) as total_value
      FROM stock_logs sl
      LEFT JOIN menu_items mi ON mi.id = sl.menu_item_id
      WHERE sl.branch_id IN (${ph})
        AND sl.reason IN ('waste', 'staff_benefit')
        AND (sl.status IS NULL OR sl.status != 'cancelled')
        AND sl.created_at >= ? AND sl.created_at < ?
      GROUP BY sl.branch_id, sl.reason
    `).all(...selectedIds, startTs, endTs),

    db.prepare(`
      SELECT
        branch_id,
        CAST(strftime('%H', created_at) AS INTEGER) as hour,
        COUNT(*) as order_count,
        COALESCE(SUM(total), 0) as revenue
      FROM orders
      WHERE branch_id IN (${ph}) AND status = 'completed'
        AND created_at >= ? AND created_at < ?
      GROUP BY branch_id, strftime('%H', created_at)
      ORDER BY hour ASC
    `).all(...selectedIds, startTs, endTs),

    db.prepare(`
      SELECT
        branch_id,
        CAST(strftime('%w', created_at) AS INTEGER) as dow,
        COUNT(DISTINCT date(created_at)) as active_days,
        COUNT(*) as total_orders,
        COALESCE(SUM(total), 0) as total_revenue
      FROM orders
      WHERE branch_id IN (${ph}) AND status = 'completed'
        AND created_at >= ? AND created_at < ?
      GROUP BY branch_id, strftime('%w', created_at)
    `).all(...selectedIds, dowStartTs, dowEndTs),

    db.prepare(`
      SELECT DISTINCT branch_id, date(created_at) as d, CAST(strftime('%w', created_at) AS INTEGER) as dow
      FROM orders
      WHERE branch_id IN (${ph}) AND status = 'completed'
        AND created_at >= ? AND created_at < ?
    `).all(...selectedIds, parStartTs, parEndTs),

    db.prepare(`
      SELECT
        o.branch_id,
        CAST(strftime('%w', o.created_at) AS INTEGER) as dow,
        oi.menu_item_id,
        oi.item_name,
        oi.quantity,
        oi.options
      FROM order_items oi
      JOIN orders o ON o.id = oi.order_id
      WHERE o.branch_id IN (${ph}) AND o.status = 'completed'
        AND o.created_at >= ? AND o.created_at < ?
    `).all(...selectedIds, parStartTs, parEndTs),

    db.prepare(`
      SELECT
        sl.branch_id,
        sl.menu_item_id,
        mi.name as item_name,
        COALESCE(SUM(ABS(sl.change_qty)), 0) as waste_qty
      FROM stock_logs sl
      LEFT JOIN menu_items mi ON mi.id = sl.menu_item_id
      WHERE sl.branch_id IN (${ph})
        AND sl.reason = 'waste'
        AND (sl.status IS NULL OR sl.status != 'cancelled')
        AND sl.created_at >= ? AND sl.created_at < ?
      GROUP BY sl.branch_id, sl.menu_item_id
    `).all(...selectedIds, parStartTs, parEndTs),

    db.prepare(`SELECT id, uom FROM menu_items WHERE branch_id IN (${ph})`).all(...selectedIds)
  ]);

  const branchMap = new Map(availableBranches.map(b => [b.id, b.name]));
  const ordersByBranch = new Map(orderRows.map(r => [Number(r.branch_id), r]));
  const prevSalesByBranch = new Map(prevOrderRows.map(r => [Number(r.branch_id), Number(r.prev_sales || 0)]));
  const prevExpByBranch = new Map(prevExpenseRows.map(r => [Number(r.branch_id), Number(r.prev_expenses || 0)]));
  const drawerByBranch = new Map(drawerRows.map(r => [Number(r.branch_id), r]));

  const expByBranch = new Map();
  const categoryAgg = new Map();
  const categoryAggByBranch = new Map();
  for (const exp of expenseRows) {
    const bId = Number(exp.branch_id);
    const amt = Number(exp.amount) || 0;
    const cat = exp.category || 'other';
    const { group, isCk } = classifyExpenseGroup(cat, exp.note);

    if (!expByBranch.has(bId)) {
      expByBranch.set(bId, { total: 0, ck: 0, direct: 0, cogs: 0, labor: 0, utilities: 0, other: 0 });
    }
    const bExp = expByBranch.get(bId);
    bExp.total += amt;
    if (isCk) bExp.ck += amt;
    else bExp.direct += amt;
    bExp[group] += amt;

    const catKey = isCk ? 'raw_materials' : cat;
    const catLabel = EXPENSE_LABELS[catKey] || catKey;
    if (!categoryAgg.has(catKey)) {
      categoryAgg.set(catKey, { category: catKey, label: catLabel, group, amount: 0 });
    }
    categoryAgg.get(catKey).amount += amt;

    if (!categoryAggByBranch.has(bId)) categoryAggByBranch.set(bId, new Map());
    const bCatMap = categoryAggByBranch.get(bId);
    if (!bCatMap.has(catKey)) {
      bCatMap.set(catKey, { category: catKey, label: catLabel, group, amount: 0 });
    }
    bCatMap.get(catKey).amount += amt;
  }

  const wasteByBranch = new Map();
  for (const w of wastePeriodRows) {
    const bId = Number(w.branch_id);
    if (!wasteByBranch.has(bId)) {
      wasteByBranch.set(bId, { waste_qty: 0, waste_value: 0, staff_benefit_qty: 0, staff_benefit_value: 0 });
    }
    const bw = wasteByBranch.get(bId);
    if (w.reason === 'waste') {
      bw.waste_qty += Number(w.total_qty || 0);
      bw.waste_value += Number(w.total_value || 0);
    } else if (w.reason === 'staff_benefit') {
      bw.staff_benefit_qty += Number(w.total_qty || 0);
      bw.staff_benefit_value += Number(w.total_value || 0);
    }
  }

  const branchesData = selectedIds.map(bId => {
    const o = ordersByBranch.get(bId) || {};
    const e = expByBranch.get(bId) || { total: 0, ck: 0, direct: 0, cogs: 0, labor: 0, utilities: 0, other: 0 };
    const d = drawerByBranch.get(bId) || { closed_sessions: 0, cash_variance: 0 };
    const w = wasteByBranch.get(bId) || { waste_qty: 0, waste_value: 0, staff_benefit_qty: 0, staff_benefit_value: 0 };

    const totalSales = Number(o.total_sales || 0);
    const prevSales = prevSalesByBranch.get(bId) || 0;
    const prevExp = prevExpByBranch.get(bId) || 0;
    const totalExpenses = e.total;
    const netProfit = totalSales - totalExpenses;
    const prevProfit = prevSales - prevExp;
    const primeCost = e.cogs + e.labor;
    const completedOrders = Number(o.completed_orders || 0);
    const cancelledOrders = Number(o.cancelled_orders || 0);
    const allOrders = completedOrders + cancelledOrders;
    const totalDiscount = Number(o.total_discount || 0);

    const payChannels = [
      { key: 'cash', label: 'เงินสด', amount: Number(o.cash_sales || 0) },
      { key: 'qr', label: 'QR', amount: Number(o.qr_sales || 0) },
      { key: 'gov', label: 'รัฐ', amount: Number(o.gov_sales || 0) },
      { key: 'delivery', label: 'เดลิเวอรี', amount: Number(o.delivery_sales || 0) }
    ];
    payChannels.sort((a, b) => b.amount - a.amount);
    const topChannel = payChannels[0].amount > 0 ? payChannels[0].label : '-';

    return {
      branch_id: bId,
      branch_name: branchMap.get(bId) || `สาขา #${bId}`,
      total_sales: round2(totalSales),
      prev_total_sales: round2(prevSales),
      sales_growth_pct: calcGrowthPct(totalSales, prevSales),
      total_expenses: round2(totalExpenses),
      ck_cost: round2(e.ck),
      direct_store_expenses: round2(e.direct),
      cogs_cost: round2(e.cogs),
      labor_cost: round2(e.labor),
      operating_cost: round2(e.utilities + e.other),
      prime_cost: round2(primeCost),
      prime_cost_pct: totalSales > 0 ? round2((primeCost / totalSales) * 100) : 0,
      net_profit: round2(netProfit),
      prev_net_profit: round2(prevProfit),
      profit_margin_pct: totalSales > 0 ? round2((netProfit / totalSales) * 100) : 0,
      total_orders: completedOrders,
      cancelled_orders: cancelledOrders,
      void_rate_pct: allOrders > 0 ? round2((cancelledOrders / allOrders) * 100) : 0,
      total_discount: round2(totalDiscount),
      discount_rate_pct: totalSales > 0 ? round2((totalDiscount / (totalSales + totalDiscount)) * 100) : 0,
      avg_order_value: completedOrders > 0 ? round2(totalSales / completedOrders) : 0,
      dominant_channel: topChannel,
      payment_mix: {
        cash: round2(o.cash_sales || 0),
        qr: round2(o.qr_sales || 0),
        gov: round2(o.gov_sales || 0),
        delivery: round2(o.delivery_sales || 0)
      },
      cash_variance: round2(d.cash_variance || 0),
      closed_drawer_sessions: Number(d.closed_sessions || 0),
      waste_qty: round2(w.waste_qty),
      waste_value: round2(w.waste_value),
      staff_benefit_qty: round2(w.staff_benefit_qty),
      staff_benefit_value: round2(w.staff_benefit_value),
      waste_rate_pct: totalSales > 0 ? round2((w.waste_value / totalSales) * 100) : 0
    };
  });

  const sum = (fn) => branchesData.reduce((acc, b) => acc + fn(b), 0);
  const totSales = sum(b => b.total_sales);
  const totPrevSales = sum(b => b.prev_total_sales);
  const totExp = sum(b => b.total_expenses);
  const totPrevExp = selectedIds.reduce((acc, id) => acc + (prevExpByBranch.get(id) || 0), 0);
  const totCogs = sum(b => b.cogs_cost);
  const totCk = sum(b => b.ck_cost);
  const totLabor = sum(b => b.labor_cost);
  const totOperating = sum(b => b.operating_cost);
  const totPrime = totCogs + totLabor;
  const totProfit = totSales - totExp;
  const totPrevProfit = totPrevSales - totPrevExp;
  const totOrders = sum(b => b.total_orders);
  const totCancelled = sum(b => b.cancelled_orders);
  const totDiscount = sum(b => b.total_discount);
  const totWasteQty = sum(b => b.waste_qty);
  const totWasteVal = sum(b => b.waste_value);
  const totStaffBenQty = sum(b => b.staff_benefit_qty);
  const totStaffBenVal = sum(b => b.staff_benefit_value);
  const totCashVar = sum(b => b.cash_variance);

  const totals = {
    total_sales: round2(totSales),
    prev_total_sales: round2(totPrevSales),
    sales_growth_pct: calcGrowthPct(totSales, totPrevSales),
    total_expenses: round2(totExp),
    prev_total_expenses: round2(totPrevExp),
    expenses_growth_pct: calcGrowthPct(totExp, totPrevExp),
    cogs_cost: round2(totCogs),
    ck_cost: round2(totCk),
    direct_food_cost: round2(Math.max(0, totCogs - totCk)),
    labor_cost: round2(totLabor),
    operating_cost: round2(totOperating),
    prime_cost: round2(totPrime),
    prime_cost_pct: totSales > 0 ? round2((totPrime / totSales) * 100) : 0,
    net_profit: round2(totProfit),
    prev_net_profit: round2(totPrevProfit),
    profit_growth_pct: calcGrowthPct(totProfit, totPrevProfit),
    profit_margin_pct: totSales > 0 ? round2((totProfit / totSales) * 100) : 0,
    total_orders: totOrders,
    cancelled_orders: totCancelled,
    void_rate_pct: (totOrders + totCancelled) > 0 ? round2((totCancelled / (totOrders + totCancelled)) * 100) : 0,
    total_discount: round2(totDiscount),
    discount_rate_pct: totSales > 0 ? round2((totDiscount / (totSales + totDiscount)) * 100) : 0,
    avg_order_value: totOrders > 0 ? round2(totSales / totOrders) : 0,
    waste_qty: round2(totWasteQty),
    waste_value: round2(totWasteVal),
    staff_benefit_qty: round2(totStaffBenQty),
    staff_benefit_value: round2(totStaffBenVal),
    waste_rate_pct: totSales > 0 ? round2((totWasteVal / totSales) * 100) : 0,
    cash_variance: round2(totCashVar)
  };

  const buildHourlySeries = (rows, minH, maxH) => {
    const byHour = new Map();
    for (const r of rows) {
      const h = Number(r.hour);
      const bId = Number(r.branch_id);
      if (!byHour.has(h)) byHour.set(h, { order_count: 0, revenue: 0, by_branch: [] });
      const slot = byHour.get(h);
      slot.order_count += Number(r.order_count || 0);
      slot.revenue += Number(r.revenue || 0);
      slot.by_branch.push({
        branch_id: bId,
        branch_name: branchMap.get(bId) || `สาขา #${bId}`,
        order_count: Number(r.order_count || 0),
        revenue: round2(r.revenue || 0)
      });
    }
    const list = [];
    let peak = null;
    for (let h = minH; h <= maxH; h++) {
      const s = byHour.get(h);
      const item = {
        hour: h,
        label: `${String(h).padStart(2, '0')}:00`,
        order_count: s ? s.order_count : 0,
        revenue: round2(s ? s.revenue : 0),
        by_branch: s ? s.by_branch.sort((a, b) => b.revenue - a.revenue) : []
      };
      list.push(item);
      if (item.revenue > 0 && (!peak || item.revenue > peak.revenue)) peak = item;
    }
    return { hourly_velocity: list, peak_hour: peak };
  };

  const activeHours = hourlyRows.map(r => Number(r.hour));
  const minHour = activeHours.length ? Math.min(6, ...activeHours) : 6;
  const maxHour = activeHours.length ? Math.max(21, ...activeHours) : 21;
  const { hourly_velocity: hourlyVelocity, peak_hour: peakHour } = buildHourlySeries(hourlyRows, minHour, maxHour);
  const hourlyByBranch = {};
  for (const bId of selectedIds) {
    const bRows = hourlyRows.filter(r => Number(r.branch_id) === bId);
    const bHours = bRows.map(r => Number(r.hour));
    const bMin = bHours.length ? Math.min(6, ...bHours) : 6;
    const bMax = bHours.length ? Math.max(21, ...bHours) : 21;
    hourlyByBranch[bId] = buildHourlySeries(bRows, bMin, bMax);
  }

  const dowLabels = { 1: 'จ.', 2: 'อ.', 3: 'พ.', 4: 'พฤ.', 5: 'ศ.', 6: 'ส.', 0: 'อา.' };
  const dowOrder = [1, 2, 3, 4, 5, 6, 0];
  const buildDowSeries = (rows) => {
    const byDow = new Map();
    for (const r of rows) {
      const dow = Number(r.dow);
      const bId = Number(r.branch_id);
      const activeDays = Number(r.active_days || 0);
      const totalRev = Number(r.total_revenue || 0);
      const totalOrd = Number(r.total_orders || 0);
      const avgRev = activeDays > 0 ? totalRev / activeDays : 0;
      const avgOrd = activeDays > 0 ? totalOrd / activeDays : 0;
      if (!byDow.has(dow)) byDow.set(dow, { avg_daily_revenue: 0, avg_daily_orders: 0, total_revenue: 0, active_days: 0, by_branch: [] });
      const slot = byDow.get(dow);
      slot.avg_daily_revenue += avgRev;
      slot.avg_daily_orders += avgOrd;
      slot.total_revenue += totalRev;
      slot.active_days = Math.max(slot.active_days, activeDays);
      slot.by_branch.push({
        branch_id: bId,
        branch_name: branchMap.get(bId) || `สาขา #${bId}`,
        avg_daily_revenue: round2(avgRev),
        avg_daily_orders: round2(avgOrd)
      });
    }
    return dowOrder.map(dow => {
      const s = byDow.get(dow);
      return {
        dow,
        label: dowLabels[dow],
        is_weekend: dow === 0 || dow === 5 || dow === 6,
        active_days: s ? s.active_days : 0,
        total_revenue: round2(s ? s.total_revenue : 0),
        avg_daily_revenue: round2(s ? s.avg_daily_revenue : 0),
        avg_daily_orders: round2(s ? s.avg_daily_orders : 0),
        by_branch: s ? s.by_branch.sort((a, b) => b.avg_daily_revenue - a.avg_daily_revenue) : []
      };
    });
  };

  const dayOfWeekTrend = buildDowSeries(dowRows);
  const dowByBranch = {};
  for (const bId of selectedIds) {
    dowByBranch[bId] = buildDowSeries(dowRows.filter(r => Number(r.branch_id) === bId));
  }

  const formatExpenseList = (catMap, expTotal, salesTotal) => Array.from((catMap || new Map()).values())
    .map(c => ({
      ...c,
      amount: round2(c.amount),
      pct_of_expenses: expTotal > 0 ? round2((c.amount / expTotal) * 100) : 0,
      pct_of_sales: salesTotal > 0 ? round2((c.amount / salesTotal) * 100) : 0
    }))
    .sort((a, b) => b.amount - a.amount);

  const expenseBreakdown = formatExpenseList(categoryAgg, totExp, totSales);
  const expenseBreakdownByBranch = {};
  for (const b of branchesData) {
    expenseBreakdownByBranch[b.branch_id] = formatExpenseList(
      categoryAggByBranch.get(b.branch_id),
      b.total_expenses,
      b.total_sales
    );
  }

  const uomMap = {};
  for (const m of menuUomRows) uomMap[Number(m.id)] = m.uom;
  const stockParRecommendations = computeBranchStockPar({
    branchMap,
    activeDayRows: parActiveDayRows,
    orderItemRows: parOrderItemRows,
    wasteRows: parWasteRows,
    uomMap
  });

  return {
    period,
    available_branches: availableBranches,
    selected_branch_ids: selectedIds,
    totals,
    branches: branchesData,
    hourly_velocity: hourlyVelocity,
    peak_hour: peakHour,
    hourly_by_branch: hourlyByBranch,
    day_of_week_trend: dayOfWeekTrend,
    dow_by_branch: dowByBranch,
    dow_source_label: dowSourceLabel,
    expense_breakdown: expenseBreakdown,
    expense_breakdown_by_branch: expenseBreakdownByBranch,
    stock_par_recommendations: stockParRecommendations,
    par_window: { start_date: parStart, end_date: parEndIncl }
  };
}

module.exports = {
  getDailyReport,
  getMonthlyReport,
  getYearlyReport,
  getTopItems,
  getSummary,
  getBranchComparison,
  _internal: { resolvePeriodWindow, classifyExpenseGroup, calcGrowthPct, computeBranchStockPar }
};

