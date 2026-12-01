<template>
  <div class="app-wrapper" :class="user ? 'logged-in' : 'not-logged-in'">
    
    <!-- PIN Login Screen (shown when not logged in) -->
    <div v-if="!user" id="login-screen" class="login-screen">
      <!-- Left & Right Retro Checkered Sidebars -->
      <div class="retro-checker-sidebar left"></div>
      <div class="retro-checker-sidebar right"></div>

      <div class="login-card card glass p-6 w-full max-w-sm text-center">
        <!-- Brand Logo Image (No animation) -->
        <div class="brand-logo mb-2 flex flex-center" style="height: 6.5rem;">
          <img src="@/assets/image/Logo POS.png" alt="Logo" style="height: 100%; object-fit: contain;" />
        </div>
        <h2 class="font-bold text-gradient mb-1" style="font-size: var(--font-lg);">
          ร้านไก่ทอดช้างแดง
        </h2>
        <p class="text-secondary text-sm mb-lg">กรุณาเลือกสาขาและระบุรหัส PIN เพื่อเข้าใช้งาน</p>

        <!-- Branch Selector Loading Skeleton -->
        <div v-if="isLoadingBranches" class="branch-selector mb-xl" style="margin-top: 1.75rem !important;">
          <div class="skeleton-pulse" style="width: 100px; height: 18px; border-radius: 4px; margin-bottom: var(--space-sm);"></div>
          <div class="skeleton-pulse" style="width: 100%; height: 46px; border-radius: var(--radius-md); border: 2px solid rgba(139, 3, 19, 0.08);"></div>
        </div>

        <!-- Branch Selector -->
        <div v-else-if="branches.length > 0" class="branch-selector mb-xl" style="margin-top: 1.75rem !important;">
          <label class="branch-label"><i class="fa-solid fa-location-dot" style="margin-right: 6px; color: var(--primary);"></i> เลือกสาขา</label>
          <div class="custom-select-wrapper" @click.stop>
            <div 
              class="custom-select-trigger branch-select" 
              :class="{ 'active': isBranchDropdownOpen }" 
              @click="isBranchDropdownOpen = !isBranchDropdownOpen"
              style="border: 2px solid var(--border-color) !important; background-color: var(--card-bg) !important;"
            >
              <span class="custom-select-text">
                {{ selectedBranchName || 'กรุณาเลือกสาขา' }}
              </span>
            </div>
            <div v-if="isBranchDropdownOpen" class="custom-select-dropdown">
              <div 
                v-for="b in branches" 
                :key="b.id" 
                class="custom-select-option"
                :class="{ 'selected': b.id === selectedBranch }"
                @click="selectBranch(b.id)"
              >
                {{ b.name }}{{ b.address ? ' — ' + b.address : '' }}
              </div>
            </div>
          </div>
        </div>

        <!-- PIN Dots Display -->
        <div class="pin-display flex justify-center gap-4 mb-8" :class="{ 'shake': pinShake }">
          <div v-for="i in 4" :key="i" class="pin-dot" :class="{ 'filled': enteredPin.length >= i }"></div>
        </div>

        <!-- Numeric Keypad -->
        <div class="keypad">
          <button v-for="n in 9" :key="n" class="keypad-key" @click="pressKey(String(n))">{{ n }}</button>
          <button class="keypad-key key-clear" @click="pressKey('C')">ลบ</button>
          <button class="keypad-key" @click="pressKey('0')">0</button>
          <button class="keypad-key" style="visibility: hidden;" disabled></button>
        </div>
      </div>
    </div>

    <!-- Main Content App layout (shown when logged in) -->
    <div v-else class="app-container">
      
      <!-- Desktop Sidebar -->
      <aside id="app-sidebar">
        <!-- Brand / Logo -->
        <div class="sidebar-brand">
          <span class="brand-emoji">
            <img src="@/assets/image/Logo POS.png" alt="Logo" class="brand-logo-img" />
          </span>
          <div class="brand-text">
            <span class="brand-name">{{ isCentralKitchenSessionActive ? 'ครัวกลางช้างแดง' : 'ร้านไก่ทอดช้างแดง' }}</span>
            <span class="brand-tagline">{{ isCentralKitchenSessionActive ? 'ระบบคลังส่วนกลาง' : 'ระบบจัดการร้านค้า POS' }}</span>
          </div>
        </div>

        <div class="sidebar-divider"></div>

        <!-- User profile widget -->
        <div class="sidebar-user" v-if="user">
          <div class="user-avatar">
            <i class="fa-solid fa-circle-user avatar-icon"></i>
          </div>
          <div class="user-info">
            <div class="user-name">{{ user.name }}</div>
            <div class="user-role-badge" :class="user.role">{{ getRoleLabel(user.role) }}</div>
          </div>
        </div>

        <div class="sidebar-divider"></div>

        <!-- Navigation Links for Central Kitchen Mode -->
        <nav class="sidebar-menu" v-if="isCentralKitchenSessionActive">
          <router-link 
            to="/central-kitchen/catalog" 
            class="sidebar-item" 
            :class="{ 'active': route.path === '/central-kitchen' || route.path === '/central-kitchen/catalog' }"
          >
            <span class="sidebar-icon"><i class="fa-solid fa-boxes-stacked"></i></span>
            <span class="sidebar-label">แคตตาล็อก</span>
          </router-link>

          <router-link 
            to="/central-kitchen/dispatch" 
            class="sidebar-item" 
            active-class="active"
          >
            <span class="sidebar-icon"><i class="fa-solid fa-truck-arrow-right"></i></span>
            <span class="sidebar-label">จ่ายของให้สาขา</span>
          </router-link>

          <router-link 
            to="/central-kitchen/orders" 
            class="sidebar-item" 
            active-class="active"
          >
            <span class="sidebar-icon"><i class="fa-solid fa-truck-ramp-box"></i></span>
            <span class="sidebar-label">คำขอเบิกจากสาขา</span>
            <span v-if="pendingOrdersCount > 0" class="sidebar-badge">{{ pendingOrdersCount }}</span>
          </router-link>

          <router-link 
            to="/central-kitchen/history" 
            class="sidebar-item" 
            active-class="active"
          >
            <span class="sidebar-icon"><i class="fa-solid fa-clock-rotate-left"></i></span>
            <span class="sidebar-label">ประวัติเติม & เบิก</span>
          </router-link>

          <router-link 
            to="/central-kitchen/finance" 
            class="sidebar-item" 
            active-class="active"
          >
            <span class="sidebar-icon"><i class="fa-solid fa-vault"></i></span>
            <span class="sidebar-label">การเงินกองกลาง</span>
          </router-link>

          <router-link 
            v-if="adminUser"
            to="/central-kitchen/partners" 
            class="sidebar-item" 
            active-class="active"
          >
            <span class="sidebar-icon"><i class="fa-solid fa-handshake"></i></span>
            <span class="sidebar-label">หุ้นส่วน & ปันผล</span>
          </router-link>

          <!-- Quick Switch to Retail POS branch for convenience -->
          <div class="sidebar-divider" style="margin: var(--space-xs) 0;"></div>
          <button class="sidebar-item branch-switch-btn" @click="switchToPosBranch" title="สลับไปสาขาหน้าร้านเพื่อขายของหรือดูสต็อกสาขา">
            <span class="sidebar-icon"><i class="fa-solid fa-store"></i></span>
            <span class="sidebar-label">สลับไปหน้าร้าน POS</span>
          </button>

          <router-link to="/settings" class="sidebar-item" active-class="active">
            <span class="sidebar-icon"><i class="fa-solid fa-gear"></i></span>
            <span class="sidebar-label">ตั้งค่าระบบ</span>
          </router-link>
        </nav>

        <!-- Navigation Links for Retail Branches Mode (Standard POS) -->
        <nav class="sidebar-menu" v-else>
          <router-link to="/pos" class="sidebar-item" active-class="active">
            <span class="sidebar-icon"><i class="fa-solid fa-house"></i></span>
            <span class="sidebar-label">ขายหน้าร้าน (POS)</span>
          </router-link>

          <router-link v-if="isManagerOrAdminUser" to="/menu" class="sidebar-item" active-class="active">
            <span class="sidebar-icon"><i class="fa-solid fa-utensils"></i></span>
            <span class="sidebar-label">จัดการเมนูอาหาร</span>
          </router-link>

          <router-link to="/stock" class="sidebar-item" :class="{ 'active': route.path.startsWith('/stock') }">
            <span class="sidebar-icon"><i class="fa-solid fa-boxes-stacked"></i></span>
            <span class="sidebar-label">คลังสินค้า/สต็อก</span>
          </router-link>

          <router-link to="/reports" class="sidebar-item" active-class="active">
            <span class="sidebar-icon"><i class="fa-solid fa-chart-line"></i></span>
            <span class="sidebar-label">รายงานยอดขาย</span>
          </router-link>

          <router-link v-if="isManagerOrAdminUser" to="/management" class="sidebar-item" active-class="active">
            <span class="sidebar-icon"><i class="fa-solid fa-briefcase"></i></span>
            <span class="sidebar-label">บริหารจัดการร้าน</span>
          </router-link>

          <!-- Central Kitchen section -->
          <div class="sidebar-divider" style="margin: var(--space-xs) 0;"></div>

          <router-link v-if="adminUser" to="/central-kitchen/catalog" class="sidebar-item branch-switch-btn" active-class="active">
            <span class="sidebar-icon"><i class="fa-solid fa-warehouse"></i></span>
            <span class="sidebar-label">ระบบครัวกลาง</span>
            <span v-if="pendingOrdersCount > 0" class="sidebar-badge">{{ pendingOrdersCount }}</span>
          </router-link>

          <router-link to="/requisition" class="sidebar-item" active-class="active">
            <span class="sidebar-icon"><i class="fa-solid fa-boxes-packing"></i></span>
            <span class="sidebar-label">เบิกของจากครัวกลาง</span>
          </router-link>

          <router-link to="/settings" class="sidebar-item" active-class="active">
            <span class="sidebar-icon"><i class="fa-solid fa-gear"></i></span>
            <span class="sidebar-label">ตั้งค่าระบบ</span>
          </router-link>
        </nav>

        <!-- Sidebar Footer / Logout -->
        <div class="sidebar-footer">
          <button class="sidebar-logout-btn" @click="handleLogout">
            <span class="logout-icon"><i class="fa-solid fa-right-from-bracket"></i></span>
            <span class="logout-label">ออกจากระบบ</span>
          </button>
        </div>
      </aside>

      <!-- Main Layout Body -->
      <div class="main-layout">
        <!-- App Header (Visible on Mobile) -->
        <header id="app-header">
          <!-- Left: Logged-in User Info -->
          <div class="header-left flex align-center gap-xs" v-if="user">
            <div class="header-user-badge inline-flex align-center">
              <i class="fa-solid fa-circle-user user-icon"></i>
              <span class="header-user-name">{{ user.name }}</span>
            </div>
          </div>
          <div class="header-left" v-else></div>

          <!-- Right: Branch Badge -->
          <div class="header-right flex align-center gap-xs">
            <div class="header-branch-badge inline-flex align-center">
              <i v-if="isCentralKitchenSessionActive" class="fa-solid fa-warehouse branch-icon"></i>
              <i v-else class="fa-solid fa-store branch-icon"></i>
              <span class="header-branch-name">{{ currentBranchDisplay }}</span>
            </div>
          </div>
        </header>
 
        <!-- App Main Content Views -->
        <main id="app-content" :class="{ 'has-cart-bar': hasCartBar }">
          <!-- Desktop Page Title Header (Visible on Desktop) -->
          <div class="desktop-content-header">
            <h2 class="desktop-page-title flex align-center gap-xs">
              <i v-if="route.path.startsWith('/central-kitchen')" class="fa-solid fa-warehouse text-primary mr-1" style="font-size: var(--font-md);"></i>
              <i v-else-if="route.path === '/requisition'" class="fa-solid fa-boxes-packing text-primary mr-1" style="font-size: var(--font-md);"></i>
              <span>{{ activeTitle }}</span>
            </h2>
            <div class="desktop-branch-badge" v-if="user">
              <i v-if="isCentralKitchenSessionActive" class="fa-solid fa-warehouse branch-icon"></i>
              <i v-else class="fa-solid fa-store branch-icon"></i>
              <span class="branch-label">{{ currentBranchDisplay }}</span>
            </div>
          </div>

          <router-view v-slot="{ Component }">
            <transition name="fade" mode="out-in">
              <component :is="Component" />
            </transition>
          </router-view>
        </main>

        <!-- Bottom Navigation (Visible on Mobile) -->
        <nav id="bottom-nav">
          <!-- Mode 1: Central Kitchen (5 clean tabs) -->
          <template v-if="isCentralKitchenSessionActive">
            <router-link to="/central-kitchen/catalog" class="nav-item" active-class="active">
              <span class="nav-icon flex justify-center"><i class="fa-solid fa-boxes-stacked"></i></span>
              <span class="nav-label">คลัง</span>
            </router-link>
            <router-link to="/central-kitchen/dispatch" class="nav-item" active-class="active">
              <span class="nav-icon flex justify-center"><i class="fa-solid fa-truck-arrow-right"></i></span>
              <span class="nav-label">จ่ายของ</span>
            </router-link>
            <router-link to="/central-kitchen/orders" class="nav-item" active-class="active">
              <span class="nav-icon flex justify-center relative">
                <i class="fa-solid fa-truck-ramp-box"></i>
                <span v-if="pendingOrdersCount > 0" class="badge-mini-dot"></span>
              </span>
              <span class="nav-label">คำขอเบิก</span>
            </router-link>
            <button
              type="button"
              class="nav-item border-0 bg-transparent cursor-pointer"
              :class="{ 'active': route.path === '/central-kitchen/finance' || route.path === '/central-kitchen/partners' }"
              @click="openManageChoiceSheet"
            >
              <span class="nav-icon flex justify-center"><i class="fa-solid fa-vault"></i></span>
              <span class="nav-label">การเงิน</span>
            </button>
            <router-link to="/settings" class="nav-item" active-class="active">
              <span class="nav-icon flex justify-center"><i class="fa-solid fa-gear"></i></span>
              <span class="nav-label">ตั้งค่า</span>
            </router-link>
          </template>

          <!-- Mode 2: Retail Branch POS (5 clean tabs as requested) -->
          <template v-else>
            <!-- 1. ขาย -->
            <router-link to="/pos" class="nav-item" active-class="active" data-page="pos">
              <span class="nav-icon flex justify-center"><i class="fa-solid fa-house"></i></span>
              <span class="nav-label">ขาย</span>
            </router-link>
            <!-- 2. เมนู -->
            <router-link to="/menu" class="nav-item" active-class="active" data-page="menu">
              <span class="nav-icon flex justify-center"><i class="fa-solid fa-utensils"></i></span>
              <span class="nav-label">เมนู</span>
            </router-link>
            <!-- 3. สต็อก -->
            <router-link to="/stock" class="nav-item" :class="{ 'active': route.path.startsWith('/stock') }" data-page="stock">
              <span class="nav-icon flex justify-center"><i class="fa-solid fa-boxes-stacked"></i></span>
              <span class="nav-label">สต็อก</span>
            </router-link>
            <!-- 4. จัดการร้าน (เลือกเข้า จัดการร้าน หรือ รายงาน) -->
            <button 
              type="button" 
              class="nav-item border-0 bg-transparent cursor-pointer" 
              :class="{ 'active': route.path.startsWith('/management') || route.path.startsWith('/reports') }"
              @click="openManageChoiceSheet" 
              data-page="management"
            >
              <span class="nav-icon flex justify-center"><i class="fa-solid fa-briefcase"></i></span>
              <span class="nav-label">จัดการร้าน</span>
            </button>
            <!-- 5. ตั้งค่า -->
            <router-link to="/settings" class="nav-item" active-class="active" data-page="settings">
              <span class="nav-icon flex justify-center"><i class="fa-solid fa-gear"></i></span>
              <span class="nav-label">ตั้งค่า</span>
            </router-link>
          </template>
        </nav>
      </div>
    </div>

    <!-- Mobile Action Sheet: Management or Reports Selector -->
    <transition name="fade">
      <div v-if="isManageChoiceSheetOpen" class="mobile-action-sheet-overlay" @click="closeManageChoiceSheet">
        <div class="mobile-action-sheet-content" @click.stop>
          <div class="modal-header">
            <h3>
              <i :class="isCentralKitchenSessionActive ? 'fa-solid fa-vault' : 'fa-solid fa-briefcase'"></i>
              <span>เลือกระบบที่ต้องการเข้าใช้งาน</span>
            </h3>
            <button type="button" class="modal-close" aria-label="ปิด" @click="closeManageChoiceSheet">
              <i class="fa-solid fa-xmark"></i>
            </button>
          </div>
          
          <div v-if="isCentralKitchenSessionActive" class="sheet-options-list">
            <div 
              class="sheet-option-card" 
              :class="{ 'current': route.path === '/central-kitchen/finance' }"
              @click="navigateToManage('/central-kitchen/finance')"
            >
              <div class="option-icon-wrap management-icon">
                <i class="fa-solid fa-vault"></i>
              </div>
              <div class="option-info">
                <div class="option-title">การเงินกองกลาง</div>
                <div class="option-desc">สมุดบัญชีครัวกลาง, รายรับ-รายจ่าย, ยอดค้างชำระสาขา</div>
              </div>
              <i class="fa-solid fa-chevron-right option-arrow"></i>
            </div>

            <div 
              class="sheet-option-card" 
              v-if="adminUser"
              :class="{ 'current': route.path === '/central-kitchen/partners' }"
              @click="navigateToManage('/central-kitchen/partners')"
            >
              <div class="option-icon-wrap reports-icon">
                <i class="fa-solid fa-handshake"></i>
              </div>
              <div class="option-info">
                <div class="option-title">หุ้นส่วน & ปันผล</div>
                <div class="option-desc">จัดการสัดส่วนหุ้นส่วน, คำนวณกำไรและแบ่งปันผล</div>
              </div>
              <i class="fa-solid fa-chevron-right option-arrow"></i>
            </div>
          </div>

          <div v-else class="sheet-options-list">
            <div 
              class="sheet-option-card" 
              :class="{ 'current': route.path.startsWith('/management') }"
              @click="navigateToManage('/management')"
            >
              <div class="option-icon-wrap management-icon">
                <i class="fa-solid fa-briefcase"></i>
              </div>
              <div class="option-info">
                <div class="option-title">บริหารจัดการร้าน</div>
                <div class="option-desc">บันทึกรายจ่าย, ค่าแรงพนักงาน, รอบกะลิ้นชัก</div>
              </div>
              <i class="fa-solid fa-chevron-right option-arrow"></i>
            </div>

            <div 
              class="sheet-option-card" 
              :class="{ 'current': route.path.startsWith('/reports') }"
              @click="navigateToManage('/reports')"
            >
              <div class="option-icon-wrap reports-icon">
                <i class="fa-solid fa-chart-line"></i>
              </div>
              <div class="option-info">
                <div class="option-title">รายงานยอดขาย</div>
                <div class="option-desc">สรุปยอดขายรายวัน, กราฟสถิติ, ยอดขายสินค้า</div>
              </div>
              <i class="fa-solid fa-chevron-right option-arrow"></i>
            </div>
          </div>
        </div>
      </div>
    </transition>

    <!-- Reactive Toast Containers -->
    <div id="toast-container">
      <transition-group name="toast-anim">
        <div v-for="t in uiState.toasts" :key="t.id" class="toast" :class="t.type">
          <span class="toast-icon inline-flex align-center">
            <i v-if="t.type === 'success'" class="fa-solid fa-circle-check" style="color: var(--success); font-size: var(--font-md);"></i>
            <i v-else-if="t.type === 'error'" class="fa-solid fa-circle-xmark" style="color: var(--danger); font-size: var(--font-md);"></i>
            <i v-else-if="t.type === 'info'" class="fa-solid fa-circle-info" style="color: var(--accent); font-size: var(--font-md);"></i>
            <i v-else-if="t.type === 'warning'" class="fa-solid fa-triangle-exclamation" style="color: var(--warning); font-size: var(--font-md);"></i>
            <i v-else class="fa-solid fa-circle-info" style="font-size: var(--font-md);"></i>
          </span>
          <span class="toast-message">{{ t.message }}</span>
        </div>
      </transition-group>
    </div>

    <!-- Reactive Global Modal Container (Confirm dialog) -->
    <div id="modal-container" :class="{ 'active flex align-center': uiState.confirm }">
      <div v-if="uiState.confirm" class="modal-overlay" @click="uiState.confirm.resolve(false)"></div>
      <div v-if="uiState.confirm" class="confirm-dialog" style="position:relative; z-index:2;">
        <div class="confirm-icon-badge">
          <i class="fa-solid fa-triangle-exclamation"></i>
        </div>
        <div class="confirm-title">{{ uiState.confirm.title }}</div>
        <div class="confirm-message">{{ uiState.confirm.message }}</div>
        <div class="confirm-actions">
          <button class="btn btn-secondary flex-1" @click="uiState.confirm.resolve(false)">ยกเลิก</button>
          <button class="btn btn-primary flex-1" @click="uiState.confirm.resolve(true)">ยืนยัน</button>
        </div>
      </div>
    </div>

    <!-- Reactive Loading Overlay -->
    <div v-if="uiState.loading" id="loading-overlay" class="loading-overlay">
      <div class="spinner"></div>
    </div>

  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import api from './api';
import { ui, uiState, getUser, isAdmin, isManager, isManagerOrAdmin, isStaff, getRoleLabel } from './helpers';
import { store } from './store';
import { kickDrawerSync } from './utils/printer';

// States
const user = ref(null);
const shopSettings = ref({ shop_name: 'ร้านไก่ทอดช้างแดง' });
const enteredPin = ref('');
const pinShake = ref(false);
const hasCartBar = ref(false); // Can be toggled by child view
const branches = ref([]);
const selectedBranch = ref(getUser() ? getUser().branch_id : (sessionStorage.getItem('selected_branch_id') ? Number(sessionStorage.getItem('selected_branch_id')) : null));
const isLoadingBranches = ref(true);

// Custom dropdown state for branch selector
const isBranchDropdownOpen = ref(false);
const selectedBranchName = computed(() => {
  const b = branches.value.find(x => x.id === selectedBranch.value);
  return b ? b.name + (b.address ? ' — ' + b.address : '') : '';
});
const selectBranch = (id) => {
  selectedBranch.value = id;
  isBranchDropdownOpen.value = false;
  sessionStorage.setItem('selected_branch_id', String(id));
  
  const b = branches.value.find(x => x.id === id);
  if (b && !b.name.includes('ครัวกลาง') && b.is_central_kitchen !== 1) {
    sessionStorage.setItem('last_pos_branch_id', String(id));
  }
  
  // Clear cache and pre-warm/pre-fetch for the newly selected branch
  store.clearAllCache();
  store.fetchMenu(true).catch(() => {});
  store.fetchStock(true).catch(() => {});
  store.fetchModifiers(true).catch(() => {});
  store.fetchSettingsData(id, true).catch(() => {});
};

const route = useRoute();
const router = useRouter();

const triggerDrawerKick = () => {
  // 1. Dispatch DOM keyboard event for ESC (in case Sunmi system hooks webview keys)
  const event = new KeyboardEvent('keydown', {
    key: 'Escape',
    code: 'Escape',
    keyCode: 27,
    which: 27,
    bubbles: true,
    cancelable: true
  });
  document.dispatchEvent(event);

  // 2. Call our ESC/POS cash drawer kick command (redirect to RawBT using correct raw intent)
  try {
    kickDrawerSync();
    ui.showToast('ส่งคำสั่งดีดเปิดลิ้นชักแล้ว 🔓', 'success');
  } catch (err) {
    console.error('Failed to trigger printer drawer kick:', err);
    ui.showToast('ดีดลิ้นชักล้มเหลว: ' + err.message, 'error');
  }
};

// Watch user state to dynamically apply body class for css display states
watch(user, (newUser) => {
  if (newUser) {
    document.body.classList.remove('not-logged-in');
    document.body.classList.add('logged-in');
  } else {
    document.body.classList.remove('logged-in');
    document.body.classList.add('not-logged-in');
  }
}, { immediate: true });

// Computed properties
const adminUser = computed(() => {
  return user.value && user.value.role === 'admin';
});

const isManagerOrAdminUser = computed(() => {
  return user.value && ['admin', 'manager'].includes(user.value.role);
});

// Active session mode tracking (Central Kitchen vs Retail POS)
const isCentralKitchenMode = ref(sessionStorage.getItem('is_central_kitchen') === '1');

// Watch route to automatically track CK mode and clear when navigating back to POS/store pages
watch(() => route.path, (newPath) => {
  if (newPath.startsWith('/central-kitchen')) {
    isCentralKitchenMode.value = true;
    sessionStorage.setItem('is_central_kitchen', '1');
  } else if (newPath === '/pos' || newPath === '/menu' || newPath === '/management' || newPath === '/reports' || newPath === '/requisition') {
    isCentralKitchenMode.value = false;
    sessionStorage.removeItem('is_central_kitchen');
  }
}, { immediate: true });

const isCentralKitchenSessionActive = computed(() => {
  if (route.path.startsWith('/central-kitchen')) return true;
  if (isCentralKitchenMode.value || sessionStorage.getItem('is_central_kitchen') === '1') return true;
  const branchName = selectedBranchName.value || sessionStorage.getItem('selected_branch_name') || '';
  if (branchName.includes('ครัวกลาง')) return true;
  const b = branches.value.find(x => x.id === selectedBranch.value || (user.value && x.id === user.value.branch_id));
  if (b && (b.is_central_kitchen === 1 || b.name.includes('ครัวกลาง'))) return true;
  return false;
});

const switchToPosBranch = () => {
  isCentralKitchenMode.value = false;
  sessionStorage.removeItem('is_central_kitchen');

  // 1. Look for logged-in user branch first if it is a retail branch
  const userBranchId = user.value?.branch_id || (getUser() ? getUser().branch_id : null);
  let retailBranch = branches.value.find(b => b.id === userBranchId && !b.name.includes('ครัวกลาง') && b.is_central_kitchen !== 1);

  // 2. If user branch is central kitchen or not found, check last used POS branch
  if (!retailBranch) {
    const lastPosId = sessionStorage.getItem('last_pos_branch_id') ? Number(sessionStorage.getItem('last_pos_branch_id')) : null;
    retailBranch = branches.value.find(b => b.id === lastPosId && !b.name.includes('ครัวกลาง') && b.is_central_kitchen !== 1);
  }

  // 3. Fallback to first available retail branch
  if (!retailBranch) {
    retailBranch = branches.value.find(b => !b.name.includes('ครัวกลาง') && b.is_central_kitchen !== 1) || branches.value[0];
  }

  if (retailBranch) {
    selectBranch(retailBranch.id);
  }
  router.push('/pos');
};

const pendingOrdersCount = ref(0);
const loadPendingOrdersCount = async () => {
  if (!isCentralKitchenSessionActive.value) return;
  try {
    const res = await api.centralKitchen.getTransfers({ status: 'pending' });
    if (res.success && res.data) {
      pendingOrdersCount.value = res.data.length;
    }
  } catch (e) {
    // ignore
  }
};

watch(() => [route.path, isCentralKitchenSessionActive.value], () => {
  if (isCentralKitchenSessionActive.value) {
    loadPendingOrdersCount();
  }
}, { immediate: true });

// Mobile Action Sheet & Branch Display Handlers
const isManageChoiceSheetOpen = ref(false);
const openManageChoiceSheet = () => {
  isManageChoiceSheetOpen.value = true;
};
const closeManageChoiceSheet = () => {
  isManageChoiceSheetOpen.value = false;
};
const navigateToManage = (path) => {
  isManageChoiceSheetOpen.value = false;
  router.push(path);
};

const currentBranchDisplay = computed(() => {
  if (isCentralKitchenSessionActive.value) {
    return 'ครัวกลาง';
  }
  const b = branches.value.find(x => x.id === selectedBranch.value || (user.value && x.id === user.value.branch_id));
  if (b) {
    return b.name;
  }
  const savedName = sessionStorage.getItem('selected_branch_name');
  if (savedName) return savedName;
  return shopSettings.value?.shop_name || 'ร้านไก่ทอดช้างแดง';
});

const activeTitle = computed(() => {
  if (route.path.startsWith('/central-kitchen')) {
    const tab = route.params.tab || 'catalog';
    const tabTitles = {
      catalog: 'แคตตาล็อก',
      dispatch: 'จ่ายของให้สาขา',
      orders: 'คำขอเบิกจากสาขา',
      history: 'ประวัติเติม & เบิก',
      finance: 'การเงินกองกลาง',
      partners: 'หุ้นส่วน & ปันผล'
    };
    return tabTitles[tab] || 'ครัวกลาง';
  }

  const titles = {
    '/pos': 'ร้านไก่ทอดช้างแดง',
    '/requisition': 'เบิกของจากครัวกลาง',
    '/management': 'บริหารจัดการร้าน',
    '/menu': 'จัดการเมนู',
    '/stock': 'คลังสินค้า',
    '/stock/cook': 'คลังสินค้า',
    '/stock/bulk': 'คลังสินค้า',
    '/reports': 'รายงานยอดขาย',
    '/settings': 'ตั้งค่าระบบ'
  };
  return titles[route.path] || 'ช้างแดง POS';
});

// Keypad press handler
const pressKey = (key) => {
  // Key press haptic scale effect
  if (key === 'C') {
    enteredPin.value = '';
    return;
  }
  
  if (enteredPin.value.length < 4) {
    enteredPin.value += key;
    
    if (enteredPin.value.length === 4) {
      submitPin();
    }
  }
};

// Login Pin Verification
const submitPin = async () => {
  ui.showLoading();
  try {
    const res = await api.auth.login(enteredPin.value, selectedBranch.value);
    if (res.success) {
      sessionStorage.setItem('pos_user', JSON.stringify(res.data.user));
      user.value = res.data.user;
      const branchName = res.data.branch ? res.data.branch.name : '';
      if (branchName) {
        sessionStorage.setItem('selected_branch_name', branchName);
      }
      if (res.data.user?.branch_id && !branchName.includes('ครัวกลาง')) {
        sessionStorage.setItem('last_pos_branch_id', String(res.data.user.branch_id));
      }
      ui.showToast(`ยินดีต้อนรับคุณ ${user.value.name} 🎉${branchName ? ' (สาขา: ' + branchName + ')' : ''}`, 'success');
      enteredPin.value = '';
      if (branchName.includes('ครัวกลาง')) {
        router.push('/central-kitchen/catalog');
      } else {
        router.push('/pos');
      }
    } else {
      throw new Error('รหัส PIN ไม่ถูกต้อง');
    }
  } catch (e) {
    pinShake.value = true;
    ui.showToast(e.message || 'รหัสผ่าน PIN ไม่ถูกต้อง กรุณาลองใหม่', 'error');
    enteredPin.value = '';
    setTimeout(() => {
      pinShake.value = false;
    }, 500);
  } finally {
    ui.hideLoading();
  }
};

// Logout Handler
const handleLogout = async () => {
  const confirm = await ui.showConfirm('ออกจากระบบ', 'คุณต้องการออกจากระบบ POS ใช่หรือไม่?');
  if (confirm) {
    sessionStorage.removeItem('pos_user');
    sessionStorage.removeItem('last_pos_branch_id');
    user.value = null;
    store.clearAllCache(); // Clear store cache on logout
    enteredPin.value = '';
    ui.showToast('ออกจากระบบเรียบร้อย', 'info');
    router.push('/');
  }
};

// Global Events / Init
const loadSettings = async () => {
  try {
    const res = await api.settings.getAll();
    if (res.success) {
      shopSettings.value = res.data;
    }
  } catch (e) {
    console.warn('⚠️ Could not load settings:', e.message);
  }
};


// Load branches list for login screen
const loadBranches = async () => {
  isLoadingBranches.value = true;
  try {
    const res = await api.auth.getBranches();
    if (res.success && Array.isArray(res.data)) {
      branches.value = res.data;
      if (res.data.length > 0 && !selectedBranch.value) {
        selectedBranch.value = res.data[0].id;
      }
      if (selectedBranch.value) {
        sessionStorage.setItem('selected_branch_id', String(selectedBranch.value));
        // Pre-warm Turso DB connection and preload cache in the background for this default branch
        store.fetchMenu().catch(() => {});
        store.fetchStock().catch(() => {});
        store.fetchModifiers().catch(() => {});
        store.fetchSettingsData(selectedBranch.value).catch(() => {});
      }
    }
  } catch (e) {
    console.warn('⚠️ Could not load branches:', e.message);
  } finally {
    isLoadingBranches.value = false;
  }
};

const closeBranchDropdown = () => {
  isBranchDropdownOpen.value = false;
};

let dragScrollObserver = null;

const initDragToScroll = () => {
  const attachEvents = (el) => {
    let isDown = false;
    let startX;
    let scrollLeft;
    let hasDragged = false;

    el.addEventListener('mousedown', (e) => {
      isDown = true;
      hasDragged = false;
      startX = e.pageX - el.offsetLeft;
      scrollLeft = el.scrollLeft;
      el.style.cursor = 'grabbing';
      el.style.userSelect = 'none';
    });

    el.addEventListener('mouseleave', () => {
      isDown = false;
      el.style.cursor = 'grab';
    });

    el.addEventListener('mouseup', () => {
      isDown = false;
      el.style.cursor = 'grab';
    });

    el.addEventListener('mousemove', (e) => {
      if (!isDown) return;
      e.preventDefault();
      const x = e.pageX - el.offsetLeft;
      const walk = (x - startX) * 1.5;
      if (Math.abs(walk) > 5) {
        hasDragged = true;
      }
      el.scrollLeft = scrollLeft - walk;
    });

    // Capture phase click handler to block click if dragged
    el.addEventListener('click', (e) => {
      if (hasDragged) {
        e.preventDefault();
        e.stopPropagation();
      }
    }, true);

    // Initial cursor style
    el.style.cursor = 'grab';
  };

  // Find all current elements
  document.querySelectorAll('.category-tabs').forEach(attachEvents);

  // Monitor DOM for new category-tabs dynamically loaded by views
  dragScrollObserver = new MutationObserver((mutations) => {
    mutations.forEach((mutation) => {
      mutation.addedNodes.forEach((node) => {
        if (node.nodeType === 1) {
          if (node.classList && node.classList.contains('category-tabs')) {
            attachEvents(node);
          }
          const nested = node.querySelectorAll ? node.querySelectorAll('.category-tabs') : [];
          nested.forEach(attachEvents);
        }
      });
    });
  });

  dragScrollObserver.observe(document.body, { childList: true, subtree: true });
};

onMounted(() => {
  user.value = getUser();
  loadSettings();
  loadBranches();
  initDragToScroll();

  // Listen to global events for cart bar visibility
  window.addEventListener('cart-state-change', (e) => {
    hasCartBar.value = e.detail && e.detail.hasItems;
  });

  // Close branch selector dropdown when clicking outside
  window.addEventListener('click', closeBranchDropdown);
  window.addEventListener('trigger-logout', handleLogout);
});

onUnmounted(() => {
  window.removeEventListener('click', closeBranchDropdown);
  window.removeEventListener('trigger-logout', handleLogout);
  if (dragScrollObserver) {
    dragScrollObserver.disconnect();
  }
});
</script>

<style>
/* App Transitions */
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.15s ease;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

/* Toast Transitions */
.toast-anim-enter-active,
.toast-anim-leave-active {
  transition: all 0.3s ease;
}
.toast-anim-enter-from {
  opacity: 0;
  transform: translateY(-20px);
}
.toast-anim-leave-to {
  opacity: 0;
  transform: translateY(-20px) scale(0.9);
}

/* Retro Diner Checker Flag Sidebar Styles */
.retro-checker-sidebar {
  position: fixed;
  top: 0;
  bottom: 0;
  width: 40px;
  background-image: 
    linear-gradient(45deg, var(--primary) 25%, transparent 25%), 
    linear-gradient(-45deg, var(--primary) 25%, transparent 25%), 
    linear-gradient(45deg, transparent 75%, var(--primary) 75%), 
    linear-gradient(-45deg, transparent 75%, var(--primary) 75%);
  background-size: 20px 20px;
  background-position: 0 0, 0 10px, 10px -10px, -10px 0;
  background-color: var(--bg-primary);
  opacity: 0.85;
  box-shadow: var(--shadow-md);
  z-index: 1;
}
.retro-checker-sidebar.left {
  left: 0;
  border-right: 3px solid var(--accent);
}
.retro-checker-sidebar.right {
  right: 0;
  border-left: 3px solid var(--accent);
}

/* Hide sidebars on small screens to keep it clean and focused */
@media (max-width: 580px) {
  .retro-checker-sidebar {
    display: none;
  }
}

/* --- Login Screen --- */
.login-screen {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
  min-height: 100dvh;
  padding: var(--space-2xl);
}

.login-card {
  width: 100%;
  max-width: 340px;
  text-align: center;
}

/* --- Branch Selector Custom Style --- */
.branch-label {
  font-size: var(--font-base) !important; /* 16px - Highly readable on mobile! */
  font-weight: var(--font-weight-bold) !important;
  color: var(--text-primary) !important;
  display: block !important;
  margin-bottom: var(--space-sm) !important;
  text-align: left !important;
}

.branch-select {
  width: 100% !important;
  padding: 12px 48px 12px var(--space-md) !important; /* 48px right padding to ensure plenty of space for text */
  font-size: var(--font-base) !important; /* 16px - Matches other input fields! */
  border-radius: var(--radius-md) !important;
  border: 2px solid var(--border-color) !important;
  background-color: var(--card-bg) !important;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%236e4e37' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'/%3E%3C/svg%3E") !important;
  background-repeat: no-repeat !important;
  background-position: right 20px center !important; /* Positioned chevron 20px left, away from edge! */
  cursor: pointer !important;
  appearance: none !important;
  -webkit-appearance: none !important;
  -moz-appearance: none !important;
  transition: all var(--transition-base) !important;
}

.branch-select:focus {
  border-color: var(--primary) !important;
  box-shadow: 0 0 0 3px var(--primary-glow) !important;
  outline: none !important;
}

/* Skeleton Loader Shimmer (Warm Reddish tones for Chang Dang brand!) */
.skeleton-pulse {
  display: block;
  background: linear-gradient(
    90deg,
    rgba(139, 3, 19, 0.04) 25%,
    rgba(139, 3, 19, 0.08) 50%,
    rgba(139, 3, 19, 0.04) 75%
  );
  background-size: 200% 100%;
  animation: skeleton-loading 1.5s infinite ease-in-out;
}

@keyframes skeleton-loading {
  0% {
    background-position: 200% 0;
  }
  100% {
    background-position: -200% 0;
  }
}

.login-logo {
  font-size: 4rem;
  margin-bottom: var(--space-lg);
  animation: float 3s ease-in-out infinite;
}

.login-title {
  font-size: var(--font-xl);
  font-weight: var(--font-weight-bold);
  background: var(--gradient-primary);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
  margin-bottom: var(--space-xs);
}

.login-subtitle {
  font-size: var(--font-sm);
  color: var(--text-secondary);
  margin-bottom: var(--space-3xl);
}

.login-user-select {
  margin-bottom: var(--space-2xl);
}

/* --- Header --- */
#app-header {
  position: fixed;
  top: 0;
  left: 50%;
  transform: translateX(-50%);
  width: 100%;
  max-width: var(--max-width);
  height: var(--header-height);
  background: rgba(255, 247, 223, 0.94);
  backdrop-filter: var(--glass-blur);
  -webkit-backdrop-filter: var(--glass-blur);
  border-bottom: 2px solid var(--primary-light);
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 var(--space-md);
  z-index: 100;
}
/* Retro Checkered strip under header */
#app-header::after {
  content: '';
  position: absolute;
  bottom: -4px;
  left: 0;
  width: 100%;
  height: 4px;
  background-image: 
    linear-gradient(45deg, var(--primary) 25%, transparent 25%), 
    linear-gradient(-45deg, var(--primary) 25%, transparent 25%), 
    linear-gradient(45deg, transparent 75%, var(--primary) 75%), 
    linear-gradient(-45deg, transparent 75%, var(--primary) 75%);
  background-size: 8px 8px;
  background-position: 0 0, 0 4px, 4px -4px, -4px 0;
  background-color: var(--bg-primary);
}

#app-header .header-left {
  display: flex;
  align-items: center;
  gap: var(--space-xs);
  min-width: 0;
  flex: 1;
}

#app-header .header-right {
  display: flex;
  align-items: center;
  gap: var(--space-xs);
  flex-shrink: 0;
}

.header-user-badge,
.header-branch-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  background: #ffffff;
  border: 1.5px solid var(--primary-light);
  border-radius: var(--radius-full);
  height: 32px;
  padding: 0 12px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
  box-sizing: border-box;
}

.header-user-badge {
  max-width: 140px;
}

.header-branch-badge {
  max-width: calc(100vw - 160px);
}

.header-user-badge .user-icon,
.header-branch-badge .branch-icon {
  font-size: var(--font-sm);
  color: var(--primary, #8b0313);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  
}

.header-user-name,
.header-branch-name {
  font-size: var(--font-sm);
  font-weight: var(--font-weight-bold);
  color: #111111;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  display: inline-flex;
  align-items: center;
  line-height: 1;
  transform: translateY(-1.2px);
}

#app-header .header-btn {
  height: 32px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--radius-md);
  background: rgba(139, 3, 19, 0.06) !important;
  border: 1px solid rgba(139, 3, 19, 0.12) !important;
  color: var(--primary) !important;
  font-size: var(--font-sm);
  font-weight: var(--font-weight-bold);
  padding: 0 10px !important;
  gap: 4px;
  width: auto !important;
  cursor: pointer;
  transition: var(--transition-base);
}

#app-header .header-btn:active {
  transform: scale(0.92);
  background: var(--card-bg-active);
}

/* --- Bottom Navigation --- */
#bottom-nav {
  position: fixed;
  bottom: 0;
  left: 50%;
  transform: translateX(-50%);
  width: 100%;
  max-width: var(--max-width);
  height: calc(var(--bottom-nav-height) + var(--safe-bottom));
  padding-bottom: var(--safe-bottom);
  background: rgba(255, 247, 223, 0.95);
  backdrop-filter: var(--glass-blur-heavy);
  -webkit-backdrop-filter: var(--glass-blur-heavy);
  border-top: 2px solid var(--primary-light);
  display: flex;
  align-items: center;
  justify-content: space-evenly;
  z-index: 100;
  padding-left: var(--space-2xs);
  padding-right: var(--space-2xs);
  overflow-x: hidden;
}

/* Retro Checkered strip above bottom navigation */
#bottom-nav::before {
  content: '';
  position: absolute;
  top: -4px;
  left: 0;
  width: 100%;
  height: 4px;
  background-image: 
    linear-gradient(45deg, var(--primary) 25%, transparent 25%), 
    linear-gradient(-45deg, var(--primary) 25%, transparent 25%), 
    linear-gradient(45deg, transparent 75%, var(--primary) 75%), 
    linear-gradient(-45deg, transparent 75%, var(--primary) 75%);
  background-size: 8px 8px;
  background-position: 0 0, 0 4px, 4px -4px, -4px 0;
  background-color: var(--bg-primary);
}

.nav-item {
  flex: 1 1 0;
  max-width: 76px;
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  padding: 6px 2px;
  color: var(--text-tertiary);
  font-size: var(--font-xs);
  font-weight: var(--font-weight-medium);
  transition: all var(--transition-base);
  position: relative;
  -webkit-tap-highlight-color: transparent;
  border-radius: var(--radius-lg);
  border: none;
  background: transparent;
  cursor: pointer;
  text-decoration: none;
}

/* Mobile Action Sheet (Slide up modal for จัดการร้าน) */
.mobile-action-sheet-overlay {
  position: fixed;
  top: 0;
  left: 0;
  width: 100vw;
  height: 100dvh;
  background: rgba(0, 0, 0, 0.45);
  backdrop-filter: blur(2px);
  z-index: 1200;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
}

.mobile-action-sheet-content {
  background: var(--bg-primary);
  border-top-left-radius: var(--radius-xl);
  border-top-right-radius: var(--radius-xl);
  overflow-x: hidden;
  overflow-y: auto;
  padding: 0 0 calc(var(--bottom-nav-height, 64px) + 56px + var(--safe-bottom));
  max-height: 85dvh;
  box-shadow: 0 -4px 20px rgba(0, 0, 0, 0.15);
  max-width: var(--max-width);
  margin: 0 auto;
  width: 100%;
  animation: slideUpActionSheet 0.25s cubic-bezier(0.16, 1, 0.3, 1);
}

@keyframes slideUpActionSheet {
  from { transform: translateY(100%); }
  to { transform: translateY(0); }
}

.sheet-options-list {
  display: flex;
  flex-direction: column;
  gap: var(--space-sm);
  padding: var(--space-lg) var(--space-lg) 0;
}

.sheet-option-card {
  display: flex;
  align-items: center;
  gap: var(--space-md);
  padding: var(--space-md);
  background: #ffffff;
  border: 1.5px solid var(--border-color);
  border-radius: var(--radius-lg);
  cursor: pointer;
  transition: all var(--transition-base);
  min-height: 76px;
}

.sheet-option-card:active {
  transform: scale(0.98);
  background: rgba(139, 3, 19, 0.05);
  border-color: var(--primary-light);
}

.sheet-option-card.current {
  background: #ffffff;
  border-color: var(--primary);
}

.sheet-option-card .option-icon-wrap {
  width: 44px;
  height: 44px;
  border-radius: var(--radius-md);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: var(--font-lg);
  flex-shrink: 0;
}

.sheet-option-card .option-icon-wrap.management-icon {
  background: rgba(139, 3, 19, 0.1);
  color: var(--primary);
}

.sheet-option-card .option-icon-wrap.reports-icon {
  background: rgba(2, 132, 199, 0.1);
  color: #0284c7;
}

.sheet-option-card .option-info {
  flex: 1;
  min-width: 0;
}

.sheet-option-card .option-title {
  font-size: var(--font-base);
  font-weight: var(--font-weight-bold);
  color: var(--text-primary);
  margin-bottom: 2px;
}

.sheet-option-card .option-desc {
  font-size: var(--font-xs);
  color: var(--text-secondary);
  line-height: 1.3;
}

.sheet-option-card .option-arrow {
  color: var(--text-tertiary);
  font-size: var(--font-sm);
}

.nav-item .nav-label {
  font-size: clamp(9.5px, 2.6vw, 11.5px);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100%;
}

.nav-item .nav-icon {
  font-size: var(--font-lg);
  transition: var(--transition-base);
  height: 1.35rem;
}

.nav-item.active {
  color: var(--primary) !important;
  background: rgba(139, 3, 19, 0.08) !important; /* Premium brand-colored translucent pill background */
  font-weight: var(--font-weight-bold) !important;
}

.nav-item.active .nav-icon {
  transform: scale(1.05);
}

/* Remove active red top border line */
.nav-item.active::before {
  display: none !important;
}

.nav-item:active {
  transform: scale(0.92);
  background: rgba(255, 255, 255, 0.05);
}

/* --- Toast Notifications --- */
#toast-container {
  position: fixed;
  top: 72px; /* Positioned below mobile header */
  left: 50%;
  transform: translateX(-50%);
  width: 90%;
  max-width: 400px;
  z-index: 2000;
  display: flex;
  flex-direction: column;
  align-items: center; /* Prevent toast cards from stretching full width */
  gap: var(--space-sm);
  pointer-events: none;
}

.toast {
  display: flex;
  align-items: center;
  gap: var(--space-md);
  padding: var(--space-md) var(--space-lg);
  background: var(--bg-secondary);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  backdrop-filter: var(--glass-blur);
  -webkit-backdrop-filter: var(--glass-blur);
  box-shadow: var(--shadow-lg);
  font-size: var(--font-sm);
  color: var(--text-primary);
  pointer-events: auto;
}

.toast.removing {
  animation: toastOut 0.25s ease forwards;
}

.toast-icon {
  font-size: var(--font-lg);
  flex-shrink: 0;
}

.toast.success { border-left: 3px solid var(--success); }
.toast.success .toast-icon { color: var(--success); }

.toast.error { border-left: 3px solid var(--danger); }
.toast.error .toast-icon { color: var(--danger); }

.toast.info { border-left: 3px solid var(--accent); }
.toast.info .toast-icon { color: var(--accent); }

.toast.warning { border-left: 3px solid var(--warning); }
.toast.warning .toast-icon { color: var(--warning); }

/* --- Confirm Dialog --- */
.confirm-dialog {
  width: calc(100% - 32px);
  max-width: 380px;
  margin: auto;
  background: var(--bg-primary);
  border: 1.5px solid rgba(139, 3, 19, 0.2);
  border-radius: var(--radius-2xl);
  padding: var(--space-2xl) var(--space-xl);
  text-align: center;
  box-shadow: 0 24px 60px -12px rgba(45, 15, 8, 0.55), 0 8px 24px -4px rgba(0, 0, 0, 0.35);
  animation: scaleIn 0.25s cubic-bezier(0.32, 0.72, 0, 1);
}

.confirm-icon-badge {
  width: 56px;
  height: 56px;
  margin: 0 auto var(--space-md);
  border-radius: 50%;
  background: rgba(173, 40, 30, 0.12);
  border: 1.5px solid rgba(173, 40, 30, 0.25);
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--danger);
  font-size: var(--font-xl);
}

.confirm-title {
  font-size: var(--font-lg);
  font-weight: var(--font-weight-bold);
  color: var(--text-primary);
  margin-bottom: var(--space-xs);
}

.confirm-message {
  font-size: var(--font-sm);
  color: var(--text-secondary);
  line-height: 1.55;
  margin-bottom: var(--space-xl);
  white-space: pre-line;
}

.confirm-actions {
  display: flex;
  gap: var(--space-md);
}


/* --- Keypad --- */
.keypad {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: var(--space-sm);
  padding: var(--space-md);
}

.keypad-key {
  height: 56px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--card-bg);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  font-size: var(--font-xl);
  font-weight: var(--font-weight-semibold);
  color: var(--text-primary);
  transition: all var(--transition-base);
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  user-select: none;
}

.keypad-key:active {
  transform: scale(0.95);
  background: var(--card-bg-active);
}

.keypad-key.key-clear {
  color: var(--danger-light);
}

.keypad-key.key-confirm {
  background: var(--gradient-primary);
  color: white;
  border-color: transparent;
}

.keypad-key.key-backspace {
  color: var(--warning-light);
}

/* PIN Display */
.pin-display {
  display: flex;
  justify-content: center;
  gap: var(--space-lg);
  padding: var(--space-2xl);
}

.pin-dot {
  width: 16px;
  height: 16px;
  border-radius: 50%;
  border: 2px solid var(--border-color-light);
  background: transparent;
  transition: all var(--transition-base);
}

.pin-dot.filled {
  background: var(--primary);
  border-color: var(--primary);
  box-shadow: 0 0 10px var(--primary-glow);
  animation: pinDotFill 0.2s ease;
}

/* --- Responsive Layout for Desktop / Tablet --- */
@media (min-width: 1024px) {
  /* ทุกๆการแจ้งเตือน ต้องแจ้งด้านบน ตรงกลางหน้าจอเสมอ (ไม่ว่าจะล็อกอินอยู่หรือไม่ก็ตาม) */
  #toast-container {
    top: 24px;
    left: 50% !important;
    transform: translateX(-50%) !important;
  }

  /* Desktop Sidebar styling */
  #app-sidebar {
    width: var(--sidebar-width);
    height: 100dvh;
    position: fixed;
    top: 0;
    left: 0;
    background: rgba(255, 247, 223, 0.95);
    backdrop-filter: var(--glass-blur-heavy);
    -webkit-backdrop-filter: var(--glass-blur-heavy);
    border-right: 3px solid var(--primary-light);
    display: flex !important;
    flex-direction: column;
    z-index: 1000;
    padding: var(--space-xl) var(--space-lg);
    box-shadow: var(--shadow-lg);
  }

  /* Retro Diner Checkered Border on Sidebar right border */
  #app-sidebar::after {
    content: '';
    position: absolute;
    top: 0;
    right: -6px;
    width: 6px;
    height: 100%;
    background-image: 
      linear-gradient(45deg, var(--primary) 25%, transparent 25%), 
      linear-gradient(-45deg, var(--primary) 25%, transparent 25%), 
      linear-gradient(45deg, transparent 75%, var(--primary) 75%), 
      linear-gradient(-45deg, transparent 75%, var(--primary) 75%);
    background-size: 12px 12px;
    background-position: 0 0, 0 6px, 6px -6px, -6px 0;
    background-color: var(--bg-primary);
  }

  .sidebar-brand {
    display: flex;
    align-items: center;
    gap: var(--space-md);
    padding: var(--space-sm) 0;
    text-align: left;
  }

  .sidebar-brand .brand-emoji {
    font-size: 2.8rem;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 32px;
    height: 32px;
  }

  .sidebar-brand .brand-logo-img {
    width: 28px;
    height: 28px;
    object-fit: contain;
  }

  .sidebar-brand .brand-name {
    font-size: var(--font-lg);
    font-weight: var(--font-weight-bold);
    color: var(--primary);
    background: var(--gradient-primary);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
    background-clip: text;
  }

  .sidebar-brand .brand-tagline {
    font-size: var(--font-xs);
    color: var(--text-tertiary);
    text-transform: uppercase;
    letter-spacing: 1px;
    display: block;
    margin-top: -2px;
  }

  .sidebar-divider {
    height: 2px;
    background: rgba(139, 3, 19, 0.08);
    margin: var(--space-lg) 0;
    border-radius: var(--radius-full);
  }

  .sidebar-user {
    display: flex;
    align-items: center;
    gap: var(--space-md);
    padding: var(--space-sm) var(--space-md);
    background: var(--card-bg);
    border: 1.5px solid var(--primary-light);
    border-radius: var(--radius-lg);
    text-align: left;
  }

  .sidebar-user .user-avatar {
    font-size: var(--font-xl);
    background: transparent;
    width: 40px;
    height: 40px;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .sidebar-user .user-avatar .avatar-icon {
    font-size: 2.2rem;
    color: var(--primary);
  }

  .sidebar-user .user-name {
    font-size: var(--font-base);
    font-weight: var(--font-weight-semibold);
    color: var(--text-primary);
  }

  .sidebar-user .user-role-badge {
    font-size: var(--font-xs);
    padding: 2px 8px;
    border-radius: var(--radius-full);
    display: inline-block;
    font-weight: var(--font-weight-medium);
  }

  .sidebar-user .user-role-badge.admin {
    background: rgba(139, 3, 19, 0.1);
    color: var(--primary-light);
  }

  .sidebar-user .user-role-badge.manager {
    background: rgba(197, 118, 0, 0.12);
    color: #c57600;
  }

  .sidebar-user .user-role-badge.staff {
    background: rgba(42, 157, 143, 0.1);
    color: var(--success);
  }

  .sidebar-menu {
    display: flex;
    flex-direction: column;
    gap: var(--space-sm);
    flex-grow: 1;
    margin-top: var(--space-md);
  }

  .sidebar-item {
    display: flex;
    align-items: center;
    gap: var(--space-md);
    padding: var(--space-md) var(--space-lg);
    color: var(--text-secondary);
    font-size: var(--font-base);
    font-weight: var(--font-weight-medium);
    border-radius: var(--radius-md);
    transition: all var(--transition-base);
  }

  .sidebar-item .sidebar-icon {
    font-size: var(--font-lg);
  }

  .sidebar-item:hover {
    background: var(--bg-secondary);
    color: var(--primary);
    transform: translateX(4px);
  }

  .sidebar-item.active {
    background: var(--gradient-primary);
    color: white;
    box-shadow: var(--shadow-glow-primary);
    transform: translateX(6px);
  }

  .sidebar-badge {
    margin-left: auto;
    background-color: var(--primary);
    color: white;
    border-radius: 999px;
    font-size: var(--font-xxs);
    padding: 2px 8px;
    font-weight: bold;
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.2);
  }

  .sidebar-item.active .sidebar-badge {
    background-color: white;
    color: var(--primary);
  }

  .sidebar-footer {
    padding-top: var(--space-md);
    margin-top: auto;
    border-top: 1px dashed rgba(139, 3, 19, 0.12);
  }

  .sidebar-logout-btn {
    display: flex;
    align-items: center;
    gap: var(--space-md);
    padding: 10px var(--space-md);
    width: 100%;
    color: var(--primary);
    font-size: var(--font-sm);
    font-weight: var(--font-weight-semibold);
    border-radius: var(--radius-md);
    background: #ffffff;
    border: 1.5px solid rgba(139, 3, 19, 0.15);
    cursor: pointer;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
    transition: all var(--transition-base);
  }

  .sidebar-logout-btn .logout-icon {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 32px;
    height: 32px;
    border-radius: var(--radius-sm);
    background: rgba(139, 3, 19, 0.08);
    color: var(--primary);
    font-size: var(--font-base);
    transition: all var(--transition-base);
    flex-shrink: 0;
  }

  .sidebar-logout-btn:hover {
    background: var(--primary);
    color: #ffffff;
    border-color: var(--primary);
    box-shadow: 0 4px 12px rgba(139, 3, 19, 0.2);
    transform: translateY(-2px);
  }

  .sidebar-logout-btn:hover .logout-icon {
    background: rgba(255, 255, 255, 0.2);
    color: #ffffff;
  }

  .sidebar-logout-btn:active {
    transform: translateY(0);
  }

  /* Content header on Desktop */
  .desktop-content-header {
    display: flex !important;
    justify-content: space-between;
    align-items: center;
    margin-bottom: var(--space-2xl);
    padding-bottom: var(--space-md);
    border-bottom: 2px dashed rgba(139, 3, 19, 0.1);
  }

  .desktop-content-header .desktop-page-title {
    font-size: var(--font-lg);
    font-weight: var(--font-weight-bold);
    background: var(--gradient-primary);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
    background-clip: text;
  }

  .desktop-content-header .desktop-branch-badge {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    background: #ffffff;
    border: 1.5px solid var(--primary-light);
    border-radius: var(--radius-full);
    height: 38px;
    padding: 0 18px;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
    box-sizing: border-box;
  }

  .desktop-content-header .desktop-branch-badge .branch-icon {
    font-size: var(--font-base);
    color: var(--primary, #8b0313);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    
  }

  .desktop-content-header .desktop-branch-badge .branch-label {
    font-size: var(--font-base);
    font-weight: var(--font-weight-bold);
    color: #111111;
    display: inline-flex;
    align-items: center;
    white-space: nowrap;
    line-height: 1;
    transform: translateY(4px);
  }

  .desktop-content-header .desktop-user-profile {
    display: flex;
    align-items: center;
    gap: var(--space-md);
    font-size: var(--font-lg);
  }

  .desktop-content-header .desktop-user-profile .user-badge {
    font-size: var(--font-xs);
    padding: 2px 10px;
    border-radius: var(--radius-full);
    font-weight: var(--font-weight-semibold);
  }

  .desktop-content-header .desktop-user-profile .user-badge.admin {
    background: var(--gradient-primary);
    color: white;
  }

  .desktop-content-header .desktop-user-profile .user-badge.staff {
    background: var(--gradient-success);
    color: white;
  }

  .branch-switch-btn {
    background: rgba(139, 3, 19, 0.04);
    border: 1px dashed rgba(139, 3, 19, 0.2);
    color: var(--primary) !important;
    cursor: pointer;
  }

  .branch-switch-btn:hover {
    background: rgba(139, 3, 19, 0.09) !important;
  }
}

.badge-mini-dot {
  position: absolute;
  top: 0;
  right: -4px;
  width: 8px;
  height: 8px;
  background-color: var(--primary);
  border-radius: 50%;
  border: 1px solid white;
}
</style>
