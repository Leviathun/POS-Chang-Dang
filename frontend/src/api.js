/**
 * API Client — POS ร้านไก่ทอดช้างแดง
 * Reusable fetch wrapper with error handling for Vue 3 SPA
 */
const BASE_URL = (import.meta.env.VITE_API_URL || window.location.origin).replace(/\/+$/, '');

async function request(method, path, body, options = {}) {
  let urlPath = path;
  if (method === 'GET' && !urlPath.startsWith('/api/images/') && !urlPath.startsWith('/api/health')) {
    const buster = `_cb=${Date.now()}`;
    urlPath = urlPath.includes('?') ? `${urlPath}&${buster}` : `${urlPath}?${buster}`;
  }
  const url = `${BASE_URL}${urlPath}`;
  const headers = {
    'Content-Type': 'application/json',
  };

  // Include user id from session
  const user = sessionStorage.getItem('pos_user');
  if (user) {
    try {
      const parsed = JSON.parse(user);
      if (parsed.id) {
        headers['x-user-id'] = String(parsed.id);
      }
    } catch (e) { /* ignore */ }
  }

  // Include selected branch id from session for preloading
  const selectedBranchId = sessionStorage.getItem('selected_branch_id');
  if (selectedBranchId) {
    headers['x-branch-id'] = String(selectedBranchId);
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 20000);

  const config = {
    method,
    headers,
    signal: controller.signal,
    ...options,
  };

  if (body && method !== 'GET') {
    config.body = JSON.stringify(body);
  }

  try {
    const response = await fetch(url, config);
    clearTimeout(timeoutId);
    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      const errorMsg = data.error || data.message || `เกิดข้อผิดพลาด (${response.status})`;
      throw new Error(errorMsg);
    }

    return data;
  } catch (error) {
    clearTimeout(timeoutId);
    if (error.name === 'AbortError') {
      throw new Error('การเชื่อมต่อใช้เวลานานเกินไป (Timeout) กรุณาตรวจสอบสัญญาณเน็ตแล้วกดบันทึกใหม่อีกครั้ง');
    }
    if (error.name === 'TypeError' && error.message.includes('fetch')) {
      throw new Error('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาตรวจสอบสัญญาณเน็ตแล้วกดบันทึกใหม่อีกครั้ง');
    }
    throw error;
  }
}

const auth = {
  async login(pin, branchId) {
    return request('POST', '/api/auth/login', { pin, branch_id: branchId });
  },
  async getBranches() {
    return request('GET', '/api/auth/branches');
  },
  async createBranch(data) {
    return request('POST', '/api/auth/branches', data);
  },
  async updateBranch(id, data) {
    return request('PUT', `/api/auth/branches/${id}`, data);
  },
  async deleteBranch(id) {
    return request('DELETE', `/api/auth/branches/${id}`);
  },
  async getUsers() {
    return request('GET', '/api/auth/users');
  },
  async createUser(data) {
    return request('POST', '/api/auth/users', data);
  },
  async updateUser(id, data) {
    return request('PUT', `/api/auth/users/${id}`, data);
  },
  async deleteUser(id) {
    return request('DELETE', `/api/auth/users/${id}`);
  },
};

const menu = {
  async getAll(params = {}) {
    const query = typeof params === 'object' && params !== null ? new URLSearchParams(params).toString() : '';
    return request('GET', `/api/menu${query ? `?${query}` : ''}`);
  },
  async getCategories() {
    return request('GET', '/api/menu/categories');
  },
  async createCategory(data) {
    return request('POST', '/api/menu/categories', data);
  },
  async updateCategory(id, data) {
    return request('PUT', `/api/menu/categories/${id}`, data);
  },
  async deleteCategory(id) {
    return request('DELETE', `/api/menu/categories/${id}`);
  },
  async create(data) {
    return request('POST', '/api/menu', data);
  },
  async update(id, data) {
    return request('PUT', `/api/menu/${id}`, data);
  },
  async delete(id) {
    return request('DELETE', `/api/menu/${id}`);
  },
  async toggle(id) {
    return request('POST', `/api/menu/${id}/toggle`);
  },
  async reorder(ids) {
    return request('POST', '/api/menu/reorder', { ids });
  },
};

const orders = {
  async create(data) {
    return request('POST', '/api/orders', data);
  },
  async getAll(params = {}) {
    const query = new URLSearchParams(params).toString();
    const path = query ? `/api/orders?${query}` : '/api/orders';
    return request('GET', path);
  },
  async getById(id) {
    return request('GET', `/api/orders/${id}`);
  },
  async cancel(id, reason) {
    return request('POST', `/api/orders/${id}/cancel`, { reason });
  },
};

const stock = {
  async getAll() {
    return request('GET', '/api/stock');
  },
  async restock(id, data) {
    return request('POST', `/api/stock/${id}/restock`, data);
  },
  async adjust(id, data) {
    return request('POST', `/api/stock/${id}/adjust`, data);
  },
  async fry(id, data) {
    return request('POST', `/api/stock/${id}/fry`, data);
  },
  async getLogs(id, dateOrParams = '') {
    if (dateOrParams && typeof dateOrParams === 'object') {
      const query = new URLSearchParams(dateOrParams).toString();
      return request('GET', `/api/stock/${id}/logs?${query}`);
    }
    return request('GET', `/api/stock/${id}/logs${dateOrParams ? `?date=${dateOrParams}` : ''}`);
  },
  async getAllLogs(params = {}) {
    const query = typeof params === 'object' ? new URLSearchParams(params).toString() : '';
    return request('GET', `/api/stock/logs/all${query ? `?${query}` : ''}`);
  },
  async bulkAdjust(data) {
    return request('POST', '/api/stock/bulk-adjust', data);
  },
  async reverseLog(id, reason = '') {
    return request('POST', `/api/stock/logs/${id}/reverse`, { reason });
  },
};

const reports = {
  async daily(date, branchId = null) {
    let path = `/api/reports/daily?date=${date}`;
    if (branchId) path += `&branch_id=${branchId}`;
    return request('GET', path);
  },
  async monthly(month, branchId = null) {
    let path = `/api/reports/monthly?month=${month}`;
    if (branchId) path += `&branch_id=${branchId}`;
    return request('GET', path);
  },
  async yearly(year, branchId = null) {
    let path = `/api/reports/yearly?year=${year}`;
    if (branchId) path += `&branch_id=${branchId}`;
    return request('GET', path);
  },
  async topItems(days = 7, branchId = null, periodParams = null) {
    let path = periodParams && typeof periodParams === 'object' ? `/api/reports/top-items?${new URLSearchParams(Object.entries(periodParams).filter(([, v]) => v != null)).toString()}` : `/api/reports/top-items?days=${days}`;
    if (branchId) path += `&branch_id=${branchId}`;
    return request('GET', path);
  },
  async branchComparison(params = {}) {
    const clean = Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '');
    const query = new URLSearchParams(clean).toString();
    return request('GET', `/api/reports/branch-comparison${query ? `?${query}` : ''}`);
  },
  async summary(branchId = null) {
    let path = '/api/reports/summary';
    if (branchId) path += `?branch_id=${branchId}`;
    return request('GET', path);
  },
};

const settings = {
  async getAll(branchId = null) {
    let path = '/api/settings';
    if (branchId) path += `?branch_id=${branchId}`;
    return request('GET', path);
  },
  async update(key, value, branchId = null) {
    const body = { key, value };
    if (branchId) body.branch_id = branchId;
    return request('PUT', '/api/settings', body);
  },
  async exportBackup() {
    return request('GET', '/api/settings/backup/export');
  },
  async importBackup(backup) {
    return request('POST', '/api/settings/backup/import', { backup });
  },
  async archiveOrders(months) {
    return request('POST', '/api/settings/archive', { months });
  },
  async purgeCloudData(months, branchId, confirmText) {
    return request('POST', '/api/settings/backup/purge-cloud', {
      months,
      branch_id: branchId,
      confirm_text: confirmText
    });
  },
};

const freeModifiers = {
  async getAll() {
    return request('GET', '/api/modifiers');
  },
  async restock(modifierId, bags, note) {
    return request('POST', '/api/modifiers/restock', { modifier_id: modifierId, bags, note });
  },
  async adjust(modifierId, quantity, reason, note) {
    return request('POST', '/api/modifiers/adjust', { modifier_id: modifierId, quantity, reason, note });
  },
  async toggle(id) {
    return request('POST', `/api/modifiers/toggle/${id}`);
  },
  async getPresets() {
    return request('GET', '/api/modifiers/presets');
  },
  async createPreset(data) {
    return request('POST', '/api/modifiers/presets', data);
  },
  async updatePreset(id, data) {
    return request('PUT', `/api/modifiers/presets/${id}`, data);
  },
  async deletePreset(id) {
    return request('DELETE', `/api/modifiers/presets/${id}`);
  },
  async getLogs(id, dateOrParams = '') {
    if (dateOrParams && typeof dateOrParams === 'object') {
      const query = new URLSearchParams(dateOrParams).toString();
      return request('GET', `/api/modifiers/${id}/logs?${query}`);
    }
    return request('GET', `/api/modifiers/${id}/logs${dateOrParams ? `?date=${dateOrParams}` : ''}`);
  },
  async bulkAdjust(data) {
    return request('POST', '/api/modifiers/bulk-adjust', data);
  },
};

const expenses = {
  async create(data) {
    return request('POST', '/api/expenses', data);
  },
  async get(dateOrParams) {
    if (dateOrParams && typeof dateOrParams === 'object') {
      const query = new URLSearchParams(dateOrParams).toString();
      return request('GET', `/api/expenses?${query}`);
    }
    return request('GET', `/api/expenses?date=${dateOrParams}`);
  },
  async delete(id) {
    return request('DELETE', `/api/expenses/${id}`);
  },
  async reverse(id, reason = '') {
    return request('POST', `/api/expenses/${id}/reverse`, { reason });
  },
};

const activities = {
  async get(dateOrParams, userId) {
    if (dateOrParams && typeof dateOrParams === 'object') {
      const query = new URLSearchParams(dateOrParams).toString();
      return request('GET', `/api/activities?${query}`);
    }
    let path = `/api/activities?date=${dateOrParams}`;
    if (userId) path += `&user_id=${userId}`;
    return request('GET', path);
  },
};

const cashDrawers = {
  async audit(data) {
    return request('POST', '/api/cash-drawers/audit', data);
  },
  async getSummary(params = {}) {
    const query = new URLSearchParams(params).toString();
    return request('GET', `/api/cash-drawers/summary?${query}`);
  },
  async saveOpeningCash(data) {
    return request('POST', '/api/cash-drawers/opening-cash', data);
  },
};

const employees = {
  async getAll(params = {}) {
    const query = new URLSearchParams(params).toString();
    return request('GET', `/api/employees?${query}`);
  },
  async updateCompensation(id, data) {
    return request('PUT', `/api/employees/${id}/compensation`, data);
  },
  async getAttendance(params = {}) {
    const query = new URLSearchParams(params).toString();
    return request('GET', `/api/employees/attendance?${query}`);
  },
  async saveAttendance(data) {
    return request('POST', '/api/employees/attendance', data);
  },
  async getEventOts(params = {}) {
    const query = new URLSearchParams(params).toString();
    return request('GET', `/api/employees/event-ots?${query}`);
  },
  async createEventOt(data) {
    return request('POST', '/api/employees/event-ots', data);
  },
  async deleteEventOt(id) {
    return request('DELETE', `/api/employees/event-ots/${id}`);
  },
  async getAdvances(params = {}) {
    const query = new URLSearchParams(params).toString();
    return request('GET', `/api/employees/advances?${query}`);
  },
  async createAdvance(data) {
    return request('POST', '/api/employees/advances', data);
  },
  async deleteAdvance(id) {
    return request('DELETE', `/api/employees/advances/${id}`);
  },
  async reverseAdvance(id) {
    return request('POST', `/api/employees/advances/${id}/reverse`);
  },
  async calculatePayroll(params = {}) {
    const query = new URLSearchParams(params).toString();
    return request('GET', `/api/employees/payroll/calculate?${query}`);
  },
  async paySalary(data) {
    return request('POST', '/api/employees/payroll/pay', data);
  },
  async getGuarantees(params = {}) {
    const query = new URLSearchParams(params).toString();
    return request('GET', `/api/employees/guarantees?${query}`);
  },
  async depositGuarantee(data) {
    return request('POST', '/api/employees/guarantees/deposit', data);
  },
  async refundGuarantee(data) {
    return request('POST', '/api/employees/guarantees/refund', data);
  },
  async reversePayroll(id, reason = '') {
    return request('POST', `/api/employees/payroll/${id}/reverse`, { reason });
  },
};

export const centralKitchen = {
  async getCategories() {
    return request('GET', '/api/central-kitchen/categories');
  },
  async createCategory(data) {
    return request('POST', '/api/central-kitchen/categories', data);
  },
  async updateCategory(id, data) {
    return request('PUT', `/api/central-kitchen/categories/${id}`, data);
  },
  async deleteCategory(id) {
    return request('DELETE', `/api/central-kitchen/categories/${id}`);
  },
  async reorderItems(itemIds) {
    return request('PUT', '/api/central-kitchen/items/reorder', { item_ids: itemIds });
  },
  async getPosMenus() {
    return request('GET', '/api/central-kitchen/pos-menus');
  },
  async getItems(params = {}) {
    const query = new URLSearchParams(params).toString();
    return request('GET', `/api/central-kitchen/items?${query}`);
  },
  async createItem(data) {
    return request('POST', '/api/central-kitchen/items', data);
  },
  async updateItem(id, data) {
    return request('PUT', `/api/central-kitchen/items/${id}`, data);
  },
  async deleteItem(id) {
    return request('DELETE', `/api/central-kitchen/items/${id}`);
  },
  async quickRestock(id, data) {
    return request('POST', `/api/central-kitchen/items/${id}/restock`, data);
  },
  async adjustStock(id, data) {
    return request('POST', `/api/central-kitchen/items/${id}/adjust`, data);
  },
  async getTransfers(params = {}) {
    const query = new URLSearchParams(params).toString();
    return request('GET', `/api/central-kitchen/transfers?${query}`);
  },
  async createTransfer(data) {
    return request('POST', '/api/central-kitchen/transfers', data);
  },
  async dispatchTransfer(id) {
    return request('PUT', `/api/central-kitchen/transfers/${id}/dispatch`);
  },
  async directDispatch(data) {
    return request('POST', '/api/central-kitchen/transfers/direct-dispatch', data);
  },
  async adjustTransferItem(transferId, itemId, data) {
    return request('PUT', `/api/central-kitchen/transfers/${transferId}/items/${itemId}/adjust`, data);
  },
  async cancelTransfer(transferId) {
    return request('PUT', `/api/central-kitchen/transfers/${transferId}/cancel`);
  },
  async receiveTransfer(id) {
    return request('PUT', `/api/central-kitchen/transfers/${id}/receive`);
  },
  async getHistory(params = {}) {
    const query = new URLSearchParams(params).toString();
    return request('GET', `/api/central-kitchen/history?${query}`);
  },
  async getPartners(branchId) {
    return request('GET', `/api/central-kitchen/partners/${branchId}`);
  },
  async savePartners(branchId, partners) {
    return request('POST', `/api/central-kitchen/partners/${branchId}`, { partners });
  },
  async getProfitSettlement(params = {}) {
    const query = new URLSearchParams(params).toString();
    return request('GET', `/api/central-kitchen/profit-settlement?${query}`);
  },
  async getFinancesSummary(params = {}) {
    const query = new URLSearchParams(params).toString();
    return request('GET', `/api/central-kitchen/finances/summary${query ? '?' + query : ''}`);
  },
  async getReceivablesBreakdown(params = {}) {
    const query = new URLSearchParams(params).toString();
    return request('GET', `/api/central-kitchen/finances/receivables-breakdown${query ? '?' + query : ''}`);
  },
  async getFinancesLogs(params = {}) {
    const query = new URLSearchParams(params).toString();
    return request('GET', `/api/central-kitchen/finances/logs?${query}`);
  },
  async addFinancesTransaction(data) {
    return request('POST', '/api/central-kitchen/finances/transaction', data);
  },
  async reimburseBranchTransfers(data) {
    return request('POST', '/api/central-kitchen/transfers/reimburse-branch', data);
  },
  async recordWaste(itemId, data) {
    return request('POST', `/api/central-kitchen/items/${itemId}/waste`, data);
  },
  async getWasteLogs() {
    return request('GET', '/api/central-kitchen/waste-logs');
  },
  async recordPayouts(data) {
    return request('POST', '/api/central-kitchen/payouts', data);
  },
  async getPayouts(params = {}) {
    const query = new URLSearchParams(params).toString();
    return request('GET', `/api/central-kitchen/payouts?${query}`);
  }
};

export default {
  auth,
  menu,
  orders,
  stock,
  reports,
  settings,
  expenses,
  activities,
  freeModifiers,
  modifiers: freeModifiers,
  cashDrawers,
  employees,
  centralKitchen,
};

