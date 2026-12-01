<template>
  <div class="bca-root flex flex-col gap-lg">
    <!-- Period Selector (Reuses shared DatePeriodFilter) -->
    <DatePeriodFilter
      v-model:period-mode="periodMode"
      v-model:selected-date="selectedDate"
      v-model:selected-month="selectedMonth"
      v-model:selected-year="selectedYear"
      :show-time-filter="false"
      :branches="[]"
      @change="loadComparison"
    />

    <!-- Block 1: Multi-Branch Selector Pills -->
    <div class="card bca-toolbar-card">
      <div class="flex flex-between align-center flex-wrap gap-sm">
        <div class="flex align-center gap-xs flex-wrap">
          <span class="text-sm font-bold flex align-center gap-xs" style="color: var(--text-primary); margin-right: 4px;">
            <i class="fa-solid fa-store" style="color: var(--primary);"></i>
            <span>เลือกสาขาเปรียบเทียบ:</span>
          </span>
          <button
            type="button"
            class="filter-pill"
            :class="{ active: isAllSelected }"
            @click="selectAllBranches"
          >
            <i v-if="isAllSelected" class="fa-solid fa-check"></i>
            ทุกสาขา ({{ branchOptions.length }})
          </button>
          <button
            v-for="b in branchOptions"
            :key="b.id"
            type="button"
            class="filter-pill"
            :class="{ active: selectedBranchIds.includes(b.id) }"
            @click="toggleBranch(b.id)"
          >
            <i v-if="selectedBranchIds.includes(b.id)" class="fa-solid fa-check"></i>
            {{ b.name }}
          </button>
        </div>
        <button
          type="button"
          class="btn btn-secondary bca-compact-btn"
          :disabled="loading"
          @click="loadComparison"
        >
          <i class="fa-solid fa-rotate" :class="{ 'fa-spin': loading }"></i> รีเฟรช
        </button>
      </div>
    </div>

    <!-- Loading Skeleton -->
    <div v-if="loading" class="flex flex-col gap-lg">
      <div class="bca-kpi-grid">
        <div v-for="i in 4" :key="'sk-kpi-' + i" class="card">
          <div class="skeleton mb-sm" style="height: 14px; width: 55%; border-radius: 4px;"></div>
          <div class="skeleton mb-sm" style="height: 28px; width: 75%; border-radius: 6px;"></div>
          <div class="skeleton" style="height: 12px; width: 90%; border-radius: 4px;"></div>
        </div>
      </div>
      <div class="card">
        <div class="skeleton mb-md" style="height: 20px; width: 220px; border-radius: 4px;"></div>
        <div v-for="r in 3" :key="'sk-bar-' + r" class="skeleton mb-sm" style="height: 46px; width: 100%; border-radius: 8px;"></div>
      </div>
    </div>

    <!-- Error State -->
    <div v-else-if="errorMsg" class="card text-center">
      <i class="fa-solid fa-triangle-exclamation text-danger mb-sm" style="font-size: 1.75rem;"></i>
      <div class="font-bold text-sm mb-md" style="color: var(--danger);">{{ errorMsg }}</div>
      <button type="button" class="btn btn-secondary" @click="loadComparison">ลองใหม่อีกครั้ง</button>
    </div>

    <!-- Main Analytics Content -->
    <template v-else-if="report">
      <!-- Scope Strip for Block 2 KPI Cards -->
      <div class="flex flex-between align-center flex-wrap gap-xs bca-section-label">
        <div class="flex align-center gap-xs flex-wrap">
          <span class="badge badge-primary">
            <i class="fa-solid fa-layer-group"></i>
            {{ isMultiBranch ? `ภาพรวมรวม ${report.branches.length} สาขาที่เลือก` : `ภาพรวมสาขา: ${singleBranchName}` }}
          </span>
          <span class="text-xs text-secondary">
            {{ formatDate(report.period?.start_date) }} – {{ formatDate(report.period?.end_date_incl) }}
          </span>
        </div>
        <span v-if="isMultiBranch" class="text-xs text-secondary">
          แสดงยอดรวมด้านบน พร้อมแยกยอดแต่ละสาขาในการ์ด
        </span>
      </div>

      <!-- Block 2: 4 KPI Summary Cards (All Crisp White Cards) -->
      <div class="bca-kpi-grid">
        <!-- 1. Total Sales -->
        <div class="card bca-kpi-card" style="border-top: 3px solid var(--success);">
          <div>
            <div class="flex flex-between align-center gap-xs mb-xs">
              <span class="text-xs font-bold text-secondary flex align-center gap-xs">
                <i class="fa-solid fa-sack-dollar text-success"></i>
                {{ isMultiBranch ? 'ยอดขายรวมทุกสาขา' : 'ยอดขายสุทธิ' }}
                <span class="bca-tip-wrap" @mouseenter="activeInfoTip = 'sales'" @mouseleave="activeInfoTip = null" @click.stop>
                  <button type="button" class="bca-info-btn" aria-label="อธิบายตัวเลขยอดขายและเปอร์เซ็นต์เปรียบเทียบ" @click="toggleInfoTip('sales')">
                    <i class="fa-solid fa-circle-info"></i>
                  </button>
                  <div v-if="activeInfoTip === 'sales'" class="bca-tip-pop">
                    <div class="font-bold text-xs mb-xs" style="color: var(--primary);">{{ INFO_TIPS.sales.title }}</div>
                    <div class="text-xs text-secondary">{{ INFO_TIPS.sales.body }}</div>
                    <div class="text-xs font-bold mt-xs text-success">{{ INFO_TIPS.sales.goal }}</div>
                  </div>
                </span>
              </span>
              <span v-if="totals.sales_growth_pct !== null && totals.sales_growth_pct !== undefined" class="badge badge-sm tabular-nums" :class="totals.sales_growth_pct >= 0 ? 'badge-success' : 'badge-danger'">
                {{ totals.sales_growth_pct >= 0 ? '+' : '' }}{{ totals.sales_growth_pct }}%
              </span>
            </div>
            <div class="text-xl font-bold text-success tabular-nums mb-xs">
              {{ formatCurrency(totals.total_sales) }}
            </div>
            <div class="text-xs text-secondary tabular-nums flex flex-between flex-wrap gap-xs">
              <span>{{ formatNumber(totals.total_orders) }} บิล · เฉลี่ย {{ formatCurrency(totals.avg_order_value) }}</span>
              <span class="text-muted">{{ report.period?.prev_label }} (ยิ่งสูงยิ่งดี)</span>
            </div>
          </div>
          <div v-if="isMultiBranch" class="bca-kpi-breakdown">
            <div v-for="b in report.branches" :key="'ks-' + b.branch_id" class="flex flex-between align-center gap-xs text-xs tabular-nums">
              <span class="text-secondary bca-truncate">{{ b.branch_name }}</span>
              <strong class="text-success">{{ formatCurrency(b.total_sales) }}</strong>
            </div>
          </div>
        </div>

        <!-- 2. Total Expenses -->
        <div class="card bca-kpi-card" style="border-top: 3px solid var(--accent-dark);">
          <div>
            <div class="flex flex-between align-center gap-xs mb-xs">
              <span class="text-xs font-bold text-secondary flex align-center gap-xs">
                <i class="fa-solid fa-wallet" style="color: var(--accent-dark);"></i>
                {{ isMultiBranch ? 'ค่าใช้จ่ายรวมทุกสาขา' : 'ค่าใช้จ่ายรวม' }}
              </span>
              <span class="badge badge-sm badge-warning tabular-nums">
                {{ totals.total_sales > 0 ? ((totals.total_expenses / totals.total_sales) * 100).toFixed(1) : '0.0' }}% ยอดขาย
              </span>
            </div>
            <div class="text-xl font-bold tabular-nums mb-xs" style="color: var(--accent-dark);">
              {{ formatCurrency(totals.total_expenses) }}
            </div>
            <div class="text-xs text-secondary tabular-nums">
              วัตถุดิบ {{ formatCurrency(totals.cogs_cost) }} · ค่าแรง {{ formatCurrency(totals.labor_cost) }} (ยิ่งต่ำยิ่งดี)
            </div>
          </div>
          <div v-if="isMultiBranch" class="bca-kpi-breakdown">
            <div v-for="b in report.branches" :key="'ke-' + b.branch_id" class="flex flex-between align-center gap-xs text-xs tabular-nums">
              <span class="text-secondary bca-truncate">{{ b.branch_name }}</span>
              <strong style="color: var(--accent-dark);">{{ formatCurrency(b.total_expenses) }}</strong>
            </div>
          </div>
        </div>

        <!-- 3. Net Profit -->
        <div class="card bca-kpi-card" :style="{ borderTop: `3px solid ${totals.net_profit >= 0 ? 'var(--primary)' : 'var(--danger)'}` }">
          <div>
            <div class="flex flex-between align-center gap-xs mb-xs">
              <span class="text-xs font-bold text-secondary flex align-center gap-xs">
                <i class="fa-solid fa-scale-balanced" :style="{ color: totals.net_profit >= 0 ? 'var(--primary)' : 'var(--danger)' }"></i>
                {{ isMultiBranch ? 'กำไรสุทธิรวมทุกสาขา' : 'กำไรสุทธิ' }}
                <span class="bca-tip-wrap" @mouseenter="activeInfoTip = 'margin'" @mouseleave="activeInfoTip = null" @click.stop>
                  <button type="button" class="bca-info-btn" aria-label="อธิบายอัตรากำไร Margin" @click="toggleInfoTip('margin')">
                    <i class="fa-solid fa-circle-info"></i>
                  </button>
                  <div v-if="activeInfoTip === 'margin'" class="bca-tip-pop">
                    <div class="font-bold text-xs mb-xs" style="color: var(--primary);">{{ INFO_TIPS.margin.title }}</div>
                    <div class="text-xs text-secondary">{{ INFO_TIPS.margin.body }}</div>
                    <div class="text-xs font-bold mt-xs text-success">{{ INFO_TIPS.margin.goal }}</div>
                  </div>
                </span>
              </span>
              <span class="badge badge-sm tabular-nums" :class="totals.net_profit >= 0 ? 'badge-success' : 'badge-danger'">
                อัตรากำไร {{ totals.profit_margin_pct }}%
              </span>
            </div>
            <div class="text-xl font-bold tabular-nums mb-xs" :style="{ color: totals.net_profit >= 0 ? 'var(--primary)' : 'var(--danger)' }">
              {{ formatSignedCurrency(totals.net_profit) }}
            </div>
            <div class="text-xs text-secondary tabular-nums flex flex-between flex-wrap gap-xs">
              <span>เป้า: อัตรากำไร ≥20% (ยิ่งสูงยิ่งดี)</span>
              <span v-if="totals.profit_growth_pct !== null && totals.profit_growth_pct !== undefined" :class="totals.profit_growth_pct >= 0 ? 'text-success font-bold' : 'text-danger font-bold'">
                {{ totals.profit_growth_pct >= 0 ? '+' : '' }}{{ totals.profit_growth_pct }}%
              </span>
            </div>
          </div>
          <div v-if="isMultiBranch" class="bca-kpi-breakdown">
            <div v-for="b in report.branches" :key="'kp-' + b.branch_id" class="flex flex-between align-center gap-xs text-xs tabular-nums">
              <span class="text-secondary bca-truncate">{{ b.branch_name }}</span>
              <strong :style="{ color: b.net_profit >= 0 ? 'var(--primary)' : 'var(--danger)' }">{{ formatSignedCurrency(b.net_profit) }}</strong>
            </div>
          </div>
        </div>

        <!-- 4. Prime Cost % -->
        <div class="card bca-kpi-card" :style="{ borderTop: `3px solid ${totals.total_sales > 0 ? primeCostColor(totals.prime_cost_pct) : 'var(--border-color-light)'}` }">
          <div>
            <div class="flex flex-between align-center gap-xs mb-xs">
              <span class="text-xs font-bold text-secondary flex align-center gap-xs">
                <i class="fa-solid fa-fire-flame-curved" :style="{ color: totals.total_sales > 0 ? primeCostColor(totals.prime_cost_pct) : 'var(--text-tertiary)' }"></i>
                ต้นทุนหลัก (Prime Cost)
                <span class="bca-tip-wrap" @mouseenter="activeInfoTip = 'prime'" @mouseleave="activeInfoTip = null" @click.stop>
                  <button type="button" class="bca-info-btn" aria-label="อธิบายต้นทุนหลัก Prime Cost" @click="toggleInfoTip('prime')">
                    <i class="fa-solid fa-circle-info"></i>
                  </button>
                  <div v-if="activeInfoTip === 'prime'" class="bca-tip-pop bca-tip-right">
                    <div class="font-bold text-xs mb-xs" style="color: var(--primary);">{{ INFO_TIPS.prime.title }}</div>
                    <div class="text-xs text-secondary">{{ INFO_TIPS.prime.body }}</div>
                    <div class="text-xs font-bold mt-xs text-success">{{ INFO_TIPS.prime.goal }}</div>
                  </div>
                </span>
              </span>
              <span class="badge badge-sm" :class="totals.total_sales > 0 ? primeCostBadge(totals.prime_cost_pct) : 'badge-neutral'">
                {{ totals.total_sales > 0 ? primeCostLabel(totals.prime_cost_pct) : 'ยังไม่มียอดขาย' }}
              </span>
            </div>
            <div class="text-xl font-bold tabular-nums mb-xs" :style="{ color: totals.total_sales > 0 ? primeCostColor(totals.prime_cost_pct) : 'var(--text-tertiary)' }">
              {{ totals.total_sales > 0 ? totals.prime_cost_pct + '%' : '-' }}
            </div>
            <div class="text-xs text-secondary tabular-nums">
              วัตถุดิบ {{ pctOfSales(totals.cogs_cost, totals.total_sales) }}% + ค่าแรง {{ pctOfSales(totals.labor_cost, totals.total_sales) }}% · เป้า: ต่ำกว่า 60%
            </div>
          </div>
          <div v-if="isMultiBranch" class="bca-kpi-breakdown">
            <div v-for="b in report.branches" :key="'kpc-' + b.branch_id" class="flex flex-between align-center gap-xs text-xs tabular-nums">
              <span class="text-secondary bca-truncate">{{ b.branch_name }}</span>
              <strong :style="{ color: b.total_sales > 0 ? primeCostColor(b.prime_cost_pct) : 'var(--text-tertiary)' }">
                {{ b.total_sales > 0 ? b.prime_cost_pct + '%' : '-' }}
              </strong>
            </div>
          </div>
        </div>
      </div>

      <!-- Block 3: Branch Comparison Bar Chart + Benchmark Table (Desktop Table / Mobile Cards) -->
      <div class="card">
        <div class="card-header-clean mb-md bca-card-head">
          <div>
            <div class="card-title-clean flex align-center gap-xs">
              <i class="fa-solid fa-chart-column" style="color: var(--primary);"></i>
              <span>เปรียบเทียบยอดขาย ค่าใช้จ่าย และกำไรสุทธิรายสาขา</span>
            </div>
            <div class="text-xs text-secondary mt-xs">
              ช่วงข้อมูล {{ formatDate(report.period?.start_date) }} – {{ formatDate(report.period?.end_date_incl) }} ({{ report.branches.length }} สาขา)
            </div>
          </div>
          <div class="flex align-center gap-md flex-wrap text-xs font-bold">
            <span class="flex align-center gap-xs"><span class="bca-dot" style="background: var(--success);"></span>ยอดขาย</span>
            <span class="flex align-center gap-xs"><span class="bca-dot" style="background: var(--accent);"></span>ค่าใช้จ่าย</span>
            <span class="flex align-center gap-xs"><span class="bca-dot" style="background: var(--primary);"></span>กำไรสุทธิ</span>
          </div>
        </div>

        <div v-if="report.branches.length === 0" class="text-center text-secondary bca-empty-box text-sm">
          ไม่พบข้อมูลสาขาในช่วงเวลาที่เลือก
        </div>

        <template v-else>
          <!-- Diner Grouped Horizontal Bar Chart (Crisp White Sub-Cards) -->
          <div class="flex flex-col gap-md mb-lg">
            <div v-for="b in report.branches" :key="b.branch_id" class="bca-white-box">
              <div class="flex flex-between align-center flex-wrap gap-xs mb-sm">
                <div class="flex align-center gap-xs flex-wrap">
                  <strong class="text-base" style="color: var(--text-primary);">{{ b.branch_name }}</strong>
                  <span class="badge badge-sm tabular-nums" :class="b.total_sales === 0 ? 'badge-neutral' : (b.net_profit >= 0 ? 'badge-success' : 'badge-danger')">
                    {{ b.total_sales > 0 ? `อัตรากำไร ${b.profit_margin_pct}%` : 'ยังไม่มียอดขาย' }}
                  </span>
                  <span v-if="b.total_sales > 0" class="badge badge-sm tabular-nums" :class="primeCostBadge(b.prime_cost_pct)">
                    ต้นทุนหลัก {{ b.prime_cost_pct }}%
                  </span>
                </div>
                <div class="text-xs text-secondary tabular-nums">
                  {{ formatNumber(b.total_orders) }} บิล · เฉลี่ย {{ formatCurrency(b.avg_order_value) }}/บิล
                </div>
              </div>

              <div class="flex flex-col gap-xs">
                <div class="bca-bar-line">
                  <span class="text-xs text-secondary">ยอดขาย</span>
                  <div class="bca-bar-track">
                    <div class="bca-bar-fill" style="background: var(--success);" :style="{ width: barWidthPct(b.total_sales, maxBranchMetric) }"></div>
                  </div>
                  <span class="bca-bar-val text-sm font-bold text-success tabular-nums">{{ formatCurrency(b.total_sales) }}</span>
                </div>

                <div class="bca-bar-line">
                  <span class="text-xs text-secondary">ค่าใช้จ่าย</span>
                  <div class="bca-bar-track">
                    <div class="bca-bar-fill" style="background: var(--accent);" :style="{ width: barWidthPct(b.total_expenses, maxBranchMetric) }"></div>
                  </div>
                  <span class="bca-bar-val text-sm font-bold tabular-nums" style="color: var(--accent-dark);">{{ formatCurrency(b.total_expenses) }}</span>
                </div>

                <div class="bca-bar-line">
                  <span class="text-xs text-secondary">{{ b.net_profit >= 0 ? 'กำไรสุทธิ' : 'ขาดทุนสุทธิ' }}</span>
                  <div class="bca-bar-track">
                    <div
                      class="bca-bar-fill"
                      :style="{
                        width: barWidthPct(Math.abs(b.net_profit), maxBranchMetric),
                        background: b.net_profit >= 0 ? 'var(--primary)' : 'var(--danger)'
                      }"
                    ></div>
                  </div>
                  <span class="bca-bar-val text-sm font-bold tabular-nums" :style="{ color: b.net_profit >= 0 ? 'var(--primary)' : 'var(--danger)' }">
                    {{ formatSignedCurrency(b.net_profit) }}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <!-- Desktop Full-Width Benchmark Table -->
          <div class="table-responsive bca-desktop-only">
            <table class="table bca-table">
              <thead>
                <tr>
                  <th class="text-left">สาขา</th>
                  <th class="text-right">ยอดขาย</th>
                  <th class="text-right">ค่าใช้จ่าย (ครัวกลาง/ร้าน)</th>
                  <th class="text-right">กำไรสุทธิ</th>
                  <th class="text-right">ต้นทุนหลัก (เป้า ≤60%)</th>
                  <th class="text-right">เฉลี่ย/บิล</th>
                  <th class="text-right">ส่วนต่างลิ้นชัก</th>
                  <th class="text-right">ยกเลิก / ส่วนลด</th>
                  <th class="text-right">ของเสีย</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="b in report.branches" :key="'tbl-' + b.branch_id" class="table-row-hover">
                  <td class="text-left">
                    <div class="font-bold text-sm" style="color: var(--text-primary);">{{ b.branch_name }}</div>
                    <div class="text-xs text-secondary">ช่องทางหลัก: {{ b.dominant_channel }}</div>
                  </td>
                  <td class="text-right tabular-nums">
                    <div class="font-bold text-success">{{ formatCurrency(b.total_sales) }}</div>
                    <div v-if="b.sales_growth_pct !== null" class="text-xs" :class="b.sales_growth_pct >= 0 ? 'text-success' : 'text-danger'">
                      {{ b.sales_growth_pct >= 0 ? '+' : '' }}{{ b.sales_growth_pct }}% {{ report.period?.prev_label }}
                    </div>
                  </td>
                  <td class="text-right tabular-nums">
                    <div class="font-bold" style="color: var(--accent-dark);">{{ formatCurrency(b.total_expenses) }}</div>
                    <div class="text-xs text-secondary">กลาง {{ formatCurrency(b.ck_cost) }} · ร้าน {{ formatCurrency(b.direct_store_expenses) }}</div>
                  </td>
                  <td class="text-right tabular-nums">
                    <div class="font-bold" :style="{ color: b.net_profit >= 0 ? 'var(--primary)' : 'var(--danger)' }">
                      {{ formatSignedCurrency(b.net_profit) }}
                    </div>
                    <div class="text-xs text-secondary">{{ b.total_sales > 0 ? `อัตรากำไร ${b.profit_margin_pct}%` : 'ยังไม่มียอดขาย' }}</div>
                  </td>
                  <td class="text-right tabular-nums">
                    <span v-if="b.total_sales > 0" class="badge badge-sm" :class="primeCostBadge(b.prime_cost_pct)">{{ b.prime_cost_pct }}%</span>
                    <span v-else class="badge badge-sm badge-neutral">-</span>
                  </td>
                  <td class="text-right tabular-nums">
                    <div class="font-bold">{{ formatCurrency(b.avg_order_value) }}</div>
                    <div class="text-xs text-secondary">{{ formatNumber(b.total_orders) }} บิล</div>
                  </td>
                  <td class="text-right tabular-nums">
                    <template v-if="b.closed_drawer_sessions > 0">
                      <span class="font-bold" :style="{ color: b.cash_variance < 0 ? 'var(--danger)' : (b.cash_variance > 0 ? 'var(--accent-dark)' : 'var(--success)') }">
                        {{ formatSignedCurrency(b.cash_variance) }}
                      </span>
                      <div class="text-xs text-secondary">{{ b.closed_drawer_sessions }} รอบปิดกะ</div>
                    </template>
                    <span v-else class="text-xs text-muted">ยังไม่ปิดกะ</span>
                  </td>
                  <td class="text-right tabular-nums">
                    <div class="text-sm" :style="{ color: b.void_rate_pct > 3 ? 'var(--danger)' : 'var(--text-primary)' }">
                      ยกเลิก {{ b.cancelled_orders }} บิล ({{ b.void_rate_pct }}%)
                    </div>
                    <div class="text-xs text-secondary">ลด {{ formatCurrency(b.total_discount) }}</div>
                  </td>
                  <td class="text-right tabular-nums">
                    <div class="font-bold" :style="{ color: b.waste_rate_pct > 3 ? 'var(--danger)' : 'var(--text-primary)' }">
                      {{ formatCurrency(b.waste_value) }}
                    </div>
                    <div class="text-xs text-secondary">{{ formatNumber(b.waste_qty) }} ชิ้น ({{ b.waste_rate_pct }}%)</div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <!-- Mobile & Tablet Stacked Benchmark Cards -->
          <div class="bca-mobile-only flex flex-col gap-md">
            <div v-for="b in report.branches" :key="'mb-' + b.branch_id" class="bca-white-box">
              <div class="flex flex-between align-center flex-wrap gap-xs mb-sm bca-subhead">
                <div>
                  <div class="font-bold text-base" style="color: var(--text-primary);">{{ b.branch_name }}</div>
                  <div class="text-xs text-secondary">ช่องทางหลัก: {{ b.dominant_channel }} · {{ formatNumber(b.total_orders) }} บิล</div>
                </div>
                <span v-if="b.total_sales > 0" class="badge badge-sm tabular-nums" :class="primeCostBadge(b.prime_cost_pct)">ต้นทุนหลัก {{ b.prime_cost_pct }}%</span>
                <span v-else class="badge badge-sm badge-neutral">ยังไม่มียอดขาย</span>
              </div>
              <div class="bca-mobile-kv-grid tabular-nums">
                <div>
                  <div class="text-xs text-secondary">ยอดขายสุทธิ</div>
                  <div class="font-bold text-sm text-success">{{ formatCurrency(b.total_sales) }}</div>
                  <div v-if="b.sales_growth_pct !== null" class="text-xxs" :class="b.sales_growth_pct >= 0 ? 'text-success' : 'text-danger'">
                    {{ b.sales_growth_pct >= 0 ? '+' : '' }}{{ b.sales_growth_pct }}% {{ report.period?.prev_label }}
                  </div>
                </div>
                <div>
                  <div class="text-xs text-secondary">ค่าใช้จ่ายรวม</div>
                  <div class="font-bold text-sm" style="color: var(--accent-dark);">{{ formatCurrency(b.total_expenses) }}</div>
                </div>
                <div>
                  <div class="text-xs text-secondary">กำไรสุทธิ ({{ b.total_sales > 0 ? `อัตรากำไร ${b.profit_margin_pct}%` : 'ยังไม่มียอดขาย' }})</div>
                  <div class="font-bold text-sm" :style="{ color: b.net_profit >= 0 ? 'var(--primary)' : 'var(--danger)' }">{{ formatSignedCurrency(b.net_profit) }}</div>
                </div>
                <div>
                  <div class="text-xs text-secondary">เฉลี่ย/บิล</div>
                  <div class="font-bold text-sm">{{ formatCurrency(b.avg_order_value) }}</div>
                </div>
                <div>
                  <div class="text-xs text-secondary">ส่วนต่างลิ้นชัก</div>
                  <div class="font-bold text-sm" :style="{ color: b.cash_variance < 0 ? 'var(--danger)' : (b.cash_variance > 0 ? 'var(--accent-dark)' : 'var(--success)') }">
                    {{ b.closed_drawer_sessions > 0 ? formatSignedCurrency(b.cash_variance) : 'ยังไม่ปิดกะ' }}
                  </div>
                </div>
                <div>
                  <div class="text-xs text-secondary">ยกเลิก / ส่วนลด</div>
                  <div class="text-sm">{{ b.cancelled_orders }} บิล ({{ b.void_rate_pct }}%) · ลด {{ formatCurrency(b.total_discount) }}</div>
                </div>
                <div>
                  <div class="text-xs text-secondary">ครัวกลาง / ค่าใช้จ่ายร้าน</div>
                  <div class="text-xs text-secondary">{{ formatCurrency(b.ck_cost) }} / {{ formatCurrency(b.direct_store_expenses) }}</div>
                </div>
                <div>
                  <div class="text-xs text-secondary">ของเสีย</div>
                  <div class="font-bold text-sm" :style="{ color: b.waste_rate_pct > 3 ? 'var(--danger)' : 'var(--text-primary)' }">
                    {{ formatCurrency(b.waste_value) }} ({{ formatNumber(b.waste_qty) }} ชิ้น)
                  </div>
                </div>
              </div>
            </div>
          </div>
        </template>
      </div>

      <!-- Focus Branch Switcher for Deep-Dive Sections (Blocks 4 & 5) -->
      <div class="card bca-toolbar-card">
        <div class="flex flex-between align-center flex-wrap gap-sm">
          <div class="flex align-center gap-xs flex-wrap">
            <span class="text-sm font-bold flex align-center gap-xs" style="color: var(--text-primary);">
              <i class="fa-solid fa-magnifying-glass-chart" style="color: var(--primary);"></i>
              <span>เจาะลึกช่วงเวลา รายจ่าย และสต็อกของสาขา:</span>
            </span>
            <template v-if="isMultiBranch">
              <button
                type="button"
                class="filter-pill"
                :class="{ active: focusBranchId === 'all' }"
                @click="setFocusBranch('all')"
              >
                รวม {{ report.branches.length }} สาขาที่เลือก
              </button>
              <button
                v-for="b in report.branches"
                :key="'focus-' + b.branch_id"
                type="button"
                class="filter-pill"
                :class="{ active: focusBranchId === b.branch_id }"
                @click="setFocusBranch(b.branch_id)"
              >
                {{ b.branch_name }}
              </button>
            </template>
            <span v-else class="badge badge-primary">{{ focusScopeLabel }}</span>
          </div>
          <span class="text-xs text-secondary">
            {{ focusBranchId === 'all' && isMultiBranch ? 'กดเลือกสาขาเพื่อดูพฤติกรรมเฉพาะสาขานั้น' : `การ์ดด้านล่างทั้งหมดแสดงข้อมูลของ ${focusScopeLabel}` }}
          </span>
        </div>
      </div>

      <!-- Block 4: Peak Hours & Day-of-Week Trend (2-Column Responsive Grid) -->
      <div class="bca-two-col">
        <!-- 4A: Peak Hours Velocity -->
        <div class="card bca-chart-card flex flex-col gap-md">
          <div class="flex flex-between align-center flex-wrap gap-xs bca-card-head bca-chart-head">
            <div class="flex align-center gap-xs flex-wrap" style="min-width: 0;">
              <div class="card-title-clean flex align-center gap-xs">
                <i class="fa-solid fa-clock" style="color: var(--primary);"></i>
                <span>ช่วงเวลาขายดี</span>
              </div>
              <span class="badge badge-sm badge-neutral">{{ focusScopeLabel }}</span>
            </div>
            <span v-if="activePeakHour" class="badge badge-primary tabular-nums">
              <i class="fa-solid fa-fire"></i> พีคสุด {{ activePeakHour.label }} ({{ formatCurrency(activePeakHour.revenue) }})
            </span>
          </div>

          <!-- Always-rendered fixed-height detail box (Pinned Header + Scrollable Branch List) -->
          <div class="bca-detail-strip tabular-nums">
            <template v-if="activeHourlyDetail">
              <div class="bca-detail-head flex flex-between align-center flex-wrap gap-xs">
                <span class="font-bold text-sm" style="color: var(--primary);">
                  เวลา {{ activeHourlyDetail.label }} – {{ String(activeHourlyDetail.hour + 1).padStart(2, '0') }}:00
                </span>
                <span class="text-sm">
                  ยอดขาย <strong>{{ formatCurrency(activeHourlyDetail.revenue) }}</strong> · <strong>{{ formatNumber(activeHourlyDetail.order_count) }}</strong> บิล
                </span>
              </div>
              <div class="bca-detail-scroll">
                <div v-if="focusBranchId === 'all' && isMultiBranch && activeHourlyDetail.by_branch?.length" class="flex flex-wrap gap-sm text-xs text-secondary">
                  <span v-for="bb in activeHourlyDetail.by_branch" :key="'hb-' + bb.branch_id">
                    {{ bb.branch_name }}: <strong style="color: var(--text-primary);">{{ formatCurrency(bb.revenue) }}</strong> ({{ bb.order_count }} บิล)
                  </span>
                </div>
                <div v-else class="text-xs text-muted">
                  {{ activeHourlyDetail.revenue > 0 ? focusScopeLabel : 'ไม่มีออเดอร์ในช่วงเวลานี้' }}
                </div>
              </div>
            </template>
            <div v-else class="text-xs text-muted">เลือกแท่งกราฟเพื่อดูยอดขายและจำนวนบิลรายชั่วโมง</div>
          </div>

          <div v-if="maxHourlyRevenue === 0" class="text-center text-secondary bca-empty-box text-sm">
            ยังไม่มีข้อมูลยอดขายรายชั่วโมงในช่วงนี้
          </div>
          <div v-else class="bca-vchart-wrap">
            <div class="bca-vchart bca-vchart-hourly" role="img" aria-label="กราฟยอดขายรายชั่วโมง">
              <button
                v-for="h in activeHourlyVelocity"
                :key="h.hour"
                type="button"
                class="bca-vbar-col"
                :class="{ 'is-selected': selectedHour === h.hour }"
                @mouseenter="selectedHour = h.hour"
                @click="selectedHour = h.hour"
              >
                <span class="bca-vbar-top tabular-nums">{{ h.revenue > 0 ? formatCompact(h.revenue) : '' }}</span>
                <div class="bca-vbar-track">
                  <div
                    class="bca-vbar-fill"
                    :style="{
                      height: vBarHeightPct(h.revenue, maxHourlyRevenue),
                      background: activePeakHour && h.hour === activePeakHour.hour ? 'var(--primary)' : 'var(--accent)'
                    }"
                  ></div>
                </div>
                <span class="bca-vbar-label tabular-nums">{{ String(h.hour).padStart(2, '0') }}</span>
                <span class="bca-vbar-sub text-xxs text-muted tabular-nums">{{ h.order_count > 0 ? h.order_count + ' บิล' : '' }}</span>
              </button>
            </div>
          </div>
        </div>

        <!-- 4B: Day-of-Week Trend -->
        <div class="card bca-chart-card flex flex-col gap-md">
          <div class="flex flex-between align-center flex-wrap gap-xs bca-card-head bca-chart-head">
            <div style="min-width: 0;">
              <div class="flex align-center gap-xs flex-wrap">
                <div class="card-title-clean flex align-center gap-xs">
                  <i class="fa-solid fa-calendar-week" style="color: var(--primary);"></i>
                  <span>ยอดขายเฉลี่ยแยกวัน (จ.–อา.)</span>
                </div>
                <span class="badge badge-sm badge-neutral">{{ focusScopeLabel }}</span>
              </div>
              <div class="text-xs text-secondary mt-xs">{{ report.dow_source_label }}</div>
            </div>
            <div class="flex align-center gap-sm text-xs font-bold">
              <span class="flex align-center gap-xs"><span class="bca-dot" style="background: var(--accent);"></span>จ.–พฤ.</span>
              <span class="flex align-center gap-xs"><span class="bca-dot" style="background: var(--primary);"></span>ศ.–อา.</span>
            </div>
          </div>

          <!-- Always-rendered fixed-height detail box (Pinned Header + Scrollable Branch List) -->
          <div class="bca-detail-strip tabular-nums">
            <template v-if="activeDowDetail">
              <div class="bca-detail-head flex flex-between align-center flex-wrap gap-xs">
                <span class="font-bold text-sm" style="color: var(--primary);">วัน{{ activeDowDetail.label }} (เฉลี่ยต่อวัน)</span>
                <span class="text-sm">
                  ยอดขาย <strong>{{ formatCurrency(activeDowDetail.avg_daily_revenue) }}</strong> · <strong>{{ Math.round(activeDowDetail.avg_daily_orders) }}</strong> บิล
                </span>
              </div>
              <div class="bca-detail-scroll">
                <div v-if="focusBranchId === 'all' && isMultiBranch && activeDowDetail.by_branch?.length" class="flex flex-wrap gap-sm text-xs text-secondary">
                  <span v-for="bb in activeDowDetail.by_branch" :key="'db-' + bb.branch_id">
                    {{ bb.branch_name }}: <strong style="color: var(--text-primary);">{{ formatCurrency(bb.avg_daily_revenue) }}</strong> ({{ Math.round(bb.avg_daily_orders) }} บิล)
                  </span>
                </div>
                <div v-else class="text-xs text-muted">
                  {{ activeDowDetail.avg_daily_revenue > 0 ? focusScopeLabel : 'ไม่มีออเดอร์ในวันนี้' }}
                </div>
              </div>
            </template>
            <div v-else class="text-xs text-muted">เลือกวันเพื่อดูยอดขายเฉลี่ยแยกตามสาขา</div>
          </div>

          <div v-if="maxDowRevenue === 0" class="text-center text-secondary bca-empty-box text-sm">
            ยังไม่มีข้อมูลยอดขายแยกตามวันในสัปดาห์
          </div>
          <div v-else class="bca-vchart-wrap">
            <div class="bca-vchart bca-vchart-dow" role="img" aria-label="กราฟยอดขายเฉลี่ยวันจันทร์ถึงอาทิตย์">
              <button
                v-for="d in activeDowTrend"
                :key="d.dow"
                type="button"
                class="bca-vbar-col"
                :class="{ 'is-selected': selectedDow === d.dow }"
                @mouseenter="selectedDow = d.dow"
                @click="selectedDow = d.dow"
              >
                <span class="bca-vbar-top tabular-nums">{{ d.avg_daily_revenue > 0 ? formatCompact(d.avg_daily_revenue) : '-' }}</span>
                <div class="bca-vbar-track">
                  <div
                    class="bca-vbar-fill"
                    :style="{
                      height: vBarHeightPct(d.avg_daily_revenue, maxDowRevenue),
                      background: d.is_weekend ? 'var(--primary)' : 'var(--accent)'
                    }"
                  ></div>
                </div>
                <span class="bca-vbar-label font-bold">{{ d.label }}</span>
                <span class="bca-vbar-sub text-xxs text-muted tabular-nums">{{ d.avg_daily_orders > 0 ? Math.round(d.avg_daily_orders) + ' บิล' : '' }}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- 4C: Expense Category Breakdown (All Crisp White Boxes) -->
      <div class="card">
        <div class="card-header-clean mb-md bca-card-head">
          <div class="flex align-center gap-xs flex-wrap">
            <div class="card-title-clean flex align-center gap-xs">
              <i class="fa-solid fa-chart-pie" style="color: var(--primary);"></i>
              <span>โครงสร้างค่าใช้จ่ายตามหมวดหมู่</span>
            </div>
            <span class="badge badge-sm badge-neutral">{{ focusScopeLabel }}</span>
          </div>
          <span class="text-sm font-bold tabular-nums" style="color: var(--accent-dark);">รวม {{ formatCurrency(activeExpenseSummary.total_expenses) }}</span>
        </div>

        <div v-if="activeExpenseBreakdown.length === 0" class="text-center text-secondary bca-empty-box text-sm">
          ไม่มีรายการค่าใช้จ่ายในช่วงเวลาที่เลือก
        </div>
        <template v-else>
          <div class="bca-stack-bar mb-md">
            <div v-if="activeExpenseSummary.cogs_cost > 0" :style="{ flex: activeExpenseSummary.cogs_cost, background: 'var(--primary)' }" :title="`วัตถุดิบ/ครัวกลาง ${formatCurrency(activeExpenseSummary.cogs_cost)}`"></div>
            <div v-if="activeExpenseSummary.labor_cost > 0" :style="{ flex: activeExpenseSummary.labor_cost, background: 'var(--accent)' }" :title="`ค่าแรงพนักงาน ${formatCurrency(activeExpenseSummary.labor_cost)}`"></div>
            <div v-if="activeExpenseSummary.operating_cost > 0" :style="{ flex: activeExpenseSummary.operating_cost, background: 'var(--success)' }" :title="`ค่าสาธารณูปโภค/อื่นๆ ${formatCurrency(activeExpenseSummary.operating_cost)}`"></div>
          </div>

          <div class="flex flex-wrap gap-md mb-md text-xs tabular-nums">
            <span class="flex align-center gap-xs"><span class="bca-dot" style="background: var(--primary);"></span>วัตถุดิบ/ครัวกลาง: <strong>{{ formatCurrency(activeExpenseSummary.cogs_cost) }}</strong> ({{ pctOfSales(activeExpenseSummary.cogs_cost, activeExpenseSummary.total_sales) }}% ยอดขาย)</span>
            <span class="flex align-center gap-xs"><span class="bca-dot" style="background: var(--accent);"></span>ค่าแรง: <strong>{{ formatCurrency(activeExpenseSummary.labor_cost) }}</strong> ({{ pctOfSales(activeExpenseSummary.labor_cost, activeExpenseSummary.total_sales) }}% ยอดขาย)</span>
            <span class="flex align-center gap-xs"><span class="bca-dot" style="background: var(--success);"></span>ค่าดำเนินงาน/อื่นๆ: <strong>{{ formatCurrency(activeExpenseSummary.operating_cost) }}</strong> ({{ pctOfSales(activeExpenseSummary.operating_cost, activeExpenseSummary.total_sales) }}% ยอดขาย)</span>
          </div>

          <div class="bca-exp-grid">
            <div v-for="item in activeExpenseBreakdown" :key="item.category" class="bca-exp-item flex flex-between align-center gap-sm">
              <div class="flex align-center gap-sm" style="min-width: 0;">
                <span class="bca-dot" :style="{ background: expenseGroupColor(item.group) }"></span>
                <span class="text-sm font-bold bca-truncate" style="color: var(--text-primary);">{{ item.label }}</span>
              </div>
              <div class="text-right tabular-nums" style="flex-shrink: 0;">
                <div class="text-sm font-bold" style="color: var(--text-primary);">{{ formatCurrency(item.amount) }}</div>
                <div class="text-xs text-secondary">{{ item.pct_of_expenses }}% รายจ่าย</div>
              </div>
            </div>
          </div>
        </template>
      </div>

      <!-- Block 5: Dynamic Daily Stock Par Recommendations -->
      <div class="card">
        <div class="flex flex-between align-center flex-wrap gap-sm mb-md bca-card-head">
          <div>
            <div class="flex align-center gap-xs flex-wrap">
              <div class="card-title-clean flex align-center gap-xs">
                <i class="fa-solid fa-boxes-stacked" style="color: var(--primary);"></i>
                <span>แนะนำสต็อกที่ควรเตรียมต่อวัน</span>
              </div>
              <span class="badge badge-sm badge-neutral">{{ focusScopeLabel }}</span>
            </div>
            <div class="text-xs text-secondary mt-xs">
              คำนวณจากยอดขายจริงและของเสียย้อนหลัง 30 วัน ({{ formatDate(report.par_window?.start_date) }} – {{ formatDate(report.par_window?.end_date) }}) แยกวันธรรมดา vs ศุกร์–อาทิตย์
            </div>
          </div>

          <div class="flex align-center gap-xs flex-wrap">
            <button
              v-for="sf in parStatusFilters"
              :key="sf.key"
              type="button"
              class="filter-pill"
              :class="{ active: parStatusFilter === sf.key }"
              @click="parStatusFilter = sf.key; showAllParRows = false"
            >
              {{ sf.label }}
            </button>
          </div>
        </div>

        <div v-if="filteredParItems.length === 0" class="text-center text-secondary bca-empty-box text-sm">
          ยังไม่มีประวัติการขายหรือของเสียในช่วง 30 วันล่าสุดสำหรับเงื่อนไขที่เลือก
        </div>
        <template v-else>
          <!-- Desktop Full-Width Stock Par Table -->
          <div class="table-responsive bca-desktop-only">
            <table class="table bca-table">
              <thead>
                <tr>
                  <th class="text-left">สินค้า</th>
                  <th v-if="focusBranchId === 'all' && isMultiBranch" class="text-left">สาขา</th>
                  <th class="text-right">ขายเฉลี่ย จ.–พฤ.</th>
                  <th class="text-right">ขายเฉลี่ย ศ.–อา.</th>
                  <th class="text-right">ของเสีย/วัน</th>
                  <th class="text-right">แนะนำ จ.–พฤ.</th>
                  <th class="text-right">แนะนำ ศ.–อา.</th>
                  <th class="text-right">สถานะ</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="item in visibleParItems" :key="`${item.branch_id}-${item.item_name}`" class="table-row-hover">
                  <td class="text-left font-bold text-sm" style="color: var(--text-primary);">{{ item.item_name }}</td>
                  <td v-if="focusBranchId === 'all' && isMultiBranch" class="text-left">
                    <span class="badge badge-sm badge-neutral">{{ item.branch_name }}</span>
                  </td>
                  <td class="text-right tabular-nums text-sm">{{ formatNumber(item.weekday_avg_sold) }} {{ item.unit }}</td>
                  <td class="text-right tabular-nums text-sm">{{ formatNumber(item.weekend_avg_sold) }} {{ item.unit }}</td>
                  <td class="text-right tabular-nums text-sm">
                    <span :style="{ color: item.waste_ratio_pct >= 10 ? 'var(--danger)' : 'var(--text-secondary)', fontWeight: item.waste_ratio_pct >= 10 ? 700 : 400 }">
                      {{ formatNumber(item.avg_daily_waste) }} {{ item.unit }} ({{ item.waste_ratio_pct }}%)
                    </span>
                  </td>
                  <td class="text-right tabular-nums font-bold" style="color: var(--accent-dark);">
                    {{ formatNumber(item.recommended_weekday_par) }} {{ item.unit }}
                  </td>
                  <td class="text-right tabular-nums font-bold" style="color: var(--primary);">
                    {{ formatNumber(item.recommended_weekend_par) }} {{ item.unit }}
                  </td>
                  <td class="text-right">
                    <span class="badge badge-sm" :class="item.status === 'reduce' ? 'badge-danger' : (item.status === 'watch' ? 'badge-warning' : 'badge-success')">
                      {{ item.recommendation }}
                    </span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <!-- Mobile & Tablet Stacked Stock Par Cards -->
          <div class="bca-mobile-only flex flex-col gap-sm">
            <div v-for="item in visibleParItems" :key="`mpar-${item.branch_id}-${item.item_name}`" class="bca-white-box">
              <div class="flex flex-between align-center flex-wrap gap-xs mb-sm bca-subhead">
                <div class="flex align-center gap-xs flex-wrap">
                  <strong class="text-sm" style="color: var(--text-primary);">{{ item.item_name }}</strong>
                  <span v-if="focusBranchId === 'all' && isMultiBranch" class="badge badge-sm badge-neutral">{{ item.branch_name }}</span>
                </div>
                <span class="badge badge-sm" :class="item.status === 'reduce' ? 'badge-danger' : (item.status === 'watch' ? 'badge-warning' : 'badge-success')">
                  {{ item.recommendation }}
                </span>
              </div>
              <div class="bca-mobile-kv-grid tabular-nums">
                <div>
                  <div class="text-xs text-secondary">แนะนำเตรียม จ.–พฤ.</div>
                  <div class="font-bold text-sm" style="color: var(--accent-dark);">{{ formatNumber(item.recommended_weekday_par) }} {{ item.unit }}</div>
                  <div class="text-xxs text-muted">ขายเฉลี่ย {{ formatNumber(item.weekday_avg_sold) }}</div>
                </div>
                <div>
                  <div class="text-xs text-secondary">แนะนำเตรียม ศ.–อา.</div>
                  <div class="font-bold text-sm" style="color: var(--primary);">{{ formatNumber(item.recommended_weekend_par) }} {{ item.unit }}</div>
                  <div class="text-xxs text-muted">ขายเฉลี่ย {{ formatNumber(item.weekend_avg_sold) }}</div>
                </div>
                <div>
                  <div class="text-xs text-secondary">ของเสียเฉลี่ย/วัน</div>
                  <div class="text-xs" :style="{ color: item.waste_ratio_pct >= 10 ? 'var(--danger)' : 'var(--text-primary)', fontWeight: item.waste_ratio_pct >= 10 ? 700 : 500 }">
                    {{ formatNumber(item.avg_daily_waste) }} {{ item.unit }} ({{ item.waste_ratio_pct }}%)
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div v-if="filteredParItems.length > 15" class="text-center mt-md">
            <button type="button" class="btn btn-secondary bca-compact-btn" @click="showAllParRows = !showAllParRows">
              {{ showAllParRows ? 'ย่อรายการ' : `ดูทั้งหมด (${filteredParItems.length} รายการ)` }}
            </button>
          </div>
        </template>
      </div>
    </template>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, watch } from 'vue';
import DatePeriodFilter from './DatePeriodFilter.vue';
import api from '../api';
import { formatCurrency, formatNumber, formatDate, getToday } from '../helpers';

const props = defineProps({
  branches: { type: Array, default: () => [] }
});

const today = getToday();
const periodMode = ref('monthly');
const selectedDate = ref(today);
const selectedMonth = ref(today.substring(0, 7));
const selectedYear = ref(today.substring(0, 4));

const selectedBranchIds = ref([]);
const focusBranchId = ref('all'); // Controls Blocks 4 & 5 ('all' or specific branch_id)
const loading = ref(false);
const errorMsg = ref('');
const report = ref(null);
const selectedHour = ref(null);
const selectedDow = ref(null);
const parStatusFilter = ref('all');
const showAllParRows = ref(false);
const activeInfoTip = ref(null);

const INFO_TIPS = {
  sales: {
    title: 'ตัวเลข % เทียบช่วงก่อนหน้า คืออะไร?',
    body: 'คือการเทียบยอดขายช่วงนี้กับช่วงก่อนหน้า (เช่น วันนี้เทียบเมื่อวาน หรือเดือนนี้เทียบทั้งเดือนก่อน) หากเพิ่งต้นเดือนหรือยังไม่มีบิลขาย ตัวเลขจะติดลบ (เช่น -100% แปลว่าช่วงก่อนมียอดขาย แต่ช่วงนี้ยังขายได้ ฿0)',
    goal: 'เป้าหมาย: ยิ่งสูงยิ่งดี (ค่า + แปลว่าขายดีกว่าช่วงก่อน)'
  },
  margin: {
    title: 'อัตรากำไร (Margin %) คืออะไร?',
    body: 'คำนวณจาก กำไรสุทธิ ÷ ยอดขาย × 100 แปลว่าขายได้ 100 บาท จะเหลือเป็นกำไรจริงกี่บาทหลังหักค่าวัตถุดิบ ค่าแรง และรายจ่ายร้านทั้งหมด',
    goal: 'เป้าหมาย: ยิ่งสูงยิ่งดี (ควรเหลืออย่างน้อย 20% ขึ้นไป)'
  },
  prime: {
    title: 'ต้นทุนหลัก (Prime Cost %) คืออะไร?',
    body: 'คำนวณจาก (ค่าวัตถุดิบ/เบิกครัวกลาง + ค่าแรงพนักงาน) ÷ ยอดขาย × 100 แปลว่าขายได้ 100 บาท จ่ายเป็นค่าของและค่าแรงไปกี่บาท',
    goal: 'เป้าหมาย: ยิ่งต่ำยิ่งดี (≤ 60% ดีมาก · 60–65% เฝ้าระวัง · > 65% สูงเกินเกณฑ์)'
  }
};

const toggleInfoTip = (key) => {
  activeInfoTip.value = activeInfoTip.value === key ? null : key;
};
const closeInfoTip = () => { activeInfoTip.value = null; };

const parStatusFilters = [
  { key: 'all', label: 'ทั้งหมด' },
  { key: 'reduce', label: 'ควรลดเตรียม' },
  { key: 'watch', label: 'คุมของเสีย' },
  { key: 'healthy', label: 'เตรียมเพิ่มได้' }
];

let reqSeq = 0;

const isTestBranch = (b) => /ทดสอบ|test/i.test(String(b?.name || ''));

const branchOptions = computed(() => {
  const src = report.value?.available_branches?.length ? report.value.available_branches : props.branches;
  return (src || []).filter(b => !isTestBranch(b)).map(b => ({ id: Number(b.id), name: b.name }));
});

const isAllSelected = computed(() =>
  branchOptions.value.length > 0 && selectedBranchIds.value.length === branchOptions.value.length
);

const isMultiBranch = computed(() => (report.value?.branches?.length || 0) > 1);
const singleBranchName = computed(() => report.value?.branches?.[0]?.branch_name || '-');
const totals = computed(() => report.value?.totals || {});

const focusScopeLabel = computed(() => {
  if (!isMultiBranch.value) return `สาขา: ${singleBranchName.value}`;
  if (focusBranchId.value === 'all') return `รวม ${report.value.branches.length} สาขา`;
  const found = report.value?.branches?.find(b => Number(b.branch_id) === Number(focusBranchId.value));
  return found ? `สาขา: ${found.branch_name}` : `รวม ${report.value?.branches?.length || 0} สาขา`;
});

const maxBranchMetric = computed(() => {
  const list = report.value?.branches || [];
  let max = 0;
  for (const b of list) {
    max = Math.max(max, b.total_sales || 0, b.total_expenses || 0, Math.abs(b.net_profit || 0));
  }
  return max;
});

const activeHourlyVelocity = computed(() => {
  if (!report.value) return [];
  if (focusBranchId.value !== 'all' && report.value.hourly_by_branch?.[focusBranchId.value]) {
    return report.value.hourly_by_branch[focusBranchId.value].hourly_velocity || [];
  }
  return report.value.hourly_velocity || [];
});

const activePeakHour = computed(() => {
  if (!report.value) return null;
  if (focusBranchId.value !== 'all' && report.value.hourly_by_branch?.[focusBranchId.value]) {
    return report.value.hourly_by_branch[focusBranchId.value].peak_hour || null;
  }
  return report.value.peak_hour || null;
});

const maxHourlyRevenue = computed(() =>
  Math.max(0, ...activeHourlyVelocity.value.map(h => h.revenue || 0))
);

const activeHourlyDetail = computed(() => {
  const list = activeHourlyVelocity.value;
  if (!list.length) return null;
  if (selectedHour.value !== null) {
    const found = list.find(h => h.hour === selectedHour.value);
    if (found) return found;
  }
  return activePeakHour.value || null;
});

const activeDowTrend = computed(() => {
  if (!report.value) return [];
  if (focusBranchId.value !== 'all' && report.value.dow_by_branch?.[focusBranchId.value]) {
    return report.value.dow_by_branch[focusBranchId.value] || [];
  }
  return report.value.day_of_week_trend || [];
});

const maxDowRevenue = computed(() =>
  Math.max(0, ...activeDowTrend.value.map(d => d.avg_daily_revenue || 0))
);

const activeDowDetail = computed(() => {
  const list = activeDowTrend.value;
  if (!list.length) return null;
  if (selectedDow.value !== null) {
    const found = list.find(d => d.dow === selectedDow.value);
    if (found) return found;
  }
  return [...list].sort((a, b) => (b.avg_daily_revenue || 0) - (a.avg_daily_revenue || 0))[0] || null;
});

const activeExpenseBreakdown = computed(() => {
  if (!report.value) return [];
  if (focusBranchId.value !== 'all' && report.value.expense_breakdown_by_branch?.[focusBranchId.value]) {
    return report.value.expense_breakdown_by_branch[focusBranchId.value] || [];
  }
  return report.value.expense_breakdown || [];
});

const activeExpenseSummary = computed(() => {
  if (focusBranchId.value !== 'all') {
    const b = report.value?.branches?.find(x => Number(x.branch_id) === Number(focusBranchId.value));
    if (b) return b;
  }
  return totals.value;
});

const filteredParItems = computed(() => {
  let list = report.value?.stock_par_recommendations || [];
  if (focusBranchId.value !== 'all') {
    list = list.filter(i => Number(i.branch_id) === Number(focusBranchId.value));
  }
  if (parStatusFilter.value !== 'all') {
    list = list.filter(i => i.status === parStatusFilter.value);
  }
  return list;
});

const visibleParItems = computed(() =>
  showAllParRows.value ? filteredParItems.value : filteredParItems.value.slice(0, 15)
);

const formatSignedCurrency = (val) => {
  const n = Number(val) || 0;
  return n < 0 ? `-${formatCurrency(Math.abs(n))}` : formatCurrency(n);
};

const formatCompact = (val) => {
  const n = Number(val) || 0;
  if (n >= 1000000) return `${(n / 1000000).toFixed(1)}M`;
  if (n >= 1000) return `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k`;
  return String(Math.round(n));
};

const pctOfSales = (val, sales) => (sales > 0 ? ((Number(val || 0) / sales) * 100).toFixed(1) : '0.0');

const barWidthPct = (val, max) => {
  if (!max || !val) return '0%';
  return `${Math.max(2, Math.min(100, (Number(val) / max) * 100))}%`;
};

const vBarHeightPct = (val, max) => {
  if (!max || !val) return '0%';
  return `${Math.max(4, Math.min(100, (Number(val) / max) * 100))}%`;
};

const primeCostColor = (pct) => (pct > 65 ? 'var(--danger)' : pct > 60 ? 'var(--accent-dark)' : 'var(--success)');
const primeCostBadge = (pct) => (pct > 65 ? 'badge-danger' : pct > 60 ? 'badge-warning' : 'badge-success');
const primeCostLabel = (pct) => (pct > 65 ? 'สูงเกินเกณฑ์' : pct > 60 ? 'เฝ้าระวัง' : 'อยู่ในเกณฑ์ดี');
const expenseGroupColor = (group) => (group === 'cogs' ? 'var(--primary)' : group === 'labor' ? 'var(--accent)' : 'var(--success)');

const setFocusBranch = (val) => {
  focusBranchId.value = val;
  selectedHour.value = activePeakHour.value?.hour ?? null;
  selectedDow.value = null;
  showAllParRows.value = false;
};

const selectAllBranches = () => {
  selectedBranchIds.value = branchOptions.value.map(b => b.id);
  focusBranchId.value = 'all';
  loadComparison();
};

const toggleBranch = (id) => {
  const cur = [...selectedBranchIds.value];
  const idx = cur.indexOf(id);
  if (idx >= 0) {
    if (cur.length === 1) return;
    cur.splice(idx, 1);
  } else {
    cur.push(id);
  }
  selectedBranchIds.value = cur;
  if (focusBranchId.value !== 'all' && !cur.includes(Number(focusBranchId.value))) {
    focusBranchId.value = 'all';
  }
  loadComparison();
};

const loadComparison = async () => {
  const mySeq = ++reqSeq;
  loading.value = true;
  errorMsg.value = '';
  try {
    const params = { period_mode: periodMode.value };
    if (periodMode.value === 'daily') params.date = selectedDate.value;
    else if (periodMode.value === 'monthly') params.month = selectedMonth.value;
    else params.year = selectedYear.value;
    if (selectedBranchIds.value.length > 0) {
      params.branch_ids = selectedBranchIds.value.join(',');
    }

    const res = await api.reports.branchComparison(params);
    if (mySeq !== reqSeq) return;
    if (res.success) {
      report.value = res.data;
      if (selectedBranchIds.value.length === 0 && res.data?.selected_branch_ids?.length) {
        selectedBranchIds.value = [...res.data.selected_branch_ids];
      }
      if (res.data?.branches?.length === 1) {
        focusBranchId.value = res.data.branches[0].branch_id;
      } else if (focusBranchId.value !== 'all' && !(res.data?.selected_branch_ids || []).includes(Number(focusBranchId.value))) {
        focusBranchId.value = 'all';
      }
      selectedHour.value = activePeakHour.value?.hour ?? null;
      selectedDow.value = null;
    } else {
      errorMsg.value = res.error || 'ไม่สามารถโหลดข้อมูลเปรียบเทียบสาขาได้';
    }
  } catch (err) {
    if (mySeq !== reqSeq) return;
    errorMsg.value = err.message || 'ไม่สามารถโหลดข้อมูลเปรียบเทียบสาขาได้';
  } finally {
    if (mySeq === reqSeq) loading.value = false;
  }
};

watch(() => props.branches, (list) => {
  if (selectedBranchIds.value.length === 0 && Array.isArray(list) && list.length > 0) {
    selectedBranchIds.value = list.filter(b => !isTestBranch(b)).map(b => Number(b.id));
  }
}, { immediate: true });

onMounted(() => {
  window.addEventListener('click', closeInfoTip);
  loadComparison();
});

onUnmounted(() => {
  window.removeEventListener('click', closeInfoTip);
});
</script>

<style scoped>
/* Minimal layout & chart styles; crisp white surfaces only (no cream cards) */
.bca-root, .bca-root > .card, .bca-two-col > .card, .bca-kpi-grid > .card { min-width: 0; max-width: 100%; }
.bca-toolbar-card { padding: var(--space-lg) var(--space-xl); }
.bca-compact-btn { padding: 8px 14px; font-size: var(--font-xs); }
.bca-section-label { padding: 0 2px; }
.bca-card-head { padding-bottom: var(--space-sm); border-bottom: 1px solid var(--border-color); }
.bca-chart-head { min-height: 48px; }
.bca-subhead { padding-bottom: var(--space-xs); border-bottom: 1px solid var(--border-color); }
.bca-empty-box { padding: var(--space-2xl) var(--space-lg); }
.bca-truncate { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

.bca-kpi-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: var(--space-md); }
.bca-kpi-card { display: flex; flex-direction: column; justify-content: space-between; gap: var(--space-md); padding: var(--space-lg); }
.bca-kpi-breakdown { padding-top: var(--space-sm); border-top: 1px dashed var(--border-color-light); display: flex; flex-direction: column; gap: 4px; }

.bca-two-col { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-lg); align-items: stretch; }
.bca-chart-card { overflow: hidden; }
.bca-exp-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--space-md); }
.bca-dot { width: 10px; height: 10px; border-radius: var(--radius-full); display: inline-block; flex-shrink: 0; }

.bca-white-box, .bca-exp-item, .bca-detail-strip {
  background: #ffffff;
  border: 1px solid var(--border-color-light);
  border-radius: var(--radius-md);
}
.bca-white-box { padding: var(--space-lg); }
.bca-exp-item { padding: var(--space-md) var(--space-lg); }
/* Fixed height with pinned header + inner scrollable list (zero layout shift & full top-to-bottom scroll) */
.bca-detail-strip {
  padding: var(--space-sm) var(--space-md);
  height: 102px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.bca-detail-head {
  flex-shrink: 0;
  padding-bottom: 4px;
  border-bottom: 1px dashed var(--border-color);
}
.bca-detail-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
}

.bca-tip-wrap { position: relative; display: inline-flex; align-items: center; }
.bca-info-btn {
  width: 22px; height: 22px; border-radius: var(--radius-full);
  display: inline-flex; align-items: center; justify-content: center;
  color: var(--text-tertiary); font-size: var(--font-xs); transition: color var(--transition-fast);
}
.bca-info-btn:hover, .bca-info-btn:focus-visible { color: var(--primary); outline: none; }
.bca-tip-pop {
  position: absolute; top: calc(100% + 6px); left: 0; z-index: 60;
  width: min(280px, calc(100vw - 48px));
  padding: var(--space-md); background: #ffffff;
  border: 1px solid var(--border-color-light); border-left: 3px solid var(--primary);
  border-radius: var(--radius-sm); box-shadow: var(--shadow-lg);
  white-space: normal; text-align: left; line-height: 1.5; font-weight: 400;
}
.bca-tip-right { left: auto; right: 0; }

.bca-bar-line { display: grid; grid-template-columns: 72px 1fr 96px; align-items: center; gap: var(--space-sm); }
.bca-bar-track { height: 12px; background: rgba(139, 3, 19, 0.06); border-radius: var(--radius-full); overflow: hidden; }
.bca-bar-fill { height: 100%; border-radius: var(--radius-full); transition: width var(--transition-slow); }
.bca-bar-val { text-align: right; white-space: nowrap; }

.bca-table th { border-bottom: 1.5px solid var(--border-color-light); white-space: nowrap; }
.bca-table td { border-bottom: 1px solid var(--border-color); }

.bca-vchart-wrap { width: 100%; max-width: 100%; overflow-x: auto; -webkit-overflow-scrolling: touch; }
.bca-vchart { display: flex; align-items: flex-end; gap: 4px; height: 210px; padding-top: var(--space-xs); width: 100%; }
.bca-vchart-hourly { min-width: 460px; }
.bca-vchart-dow { gap: var(--space-xs); min-width: 0; }
.bca-vbar-col {
  flex: 1 1 0; min-width: 24px; height: 100%;
  display: flex; flex-direction: column; align-items: center; justify-content: flex-end; gap: 4px;
  padding: 6px 2px; border-radius: var(--radius-sm); outline: none; transition: background-color var(--transition-fast);
}
.bca-vchart-dow .bca-vbar-col { min-width: 0; }
.bca-vbar-col:hover, .bca-vbar-col.is-selected { background: rgba(139, 3, 19, 0.05); }
.bca-vbar-col:focus-visible { box-shadow: inset 0 0 0 2px var(--border-color-focus); }
.bca-vbar-track { width: 100%; max-width: 28px; flex: 1; display: flex; align-items: flex-end; background: rgba(139, 3, 19, 0.05); border-radius: 6px 6px 2px 2px; overflow: hidden; }
.bca-vbar-fill { width: 100%; border-radius: 6px 6px 0 0; transition: height var(--transition-slow); }
.bca-vbar-top { font-size: 0.68rem; color: var(--text-secondary); line-height: 1; min-height: 13px; white-space: nowrap; }
.bca-vbar-label { font-size: var(--font-xxs); color: var(--text-primary); line-height: 1.1; }
.bca-vbar-sub { min-height: 14px; line-height: 1.1; white-space: nowrap; }
.bca-stack-bar { display: flex; height: 14px; border-radius: var(--radius-full); overflow: hidden; gap: 2px; background: rgba(139, 3, 19, 0.06); }

.bca-mobile-only { display: none; }
.bca-mobile-kv-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-md); }

@media (max-width: 1024px) {
  .bca-kpi-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .bca-two-col { grid-template-columns: 1fr; }
  .bca-exp-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 900px) {
  .bca-desktop-only { display: none; }
  .bca-mobile-only { display: flex; }
}
@media (max-width: 600px) {
  .bca-toolbar-card, .bca-white-box, .bca-exp-item { padding: var(--space-md); }
  .bca-chart-card { padding: var(--space-lg); }
  .bca-detail-strip { height: 112px; padding: var(--space-sm) var(--space-md); }
  .bca-tip-pop { left: -40px; right: auto; }
  .bca-tip-right { left: auto; right: -12px; }
  .bca-vchart { height: 188px; }
  .bca-vbar-sub { font-size: 0.62rem; }
  .bca-kpi-grid, .bca-exp-grid { grid-template-columns: 1fr; }
  .bca-bar-line { grid-template-columns: 64px 1fr 84px; }
}
</style>
