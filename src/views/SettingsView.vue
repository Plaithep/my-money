<script setup lang="ts">
import { ref, onMounted, computed } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import { useAccountsStore, type Account } from '../stores/accounts'
import { useBudgetsStore } from '../stores/budgets'
import { useCategoriesStore } from '../stores/categories'
import { CATEGORY_ICON_OPTIONS, categoryLabel } from '../lib/categories'
import type { Category, TransactionType } from '../types'
import CategoryIcon from '../components/CategoryIcon.vue'
import { formatMoney } from '../lib/money'
import { useI18n } from 'vue-i18n'
import {
  Languages,
  Moon,
  Sun,
  LogOut,
  Info,
  Wallet,
  Pencil,
  Trash2,
  Plus,
  X,
  Target,
  Shapes
} from 'lucide-vue-next'

const router = useRouter()
const authStore = useAuthStore()
const accountsStore = useAccountsStore()
const budgetsStore = useBudgetsStore()
const categoriesStore = useCategoriesStore()
const { locale, t } = useI18n()

const isDark = ref(false)

onMounted(() => {
  const currentTheme = document.documentElement.getAttribute('data-theme') || localStorage.getItem('theme')
  isDark.value = currentTheme === 'dark'
})

function selectTheme(theme: 'light' | 'dark') {
  isDark.value = theme === 'dark'
  localStorage.setItem('theme', theme)
  document.documentElement.setAttribute('data-theme', theme === 'dark' ? 'dark' : 'emerald')
}

function selectLanguage(lang: 'th' | 'en') {
  locale.value = lang
  localStorage.setItem('locale', lang)
}

async function logout() {
  if (confirm(t('settings.logout_confirm'))) {
    await authStore.signOut()
    router.push({ name: 'login' })
  }
}

// User Initials for Avatar
const userInitials = computed(() => {
  const name = authStore.displayName || ''
  if (!name) return 'U'
  return name.trim().slice(0, 2).toUpperCase()
})

// Manage Accounts Modal State
const accountsModalOpen = ref(false)
const accountFormModalOpen = ref(false)
const editingAccountId = ref<string | null>(null)
const accountName = ref('')
const accountType = ref<Account['type']>('cash')
const accountInitialBalance = ref<number>(0)
const accountErrorMsg = ref('')

function openAccountForm(acc?: Account) {
  accountErrorMsg.value = ''
  if (acc) {
    editingAccountId.value = acc.id
    accountName.value = acc.name
    accountType.value = acc.type
    accountInitialBalance.value = acc.initialBalance
  } else {
    editingAccountId.value = null
    accountName.value = ''
    accountType.value = 'cash'
    accountInitialBalance.value = 0
  }
  accountFormModalOpen.value = true
}

async function saveAccount() {
  accountErrorMsg.value = ''
  if (!accountName.value.trim()) {
    accountErrorMsg.value = 'กรุณาใส่ชื่อกระเป๋าเงิน'
    return
  }
  try {
    if (editingAccountId.value) {
      await accountsStore.updateAccount(
        editingAccountId.value,
        accountName.value.trim(),
        accountType.value,
        accountInitialBalance.value || 0
      )
    } else {
      await accountsStore.addAccount(
        accountName.value.trim(),
        accountType.value,
        accountInitialBalance.value || 0
      )
    }
    accountFormModalOpen.value = false
  } catch (err: any) {
    accountErrorMsg.value = err.message || 'บันทึกไม่สำเร็จ'
  }
}

async function deleteAccount(id: string) {
  if (accountsStore.accounts.length <= 1) {
    alert('ต้องมีบัญชีอย่างน้อย 1 บัญชีในระบบ')
    return
  }
  if (confirm('คุณแน่ใจว่าต้องการลบกระเป๋าเงินนี้? (ยอดเงินคำนวณจะอัปเดตใหม่)')) {
    await accountsStore.deleteAccount(id)
  }
}

// Manage Budgets Modal State
const budgetsModalOpen = ref(false)
const budgetValues = ref<Record<string, number>>({})
const categoriesModalOpen = ref(false)
const categoryFormModalOpen = ref(false)
const editingCategoryId = ref<string | null>(null)
const categoryName = ref('')
const categoryType = ref<TransactionType>('expense')
const categoryIcon = ref<(typeof CATEGORY_ICON_OPTIONS)[number]>('Box')
const categoryErrorMsg = ref('')

function openBudgetsModal() {
  budgetValues.value = {}
  // ดึงค่าที่มีอยู่ในระบบ
  budgetsStore.budgets.forEach((b) => {
    budgetValues.value[b.id] = b.amount
  })
  budgetsModalOpen.value = true
}

async function saveBudgets() {
  try {
    // บันทึกงบรวม
    const totalVal = budgetValues.value['total']
    if (totalVal && totalVal > 0) {
      await budgetsStore.setBudget('total', totalVal)
    } else {
      await budgetsStore.deleteBudget('total')
    }

    // บันทึกแยกหมวดหมู่
    for (const cat of categoriesStore.expenseCategories) {
      const val = budgetValues.value[cat.id]
      if (val && val > 0) {
        await budgetsStore.setBudget(cat.id, val)
      } else {
        await budgetsStore.deleteBudget(cat.id)
      }
    }
    budgetsModalOpen.value = false
  } catch (err: any) {
    alert('บันทึกงบประมาณไม่สำเร็จ: ' + err.message)
  }
}

function openCategoryForm(categoryItem?: Category) {
  categoryErrorMsg.value = ''
  if (categoryItem) {
    editingCategoryId.value = categoryItem.id
    categoryName.value = categoryItem.label.startsWith('categories.')
      ? categoryLabel(categoryItem, t)
      : categoryItem.label
    categoryType.value = categoryItem.type
    categoryIcon.value = CATEGORY_ICON_OPTIONS.includes(categoryItem.icon as (typeof CATEGORY_ICON_OPTIONS)[number])
      ? (categoryItem.icon as (typeof CATEGORY_ICON_OPTIONS)[number])
      : 'Box'
  } else {
    editingCategoryId.value = null
    categoryName.value = ''
    categoryType.value = 'expense'
    categoryIcon.value = 'Box'
  }
  categoryFormModalOpen.value = true
}

async function saveCategory() {
  categoryErrorMsg.value = ''
  if (!categoryName.value.trim()) {
    categoryErrorMsg.value = t('settings.category_name_error')
    return
  }
  try {
    if (editingCategoryId.value) {
      await categoriesStore.updateCategory(editingCategoryId.value, {
        label: categoryName.value.trim(),
        icon: categoryIcon.value,
        type: categoryType.value,
      })
    } else {
      await categoriesStore.addCategory({
        label: categoryName.value.trim(),
        icon: categoryIcon.value,
        type: categoryType.value,
      })
    }
    categoryFormModalOpen.value = false
  } catch (err: any) {
    categoryErrorMsg.value = err.message || t('settings.category_save_error')
  }
}

async function deleteCategory(id: string) {
  if (!confirm(t('settings.delete_category_confirm'))) return
  try {
    await categoriesStore.deleteCategory(id)
  } catch (err: any) {
    alert(err.message || t('settings.category_delete_error'))
  }
}

function categoryText(categoryItem: Category) {
  return categoryLabel(categoryItem, t)
}
</script>

<template>
  <div class="flex flex-col gap-4 font-sans max-w-md mx-auto">
    <!-- Header -->
    <div class="flex items-center justify-between px-1">
      <h2 class="text-xl font-bold text-base-content">{{ t('settings.title') }}</h2>
    </div>

    <!-- Profile Card -->
    <div class="card bg-base-100 shadow-sm border border-base-200">
      <div class="card-body p-4 flex flex-row items-center gap-4">
        <div class="avatar placeholder">
          <div class="bg-primary text-primary-content w-14 rounded-full font-bold text-lg">
            <span>{{ userInitials }}</span>
          </div>
        </div>
        <div class="min-w-0 flex-1">
          <h3 class="font-bold text-base truncate text-base-content">{{ authStore.displayName || 'User' }}</h3>
          <p class="text-xs opacity-60 truncate">{{ authStore.user?.email || '' }}</p>
        </div>
      </div>
    </div>

    <!-- Theme Section -->
    <div class="card bg-base-100 shadow-sm border border-base-200">
      <div class="card-body p-4 gap-3">
        <h3 class="text-xs font-semibold uppercase opacity-60 flex items-center gap-2">
          <Sun class="w-4 h-4" />
          {{ t('settings.theme_section') }}
        </h3>
        <div class="grid grid-cols-2 gap-2">
          <button
            class="btn btn-sm btn-outline font-sans flex items-center gap-1.5 justify-center"
            :class="!isDark ? 'btn-primary bg-primary/5' : 'btn-ghost border-base-300'"
            @click="selectTheme('light')"
          >
            <Sun class="w-4 h-4" />
            {{ t('settings.theme_light') }}
          </button>
          <button
            class="btn btn-sm btn-outline font-sans flex items-center gap-1.5 justify-center"
            :class="isDark ? 'btn-primary bg-primary/5' : 'btn-ghost border-base-300'"
            @click="selectTheme('dark')"
          >
            <Moon class="w-4 h-4" />
            {{ t('settings.theme_dark') }}
          </button>
        </div>
      </div>
    </div>

    <!-- Language Section -->
    <div class="card bg-base-100 shadow-sm border border-base-200">
      <div class="card-body p-4 gap-3">
        <h3 class="text-xs font-semibold uppercase opacity-60 flex items-center gap-2">
          <Languages class="w-4 h-4" />
          {{ t('settings.language_section') }}
        </h3>
        <div class="grid grid-cols-2 gap-2">
          <button
            class="btn btn-sm btn-outline font-sans flex items-center gap-1.5 justify-center"
            :class="locale === 'th' ? 'btn-primary bg-primary/5' : 'btn-ghost border-base-300'"
            @click="selectLanguage('th')"
          >
            🇹🇭 ไทย (TH)
          </button>
          <button
            class="btn btn-sm btn-outline font-sans flex items-center gap-1.5 justify-center"
            :class="locale === 'en' ? 'btn-primary bg-primary/5' : 'btn-ghost border-base-300'"
            @click="selectLanguage('en')"
          >
            🇺🇸 English (EN)
          </button>
        </div>
      </div>
    </div>

    <!-- Manage Accounts Section -->
    <div class="card bg-base-100 shadow-sm border border-base-200">
      <div class="card-body p-4 gap-3">
        <h3 class="text-xs font-semibold uppercase opacity-60 flex items-center gap-2">
          <Wallet class="w-4 h-4" />
          {{ t('settings.manage_accounts') || 'จัดการกระเป๋าเงิน / บัญชี' }}
        </h3>
        <button
          class="btn btn-sm btn-outline btn-primary font-sans w-full flex items-center gap-1.5 justify-center"
          @click="accountsModalOpen = true"
        >
          <Wallet class="w-4 h-4" />
          {{ t('settings.manage_accounts') || 'จัดการกระเป๋าเงิน / บัญชี' }}
        </button>
      </div>
    </div>

    <!-- Manage Budgets Section -->
    <div class="card bg-base-100 shadow-sm border border-base-200">
      <div class="card-body p-4 gap-3">
        <h3 class="text-xs font-semibold uppercase opacity-60 flex items-center gap-2">
          <Target class="w-4 h-4" />
          {{ t('settings.manage_budgets') || 'ตั้งงบประมาณรายเดือน' }}
        </h3>
        <button
          class="btn btn-sm btn-outline btn-primary font-sans w-full flex items-center gap-1.5 justify-center"
          @click="openBudgetsModal"
        >
          <Target class="w-4 h-4" />
          {{ t('settings.manage_budgets') || 'ตั้งงบประมาณรายเดือน' }}
        </button>
      </div>
    </div>

    <!-- Manage Categories Section -->
    <div class="card bg-base-100 shadow-sm border border-base-200">
      <div class="card-body p-4 gap-3">
        <h3 class="text-xs font-semibold uppercase opacity-60 flex items-center gap-2">
          <Shapes class="w-4 h-4" />
          {{ t('settings.manage_categories') }}
        </h3>
        <button
          class="btn btn-sm btn-outline btn-primary font-sans w-full flex items-center gap-1.5 justify-center"
          @click="categoriesModalOpen = true"
        >
          <Shapes class="w-4 h-4" />
          {{ t('settings.manage_categories') }}
        </button>
      </div>
    </div>

    <!-- App Info Card -->
    <div class="card bg-base-100 shadow-sm border border-base-200">
      <div class="card-body p-4 gap-2">
        <h3 class="text-xs font-semibold uppercase opacity-60 flex items-center gap-2">
          <Info class="w-4 h-4" />
          {{ t('settings.app_info') }}
        </h3>
        <div class="flex justify-between items-center text-sm py-1 border-b border-base-100">
          <span class="opacity-70">{{ t('settings.app_info') }}</span>
          <span class="font-semibold text-primary">My Money App</span>
        </div>
        <div class="flex justify-between items-center text-sm py-1">
          <span class="opacity-70">{{ t('settings.app_version') }}</span>
          <span class="font-mono opacity-80">v1.1.0</span>
        </div>
      </div>
    </div>

    <!-- Actions -->
    <div class="mt-2">
      <button
        class="btn btn-error btn-outline w-full flex items-center gap-2 justify-center font-sans shadow-sm"
        @click="logout"
      >
        <LogOut class="w-4 h-4" />
        {{ t('settings.logout_btn') }}
      </button>
    </div>

    <!-- โมดัล จัดการกระเป๋าเงิน (Accounts List Modal) -->
    <dialog class="modal modal-bottom sm:modal-middle" :open="accountsModalOpen">
      <div class="modal-box font-sans max-w-md">
        <div class="flex justify-between items-center mb-4">
          <h3 class="text-lg font-bold">{{ t('settings.manage_accounts') || 'จัดการกระเป๋าเงิน' }}</h3>
          <button class="btn btn-ghost btn-circle btn-sm" @click="accountsModalOpen = false">
            <X class="w-5 h-5" />
          </button>
        </div>

        <!-- รายการกระเป๋าเงินที่มีอยู่ -->
        <ul class="flex flex-col gap-2.5 max-h-[50vh] overflow-y-auto mb-4">
          <li
            v-for="acc in accountsStore.accounts"
            :key="acc.id"
            class="flex items-center justify-between p-3 rounded-lg bg-base-200 border border-base-300"
          >
            <div class="min-w-0 flex-1">
              <p class="font-bold text-sm text-base-content truncate">{{ acc.name }}</p>
              <p class="text-xs opacity-60 mt-0.5 font-sans">
                {{ t(`settings.account_type_${acc.type}`) || acc.type.toUpperCase() }} · ยอดเงินต้น: {{ formatMoney(acc.initialBalance) }}
              </p>
            </div>
            <div class="flex gap-1">
              <button class="btn btn-circle btn-ghost btn-xs text-info" @click="openAccountForm(acc)">
                <Pencil class="w-3.5 h-3.5" />
              </button>
              <button class="btn btn-circle btn-ghost btn-xs text-error" @click="deleteAccount(acc.id)">
                <Trash2 class="w-3.5 h-3.5" />
              </button>
            </div>
          </li>
        </ul>

        <button class="btn btn-primary btn-block btn-sm flex items-center gap-1" @click="openAccountForm()">
          <Plus class="w-4 h-4" />
          {{ t('settings.add_account') || 'เพิ่มกระเป๋าเงิน' }}
        </button>
      </div>
      <div class="modal-backdrop" @click="accountsModalOpen = false"></div>
    </dialog>

    <!-- โมดัล ฟอร์มกระเป๋าเงิน (Account Form Modal) -->
    <dialog class="modal modal-bottom sm:modal-middle" :open="accountFormModalOpen">
      <div class="modal-box font-sans max-w-sm">
        <h3 class="mb-4 text-lg font-bold">
          {{ editingAccountId ? 'แก้ไขกระเป๋าเงิน' : 'เพิ่มกระเป๋าเงินใหม่' }}
        </h3>

        <div class="flex flex-col gap-3">
          <label class="form-control">
            <span class="label-text mb-1">ชื่อกระเป๋าเงิน</span>
            <input
              v-model="accountName"
              type="text"
              placeholder="เช่น บัญชีกสิกรไทย, เงินสด"
              class="input input-bordered w-full font-sans"
            />
          </label>

          <label class="form-control">
            <span class="label-text mb-1">ประเภทบัญชี</span>
            <select v-model="accountType" class="select select-bordered w-full font-sans">
              <option value="cash">เงินสด (Cash)</option>
              <option value="bank">บัญชีธนาคาร (Bank)</option>
              <option value="credit">บัตรเครดิต (Credit Card)</option>
              <option value="other">อื่น ๆ (Other)</option>
            </select>
          </label>

          <label class="form-control">
            <span class="label-text mb-1">ยอดเงินตั้งต้น (บาท)</span>
            <input
              v-model.number="accountInitialBalance"
              type="number"
              inputmode="decimal"
              placeholder="0.00"
              class="input input-bordered w-full font-sans"
            />
          </label>

          <p v-if="accountErrorMsg" class="text-sm text-error font-sans">{{ accountErrorMsg }}</p>
        </div>

        <div class="modal-action">
          <button class="btn btn-ghost font-sans" @click="accountFormModalOpen = false">{{ t('groupDetail.cancel') }}</button>
          <button class="btn btn-primary font-sans" @click="saveAccount">
            {{ t('groupDetail.save') }}
          </button>
        </div>
      </div>
      <div class="modal-backdrop" @click="accountFormModalOpen = false"></div>
    </dialog>

    <!-- โมดัล ตั้งงบประมาณ (Budgets Modal) -->
    <dialog class="modal modal-bottom sm:modal-middle" :open="budgetsModalOpen">
      <div class="modal-box font-sans max-w-md">
        <div class="flex justify-between items-center mb-4">
          <h3 class="text-lg font-bold">{{ t('settings.manage_budgets') || 'ตั้งงบประมาณรายเดือน' }}</h3>
          <button class="btn btn-ghost btn-circle btn-sm" @click="budgetsModalOpen = false">
            <X class="w-5 h-5" />
          </button>
        </div>

        <div class="flex flex-col gap-3 max-h-[60vh] overflow-y-auto p-1">
          <!-- งบประมาณรวมทั้งหมด -->
          <div class="flex items-center justify-between p-2 rounded-lg bg-primary/10 border border-primary/20 gap-3">
            <span class="flex items-center gap-2 font-bold text-sm text-primary">
              <Wallet class="w-4 h-4" />
              {{ t('groupDetail.split_total') }} (รวมทุกหมวด)
            </span>
            <div class="flex items-center gap-1">
              <input
                v-model.number="budgetValues['total']"
                type="number"
                inputmode="decimal"
                placeholder="ไม่ระบุ"
                class="input input-bordered input-sm w-28 text-right font-sans"
              />
              <span class="text-xs font-sans">฿</span>
            </div>
          </div>

          <div class="divider text-xs opacity-60 my-0 py-0 font-sans">แยกตามหมวดหมู่</div>

          <!-- แยกตามหมวดหมู่รายจ่าย -->
          <div
            v-for="cat in categoriesStore.expenseCategories"
            :key="cat.id"
            class="flex items-center justify-between p-2 rounded-lg bg-base-200 border border-base-300 gap-3"
          >
            <span class="flex items-center gap-2 font-medium text-sm text-base-content">
              <CategoryIcon :name="cat.icon" size="14" />
              {{ categoryText(cat) }}
            </span>
            <div class="flex items-center gap-1">
              <input
                v-model.number="budgetValues[cat.id]"
                type="number"
                inputmode="decimal"
                placeholder="ไม่ระบุ"
                class="input input-bordered input-sm w-28 text-right font-sans"
              />
              <span class="text-xs font-sans">฿</span>
            </div>
          </div>
        </div>

        <div class="modal-action mt-4">
          <button class="btn btn-ghost font-sans" @click="budgetsModalOpen = false">{{ t('groupDetail.cancel') }}</button>
          <button class="btn btn-primary font-sans" @click="saveBudgets">
            {{ t('groupDetail.save') }}
          </button>
        </div>
      </div>
      <div class="modal-backdrop" @click="budgetsModalOpen = false"></div>
    </dialog>

    <!-- โมดัล จัดการหมวดหมู่ -->
    <dialog class="modal modal-bottom sm:modal-middle" :open="categoriesModalOpen">
      <div class="modal-box font-sans max-w-md">
        <div class="flex justify-between items-center mb-4">
          <h3 class="text-lg font-bold">{{ t('settings.manage_categories') }}</h3>
          <button class="btn btn-ghost btn-circle btn-sm" @click="categoriesModalOpen = false">
            <X class="w-5 h-5" />
          </button>
        </div>

        <ul class="flex flex-col gap-2.5 max-h-[55vh] overflow-y-auto mb-4">
          <li
            v-for="cat in categoriesStore.categories"
            :key="cat.id"
            class="flex items-center justify-between p-3 rounded-lg bg-base-200 border border-base-300"
          >
            <div class="min-w-0 flex-1">
              <p class="font-bold text-sm text-base-content truncate flex items-center gap-2">
                <CategoryIcon :name="cat.icon" size="14" />
                {{ categoryText(cat) }}
              </p>
              <p class="text-xs opacity-60 mt-0.5 font-sans">
                {{ cat.type === 'expense' ? t('transactions.filter_expense') : t('transactions.filter_income') }}
                <span v-if="cat.isDefault" class="ml-1">· {{ t('settings.default_category_badge') }}</span>
              </p>
            </div>
            <div class="flex gap-1">
              <button
                class="btn btn-circle btn-ghost btn-xs text-info"
                :disabled="cat.isDefault"
                @click="openCategoryForm(cat)"
              >
                <Pencil class="w-3.5 h-3.5" />
              </button>
              <button
                class="btn btn-circle btn-ghost btn-xs text-error"
                :disabled="cat.isDefault"
                @click="deleteCategory(cat.id)"
              >
                <Trash2 class="w-3.5 h-3.5" />
              </button>
            </div>
          </li>
        </ul>

        <button class="btn btn-primary btn-block btn-sm flex items-center gap-1" @click="openCategoryForm()">
          <Plus class="w-4 h-4" />
          {{ t('settings.add_category') }}
        </button>
      </div>
      <div class="modal-backdrop" @click="categoriesModalOpen = false"></div>
    </dialog>

    <!-- โมดัล ฟอร์มหมวดหมู่ -->
    <dialog class="modal modal-bottom sm:modal-middle" :open="categoryFormModalOpen">
      <div class="modal-box font-sans max-w-sm">
        <h3 class="mb-4 text-lg font-bold">
          {{ editingCategoryId ? t('settings.edit_category') : t('settings.add_category') }}
        </h3>

        <div class="flex flex-col gap-3">
          <label class="form-control">
            <span class="label-text mb-1">{{ t('settings.category_name') }}</span>
            <input
              v-model="categoryName"
              type="text"
              :placeholder="t('settings.category_name_placeholder')"
              class="input input-bordered w-full font-sans"
            />
          </label>

          <label class="form-control">
            <span class="label-text mb-1">{{ t('settings.category_type') }}</span>
            <select v-model="categoryType" class="select select-bordered w-full font-sans">
              <option value="expense">{{ t('transactions.filter_expense') }}</option>
              <option value="income">{{ t('transactions.filter_income') }}</option>
            </select>
          </label>

          <div class="form-control">
            <span class="label-text mb-2">{{ t('settings.category_icon') }}</span>
            <div class="grid grid-cols-5 gap-2">
              <button
                v-for="iconName in CATEGORY_ICON_OPTIONS"
                :key="iconName"
                type="button"
                class="btn btn-sm"
                :class="categoryIcon === iconName ? 'btn-primary' : 'btn-ghost bg-base-200'"
                @click="categoryIcon = iconName"
              >
                <CategoryIcon :name="iconName" size="16" />
              </button>
            </div>
          </div>

          <p v-if="categoryErrorMsg" class="text-sm text-error font-sans">{{ categoryErrorMsg }}</p>
        </div>

        <div class="modal-action">
          <button class="btn btn-ghost font-sans" @click="categoryFormModalOpen = false">{{ t('groupDetail.cancel') }}</button>
          <button class="btn btn-primary font-sans" @click="saveCategory">
            {{ t('groupDetail.save') }}
          </button>
        </div>
      </div>
      <div class="modal-backdrop" @click="categoryFormModalOpen = false"></div>
    </dialog>
  </div>
</template>
