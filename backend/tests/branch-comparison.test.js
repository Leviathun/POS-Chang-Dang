const assert = require('assert');
const { _internal } = require('../services/reports');

const {
  resolvePeriodWindow,
  classifyExpenseGroup,
  calcGrowthPct,
  computeBranchStockPar
} = _internal;

// 1. Period windows (month rollover, daily, yearly)
const jan = resolvePeriodWindow({ period_mode: 'monthly', month: '2026-01' });
assert.strictEqual(jan.start_date, '2026-01-01');
assert.strictEqual(jan.end_date_excl, '2026-02-01');
assert.strictEqual(jan.end_date_incl, '2026-01-31');
assert.strictEqual(jan.prev_start_date, '2025-12-01');
assert.strictEqual(jan.prev_end_date_excl, '2026-01-01');

const day = resolvePeriodWindow({ period_mode: 'daily', date: '2026-03-01' });
assert.strictEqual(day.prev_start_date, '2026-02-28');
assert.strictEqual(day.end_date_excl, '2026-03-02');

const yr = resolvePeriodWindow({ period_mode: 'yearly', year: '2026' });
assert.strictEqual(yr.start_date, '2026-01-01');
assert.strictEqual(yr.prev_start_date, '2025-01-01');

// 2. Expense classification for Prime Cost (COGS + Labor)
assert.deepStrictEqual(classifyExpenseGroup('raw_materials', ''), { group: 'cogs', isCk: true });
assert.deepStrictEqual(classifyExpenseGroup('other', 'เบิกของจากครัวกลาง #REQ-1'), { group: 'cogs', isCk: true });
assert.deepStrictEqual(classifyExpenseGroup('raw_chicken', ''), { group: 'cogs', isCk: false });
assert.deepStrictEqual(classifyExpenseGroup('salary', ''), { group: 'labor', isCk: false });
assert.deepStrictEqual(classifyExpenseGroup('utility_bills', ''), { group: 'utilities', isCk: false });

// 3. Growth % edge cases
assert.strictEqual(calcGrowthPct(120, 100), 20);
assert.strictEqual(calcGrowthPct(0, 0), 0);
assert.strictEqual(calcGrowthPct(500, 0), null);
assert.strictEqual(calcGrowthPct(-50, -100), 50); // loss narrowed by 50%

// 4. Dynamic Daily Stock Par (Weekday vs Weekend + Waste buffer reduction)
const branchMap = new Map([[1, 'สาขาหลัก']]);
const activeDayRows = [
  { branch_id: 1, d: '2026-11-02', dow: 1 }, // Mon
  { branch_id: 1, d: '2026-11-03', dow: 2 }, // Tue
  { branch_id: 1, d: '2026-11-06', dow: 5 }, // Fri
  { branch_id: 1, d: '2026-11-07', dow: 6 }  // Sat
];
const orderItemRows = [
  // น่องไก่เล็ก: 20/weekday, 40/weekend, low waste -> +10% buffer
  { branch_id: 1, dow: 1, menu_item_id: 10, item_name: 'น่องไก่เล็ก', quantity: 20, options: null },
  { branch_id: 1, dow: 2, menu_item_id: 10, item_name: 'น่องไก่เล็ก', quantity: 20, options: null },
  { branch_id: 1, dow: 5, menu_item_id: 10, item_name: 'น่องไก่เล็ก', quantity: 40, options: null },
  { branch_id: 1, dow: 6, menu_item_id: 10, item_name: 'น่องไก่เล็ก', quantity: 40, options: null },
  // สะโพกไก่: 10/weekday, 20/weekend, high waste (20 pcs -> 25% waste ratio) -> 0% buffer & 'reduce'
  { branch_id: 1, dow: 1, menu_item_id: 11, item_name: 'สะโพกไก่', quantity: 10, options: null },
  { branch_id: 1, dow: 2, menu_item_id: 11, item_name: 'สะโพกไก่', quantity: 10, options: null },
  { branch_id: 1, dow: 5, menu_item_id: 11, item_name: 'สะโพกไก่', quantity: 20, options: null },
  { branch_id: 1, dow: 6, menu_item_id: 11, item_name: 'สะโพกไก่', quantity: 20, options: null }
];
const wasteRows = [
  { branch_id: 1, menu_item_id: 11, item_name: 'สะโพกไก่', waste_qty: 20 }
];
const par = computeBranchStockPar({ branchMap, activeDayRows, orderItemRows, wasteRows, uomMap: { 10: 'ชิ้น', 11: 'ชิ้น' } });

const drumstick = par.find(x => x.menu_item_id === 10);
assert.strictEqual(drumstick.weekday_avg_sold, 20);
assert.strictEqual(drumstick.weekend_avg_sold, 40);
assert.strictEqual(drumstick.recommended_weekday_par, 22); // ceil(20 * 1.1)
assert.strictEqual(drumstick.recommended_weekend_par, 44); // ceil(40 * 1.1)
assert.strictEqual(drumstick.status, 'healthy');

const thigh = par.find(x => x.menu_item_id === 11);
assert.strictEqual(thigh.status, 'reduce');
assert.strictEqual(thigh.recommended_weekday_par, 10); // 0% buffer when waste >= 10%
assert.strictEqual(thigh.recommended_weekend_par, 20);

console.log('✅ branch-comparison unit checks passed');
