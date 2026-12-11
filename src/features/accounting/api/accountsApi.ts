import { apiRequest } from '@/lib'

export type BalanceValues = {
  openingDebitBalance: string
  openingCreditBalance: string
  previousDebitBalance: string
  previousCreditBalance: string
  debitTurnover: string
  creditTurnover: string
  closingBalance: string
}

export type Account = {
  id: string
  code: string
  name: string
  type: 'A' | 'P' | 'B'
  balanceSheetCategory: '' | 'balance_sheet' | 'off_balance_sheet'
  currency: string
  parentId: string
  archived: boolean
  balances: BalanceValues
}

export type AccountDraft = Omit<Account, 'id' | 'archived'>
export type AccountingOrganization = { id: string; name: string; isPrimary: boolean }

const endpoint = import.meta.env.VITE_ACCOUNTING_ACCOUNTS_API_BASE_URL ?? '/api/accounting/accounts'
const balanceKeys: ReadonlyArray<keyof BalanceValues> = [
  'openingDebitBalance', 'openingCreditBalance', 'previousDebitBalance',
  'previousCreditBalance', 'debitTurnover', 'creditTurnover', 'closingBalance',
]

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function parseAccount(value: unknown, organizationId: string): Account {
  if (!isRecord(value) || typeof value.id !== 'string' || !/^[1-9]\d*$/.test(value.id) ||
      typeof value.organizationId !== 'string' || value.organizationId.toLowerCase() !== organizationId.toLowerCase() ||
      typeof value.code !== 'string' || typeof value.name !== 'string' ||
      (value.type !== 'A' && value.type !== 'P' && value.type !== 'B') ||
      (value.balanceSheetCategory !== null && value.balanceSheetCategory !== 'balance_sheet' && value.balanceSheetCategory !== 'off_balance_sheet') ||
      typeof value.currency !== 'string' || typeof value.archived !== 'boolean' ||
      (value.parentId !== null && (typeof value.parentId !== 'string' || !/^[1-9]\d*$/.test(value.parentId)))) {
    throw new Error('Invalid accounting account response.')
  }
  const balances: BalanceValues = {
    openingDebitBalance: '', openingCreditBalance: '', previousDebitBalance: '',
    previousCreditBalance: '', debitTurnover: '', creditTurnover: '', closingBalance: '',
  }
  for (const key of balanceKeys) {
    const amount = value[key]
    if (amount !== null && (typeof amount !== 'string' || !/^-?\d+(\.\d+)?$/.test(amount))) {
      throw new Error('Invalid accounting balance in response.')
    }
    balances[key] = amount ?? ''
  }
  return {
    id: value.id, code: value.code, name: value.name, type: value.type,
    balanceSheetCategory: value.balanceSheetCategory ?? '', currency: value.currency,
    parentId: value.parentId ?? '', archived: value.archived, balances,
  }
}

function requestBody(account: AccountDraft) {
  return {
    code: account.code.trim(), name: account.name.trim(), type: account.type,
    currency: account.currency.trim().toUpperCase(), parentId: account.parentId || null,
    ...balanceBody(account.balanceSheetCategory, account.balances),
  }
}

function balanceBody(category: Account['balanceSheetCategory'], balances: BalanceValues) {
  return {
    balanceSheetCategory: category || null,
    ...Object.fromEntries(balanceKeys.map((key) => [key, balances[key] || null])),
  }
}

export async function fetchAccountingOrganizations(token: string, signal?: AbortSignal): Promise<AccountingOrganization[]> {
  const response = await apiRequest<unknown>(`${endpoint}/organizations`, { accessToken: token, signal })
  if (!Array.isArray(response) || !response.every((item: unknown) =>
    isRecord(item) && typeof item.id === 'string' && typeof item.name === 'string' && typeof item.isPrimary === 'boolean')) {
    throw new Error('Invalid accounting organization list response.')
  }
  return response
}

export async function fetchAccounts(token: string, organizationId: string, signal?: AbortSignal): Promise<Account[]> {
  const response = await apiRequest<unknown>(endpoint, { accessToken: token, query: { organizationId }, signal })
  if (!Array.isArray(response)) throw new Error('Invalid accounting account list response.')
  return response.map((item) => parseAccount(item, organizationId))
}

export async function saveAccount(token: string, organizationId: string, account: AccountDraft): Promise<Account> {
  const response = await apiRequest<unknown>(endpoint, {
    method: 'POST', accessToken: token, query: { organizationId }, body: requestBody(account),
  })
  return parseAccount(response, organizationId)
}

export async function updateAccountBalances(token: string, organizationId: string, id: string, category: Account['balanceSheetCategory'], balances: BalanceValues): Promise<Account> {
  const response = await apiRequest<unknown>(`${endpoint}/${encodeURIComponent(id)}/balances`, {
    method: 'PATCH', accessToken: token, query: { organizationId }, body: balanceBody(category, balances),
  })
  return parseAccount(response, organizationId)
}

export async function setAccountArchived(token: string, organizationId: string, id: string, archived: boolean): Promise<void> {
  await apiRequest<unknown>(`${endpoint}/${encodeURIComponent(id)}/${archived ? 'archive' : 'reactivate'}`, {
    method: 'POST', accessToken: token, query: { organizationId },
  })
}
