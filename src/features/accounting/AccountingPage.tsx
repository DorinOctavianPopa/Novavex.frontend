import { useCallback, useState } from 'react'
import AccountBalanceIcon from '@mui/icons-material/AccountBalance'
import ArchiveIcon from '@mui/icons-material/Archive'
import AssessmentIcon from '@mui/icons-material/Assessment'
import DescriptionIcon from '@mui/icons-material/Description'
import EditIcon from '@mui/icons-material/Edit'
import SettingsIcon from '@mui/icons-material/Settings'
import UnarchiveIcon from '@mui/icons-material/Unarchive'
import IconButton from '@mui/material/IconButton'
import Tooltip from '@mui/material/Tooltip'
import { Link, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Grid, RecordFormCard } from '@/components'
import type { GridColumn, RecordFormField } from '@/components'
import { useAppContext } from '@/context'
import { fetchAccountingOrganizations, fetchAccounts, saveAccount, setAccountArchived, updateAccountBalances } from '@/features/accounting/api/accountsApi'
import type { Account, AccountDraft, AccountingOrganization, BalanceValues } from '@/features/accounting/api/accountsApi'
import { DashboardSidenav } from '@/features/dashboard/components/DashboardSidenav'
import { useApiQuery } from '@/hooks'
import '@/features/dashboard/pages/DashboardPage.css'
import './accounting.css'

type Line = { account: string; side: 'Debit' | 'Credit'; amount: string; costCenter: string }
type Entry = { number: string; type: string; date: string; description: string; lines: Line[] }
type Audit = { who: string; when: string; action: string }
type Settings = { registration: string; taxId: string; address: string; bank: string; year: string; month: string; retained: string; profit: string; vat: string; rates: string }

const accountingNavigationItems = [
  { key: 'accounts', labelKey: 'accountingPage.navigation.accounts', icon: AccountBalanceIcon, path: '/accounting', allowed: true },
  { key: 'journal', labelKey: 'accountingPage.navigation.journal', icon: DescriptionIcon, path: '/accounting/journal', allowed: true },
  { key: 'settings', labelKey: 'accountingPage.navigation.settings', icon: SettingsIcon, path: '/accounting/settings', allowed: true },
  { key: 'reports', labelKey: 'accountingPage.navigation.reports', icon: AssessmentIcon, path: '/accounting/reports', allowed: true },
]

const balanceFields: ReadonlyArray<{ key: keyof BalanceValues; label: string }> = [
  { key: 'openingDebitBalance', label: 'Opening debit balance' },
  { key: 'openingCreditBalance', label: 'Opening credit balance' },
  { key: 'previousDebitBalance', label: 'Previous debit balance' },
  { key: 'previousCreditBalance', label: 'Previous credit balance' },
  { key: 'debitTurnover', label: 'Debit turnover' },
  { key: 'creditTurnover', label: 'Credit turnover' },
  { key: 'closingBalance', label: 'Closing balance' },
]
const emptyBalances = (): BalanceValues => ({
  openingDebitBalance: '', openingCreditBalance: '', previousDebitBalance: '',
  previousCreditBalance: '', debitTurnover: '', creditTurnover: '', closingBalance: '',
})
const emptyAccount = (): AccountDraft => ({
  code: '', name: '', type: 'A', balanceSheetCategory: '', currency: 'RON', parentId: '', balances: emptyBalances(),
})

const emptyLine = (): Line => ({ account: '', side: 'Debit', amount: '', costCenter: '' })
const today = () => new Date().toLocaleDateString('en-CA')
const cents = (value: string) => {
  if (!/^\d{1,12}(\.\d{1,2})?$/.test(value)) return NaN
  const [whole, fraction = ''] = value.split('.')
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'))
}
const money = (value: number) => (value / 100).toFixed(2)
const reportNames = ['Trial Balance', 'General Journal', 'Inventory Ledger', 'Account Ledger', 'General Ledger', 'Balance Sheet', 'Profit and Loss Statement', 'Purchase Journal', 'Sales Journal', 'Aging Accounts Receivable', 'Aging Accounts Payable', 'Cost Center Report']

export function AccountingPage() {
  const { t } = useTranslation()
  const { session } = useAppContext()
  const token = session?.accessToken ?? ''
  const organizationsFetcher = useCallback((signal: AbortSignal) => fetchAccountingOrganizations(token, signal), [token])
  const organizations = useApiQuery(token ? organizationsFetcher : null)

  return <div className="dashboard-shell">
    <DashboardSidenav navigationItems={accountingNavigationItems} navigationLabel={t('accountingPage.navigation.label')} />
    <main className="accounting">
      <header>
        <Link to="/">← Back to dashboard</Link>
        <h1>Accounting workspace</h1>
        <p>Accounts are saved to the server. Journal entries, settings, reports and the session audit log are previews held in memory and lost when you leave or reload. Not a statutory accounting system.</p>
        <p>Journal permissions, audit history and period locks require server enforcement before production use.</p>
      </header>
      {organizations.isLoading && <p>Loading organizations...</p>}
      {organizations.error && <p role="alert">Unable to load organizations: {organizations.error} <button type="button" onClick={organizations.refetch}>Retry</button></p>}
      {organizations.data && <AccountingOrganizations organizations={organizations.data} />}
    </main>
  </div>
}

function AccountingOrganizations({ organizations }: { organizations: AccountingOrganization[] }) {
  const [organizationId, setOrganizationId] = useState(() => organizations.find((item) => item.isPrimary)?.id ?? organizations[0]?.id ?? '')
  const [visitedOrganizations, setVisitedOrganizations] = useState<string[]>(() => organizationId ? [organizationId] : [])
  const [organizationVisits, setOrganizationVisits] = useState<Record<string, number>>({})
  return <>
    <label>Organization <select value={organizationId} onChange={(event) => {
      const selected = event.target.value
      if (!organizations.some((item) => item.id === selected)) return
      setOrganizationId(selected)
      setVisitedOrganizations((current) => current.includes(selected) ? current : [...current, selected])
      setOrganizationVisits((current) => ({ ...current, [selected]: (current[selected] ?? 0) + 1 }))
    }}>
      {!organizationId && <option value="">Select an organization</option>}
      {organizations.map((item) => <option key={item.id} value={item.id}>{item.name}{item.isPrimary ? ' (primary)' : ''}</option>)}
    </select></label>
    {!organizations.length && <p role="alert">No organization membership is available for this account.</p>}
    {visitedOrganizations.map((id) =>
      <div key={id} hidden={id !== organizationId}><AccountingWorkspace organizationId={id} visit={organizationVisits[id] ?? 0} /></div>)}
  </>
}

function AccountingWorkspace({ organizationId, visit }: { organizationId: string; visit: number }) {
  const { t } = useTranslation()
  const { pathname, key: locationKey } = useLocation()
  const { session } = useAppContext()
  const token = session?.accessToken ?? ''
  const roles = session?.user.roles ?? []
  const admin = roles.some((role) => role === 'super_admin' || role === 'cto')
  const senior = admin || roles.some((role) => role === 'finance_manager' || role === 'senior_accountant')
  const tab = pathname.endsWith('/journal') ? 'Journal'
    : pathname.endsWith('/settings') ? 'Settings'
      : pathname.endsWith('/reports') ? 'Reports' : 'Accounts'
  const [accountsRevision, setAccountsRevision] = useState(0)
  const accountsFetcher = useCallback((signal: AbortSignal) => {
    // A new fetcher identity reloads accounts after a mutation or organization revisit.
    void accountsRevision
    void visit
    return fetchAccounts(token, organizationId, signal)
  }, [token, organizationId, accountsRevision, visit])
  const accountsQuery = useApiQuery(token ? accountsFetcher : null)
  const accounts = accountsQuery.data ?? []
  const [isAccountBusy, setIsAccountBusy] = useState(false)
  const [accountActionError, setAccountActionError] = useState<string | null>(null)
  const [account, setAccount] = useState<AccountDraft>(emptyAccount)
  const [accountFormOpen, setAccountFormOpen] = useState(false)
  const [accountFormError, setAccountFormError] = useState<string | null>(null)
  const [editingBalances, setEditingBalances] = useState<{ id: string; values: BalanceValues; category: Account['balanceSheetCategory'] } | null>(null)
  const [entries, setEntries] = useState<Entry[]>([])
  const [entry, setEntry] = useState<Entry>({ number: '', type: 'Invoice', date: today(), description: '', lines: [emptyLine(), { ...emptyLine(), side: 'Credit' }] })
  const [settings, setSettings] = useState<Settings>({ registration: '', taxId: '', address: '', bank: '', year: today().slice(0, 4), month: today().slice(5, 7), retained: '', profit: '', vat: '', rates: '' })
  const [settingsDraft, setSettingsDraft] = useState(settings)
  const [locked, setLocked] = useState<string[]>([])
  const [lockPeriod, setLockPeriod] = useState(today().slice(0, 7))
  const [audit, setAudit] = useState<Audit[]>([])
  const [messageState, setMessageState] = useState({ locationKey, value: '' })
  const message = messageState.locationKey === locationKey ? messageState.value : ''
  const setMessage = (value: string) => setMessageState({ locationKey, value })
  const [report, setReport] = useState('Trial Balance')
  const [from, setFrom] = useState(`${today().slice(0, 4)}-01-01`)
  const [to, setTo] = useState(today())
  const [reportAccount, setReportAccount] = useState('')
  const [template, setTemplate] = useState('')
  const [templates, setTemplates] = useState<{ name: string; lines: Line[] }[]>([
    { name: 'Monthly depreciation', lines: [emptyLine(), { ...emptyLine(), side: 'Credit' }] },
    { name: 'Payroll processing', lines: [emptyLine(), { ...emptyLine(), side: 'Credit' }] },
  ])
  const record = (action: string) => setAudit((previous) => [{ who: session?.user.email ?? 'Unknown', when: new Date().toLocaleString(), action }, ...previous])
  const isLocked = (date: string) => locked.includes(date.slice(0, 7))
  const updateLine = (index: number, patch: Partial<Line>) => setEntry({ ...entry, lines: entry.lines.map((line, i) => i === index ? { ...line, ...patch } : line) })
  const total = (lines: Line[], side: Line['side']) => lines.filter((line) => line.side === side).reduce((sum, line) => sum + (cents(line.amount) || 0), 0)
  const debit = total(entry.lines, 'Debit')
  const credit = total(entry.lines, 'Credit')
  const accountOptions = accounts.filter((item) => !item.archived)

  async function addAccount() {
    if (isAccountBusy || accountsQuery.data === null) return
    if (!senior) return setAccountFormError('Only administrators and senior accountants can manage accounts.')
    const code = account.code.trim()
    const name = account.name.trim()
    const currency = account.currency.trim().toUpperCase()
    if (!/^[a-zA-Z0-9]+(?:\.[a-zA-Z0-9]+)*$/.test(code) || !name || !/^[A-Z]{3}$/.test(currency)) return setAccountFormError('Enter a valid code, name and three-letter currency.')
    if (accounts.some((item) => item.code.toLowerCase() === code.toLowerCase())) return setAccountFormError('Account code already exists.')
    const parentCode = code.includes('.') ? code.slice(0, code.lastIndexOf('.')) : ''
    const parent = accountOptions.find((item) => item.id === account.parentId)
    if (parentCode !== (parent?.code ?? '') || (account.parentId && !parent)) return setAccountFormError('Select the active immediate parent for a sub-account, or leave parent empty for a root account.')
    if (!validBalances(account.balances)) return setAccountFormError('Enter valid decimal values for the account balances.')
    setIsAccountBusy(true)
    setAccountFormError(null)
    try {
      await saveAccount(token, organizationId, { ...account, code, name, currency })
      record(`Created account ${code}`)
      setAccount(emptyAccount())
      setAccountFormOpen(false)
      setMessage('Account created.')
      setAccountsRevision((current) => current + 1)
    } catch (error: unknown) {
      setAccountFormError(error instanceof Error ? error.message : String(error))
    } finally {
      setIsAccountBusy(false)
    }
  }

  function validBalances(values: BalanceValues) {
    return Object.values(values).every((value) => value === '' || /^-?\d+(\.\d+)?$/.test(value))
  }

  async function saveBalances() {
    if (isAccountBusy || accountsQuery.data === null) return
    if (!senior || !editingBalances) return setAccountFormError('Only administrators and senior accountants can manage accounts.')
    if (!validBalances(editingBalances.values)) return setAccountFormError('Enter valid decimal values for the account balances.')
    const selected = accounts.find((item) => item.id === editingBalances.id)
    if (!selected) return setAccountFormError('Account not found.')
    setIsAccountBusy(true)
    setAccountFormError(null)
    try {
      await updateAccountBalances(token, organizationId, selected.id, editingBalances.category, editingBalances.values)
      record(`Updated category and balances for account ${selected.code}`)
      setEditingBalances(null)
      setAccountFormOpen(false)
      setMessage('Account category and balances updated.')
      setAccountsRevision((current) => current + 1)
    } catch (error: unknown) {
      setAccountFormError(error instanceof Error ? error.message : String(error))
    } finally {
      setIsAccountBusy(false)
    }
  }

  async function changeArchived(item: Account) {
    if (isAccountBusy || accountsQuery.data === null || !senior) return
    setIsAccountBusy(true)
    setMessage('')
    setAccountActionError(null)
    try {
      await setAccountArchived(token, organizationId, item.id, !item.archived)
      record(`${item.archived ? 'Reactivated' : 'Archived'} account ${item.code}`)
      setMessage(`Account ${item.code} ${item.archived ? 'reactivated' : 'archived'}.`)
      setAccountsRevision((current) => current + 1)
    } catch (error: unknown) {
      setAccountActionError(error instanceof Error ? error.message : String(error))
    } finally {
      setIsAccountBusy(false)
    }
  }

  function saveEntry(event: React.FormEvent) {
    event.preventDefault()
    if (!entry.date || isLocked(entry.date)) return setMessage('Choose an unlocked accounting period.')
    if (!entry.description.trim() || entry.lines.length < 2 || entry.lines.some((line) => !accountOptions.some((item) => item.code === line.account) || !Number.isSafeInteger(cents(line.amount)) || cents(line.amount) <= 0)) return setMessage('Enter a description and at least two valid lines with active accounts and positive amounts.')
    if (new Set(entry.lines.map((line) => accountOptions.find((item) => item.code === line.account)?.currency)).size !== 1) return setMessage('All accounts in an entry must use the same currency; conversion is not supported.')
    if (debit !== credit || debit === 0 || !Number.isSafeInteger(debit)) return setMessage('Debit and credit totals must be equal and non-zero.')
    let sequence = 1
    while (entries.some((item) => item.number.toLowerCase() === `je-${String(sequence).padStart(4, '0')}`)) sequence++
    const number = entry.number.trim() || `JE-${String(sequence).padStart(4, '0')}`
    if (entries.some((item) => item.number.toLowerCase() === number.toLowerCase())) return setMessage('Document number already exists.')
    setEntries([...entries, { ...entry, number, description: entry.description.trim() }])
    record(`Created journal entry ${number}`)
    setEntry({ ...entry, number: '', description: '', lines: [emptyLine(), { ...emptyLine(), side: 'Credit' }] })
    setMessage(`Entry ${number} saved.`)
  }

  function reverse(original: Entry) {
    if (!entry.date || isLocked(entry.date)) return setMessage('Choose an unlocked accounting date in the entry form before reversing.')
    const number = `REV-${original.number}-${entries.length + 1}`
    if (entries.some((item) => item.number.toLowerCase() === number.toLowerCase())) return setMessage('Reversal document number already exists.')
    if (original.lines.some((line) => !accountOptions.some((item) => item.code === line.account))) return setMessage('Reactivate archived accounts before reversing this entry.')
    setEntries([...entries, { ...original, number, date: entry.date, description: `Reversal of ${original.number}: ${original.description}`, lines: original.lines.map((line) => ({ ...line, side: line.side === 'Debit' ? 'Credit' : 'Debit' })) }])
    record(`Reversed journal entry ${original.number} as ${number}`)
    setMessage(`Reversal ${number} saved.`)
  }

  const activity = (code: string, start: string, end: string) => entries.filter((item) => item.date >= start && item.date <= end).flatMap((item) => item.lines.filter((line) => line.account === code))
  const availableReport = ['Trial Balance', 'General Journal', 'Account Ledger', 'General Ledger', 'Cost Center Report'].includes(report)
  let headings: string[] = []
  let rows: string[][] = []
  if (tab === 'Reports') {
    const periodEntries = entries.filter((item) => item.date >= from && item.date <= to).sort((a, b) => a.date.localeCompare(b.date))
    if (report === 'Trial Balance') {
      headings = ['Account', 'Name', 'Currency', 'Opening (D-C)', 'Debit', 'Credit', 'Closing (D-C)']
      rows = accounts.map((item) => {
        const openingLines = entries.filter((entryItem) => entryItem.date < from).flatMap((entryItem) => entryItem.lines.filter((line) => line.account === item.code))
        const opening = total(openingLines, 'Debit') - total(openingLines, 'Credit')
        const lines = activity(item.code, from, to)
        return [item.code, item.name, item.currency, money(opening), money(total(lines, 'Debit')), money(total(lines, 'Credit')), money(opening + total(lines, 'Debit') - total(lines, 'Credit'))]
      })
    } else if (report === 'General Ledger') {
      headings = ['Month', 'Account', 'Name', 'Currency', 'Debit', 'Credit']
      const months = [...new Set(periodEntries.map((item) => item.date.slice(0, 7)))].sort()
      rows = months.flatMap((month) => accounts.map((item) => {
        const lines = periodEntries.filter((entryItem) => entryItem.date.startsWith(month)).flatMap((entryItem) => entryItem.lines.filter((line) => line.account === item.code))
        return [month, item.code, item.name, item.currency, money(total(lines, 'Debit')), money(total(lines, 'Credit'))]
      }))
    } else if (report === 'General Journal' || report === 'Account Ledger' || report === 'Cost Center Report') {
      headings = ['Date', 'Document', 'Description', 'Account', 'Currency', 'Cost center', 'Debit', 'Credit']
      rows = periodEntries.flatMap((item) => item.lines.filter((line) => report !== 'Account Ledger' || line.account === reportAccount).filter((line) => report !== 'Cost Center Report' || line.costCenter.trim()).map((line) => [item.date, item.number, item.description, line.account, accounts.find((accountItem) => accountItem.code === line.account)?.currency ?? '', line.costCenter, line.side === 'Debit' ? line.amount : '', line.side === 'Credit' ? line.amount : '']))
    }
  }
  function exportCsv() {
    const numericColumns = headings.map((heading) => ['Opening (D-C)', 'Debit', 'Credit', 'Closing (D-C)'].includes(heading))
    const escape = (cell: string, numeric: boolean) => `"${(!numeric || !/^-?\d+(\.\d+)?$/.test(cell)) && /^[\s]*[=+\-@\t\r]/.test(cell) ? `'${cell.replaceAll('"', '""')}` : cell.replaceAll('"', '""')}"`
    const csv = [headings.map((cell) => escape(cell, false)).join(','), ...rows.map((row) => row.map((cell, index) => escape(cell, numericColumns[index])).join(','))].join('\r\n')
    const url = URL.createObjectURL(new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `${report.toLowerCase().replaceAll(' ', '-')}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  const accountFormFields: RecordFormField[] = [
    ...(!editingBalances ? [
      {
        name: 'code', label: 'Account code', type: 'text' as const, required: true,
        value: account.code, onChange: (code: string) => setAccount((current) => ({ ...current, code })),
        helperText: 'For example, 401.Sub1',
      },
      {
        name: 'name', label: 'Account name', type: 'text' as const, required: true,
        value: account.name, onChange: (name: string) => setAccount((current) => ({ ...current, name })),
      },
      {
        name: 'type', label: 'Account type', type: 'select' as const, value: account.type,
        options: [{ value: 'A', label: 'Active (A)' }, { value: 'P', label: 'Passive (P)' }, { value: 'B', label: 'Bifunctional (B)' }],
        onChange: (type: string) => { if (type === 'A' || type === 'P' || type === 'B') setAccount((current) => ({ ...current, type })) },
      },
    ] : []),
    {
      name: 'balanceSheetCategory', label: 'Balance sheet category', type: 'select',
      value: editingBalances?.category ?? account.balanceSheetCategory,
      options: [{ value: '', label: 'Unclassified' }, { value: 'balance_sheet', label: 'Balance sheet' }, { value: 'off_balance_sheet', label: 'Off-balance sheet' }],
      onChange: (category) => {
        if (category !== '' && category !== 'balance_sheet' && category !== 'off_balance_sheet') return
        if (editingBalances) setEditingBalances((current) => current && { ...current, category })
        else setAccount((current) => ({ ...current, balanceSheetCategory: category }))
      },
    },
    ...(!editingBalances ? [
      {
        name: 'parentId', label: 'Parent account', type: 'select' as const, value: account.parentId,
        options: [{ value: '', label: 'None (root)' }, ...accountOptions.map((item) => ({ value: item.id, label: `${item.code} — ${item.name}` }))],
        onChange: (parentId: string) => setAccount((current) => ({ ...current, parentId })),
      },
      {
        name: 'currency', label: 'Currency', type: 'text' as const, required: true, value: account.currency,
        validation: { maxLength: 3 }, onChange: (currency: string) => setAccount((current) => ({ ...current, currency })),
      },
    ] : []),
    ...balanceFields.map(({ key, label }): RecordFormField => ({
      name: key, label, type: 'text', inputMode: 'decimal',
      value: editingBalances ? editingBalances.values[key] : account.balances[key],
      onChange: (value) => {
        if (editingBalances) setEditingBalances((current) => current && { ...current, values: { ...current.values, [key]: value } })
        else setAccount((current) => ({ ...current, balances: { ...current.balances, [key]: value } }))
      },
    })),
  ]

  const journalBalances = (item: Account) => {
    const start = `${settings.year}-${settings.month}-01`
    const lines = activity(item.code, start, `${settings.year}-${settings.month}-31`)
    const openingLines = entries.filter((entryItem) => entryItem.date < start).flatMap((entryItem) => entryItem.lines.filter((line) => line.account === item.code))
    const opening = total(openingLines, 'Debit') - total(openingLines, 'Credit')
    const debitTurnover = total(lines, 'Debit')
    const creditTurnover = total(lines, 'Credit')
    return { opening, debitTurnover, creditTurnover, closing: opening + debitTurnover - creditTurnover }
  }
  const accountColumns: GridColumn<Account>[] = [
    { key: 'hierarchy', header: 'Account hierarchy', render: (item) => <span style={{ paddingLeft: `${item.code.split('.').length - 1}rem` }}>{item.code} — {item.name}</span> },
    { key: 'type', header: 'Type', accessor: 'type' },
    { key: 'category', header: 'Category', render: (item) => item.balanceSheetCategory === 'balance_sheet' ? 'Balance sheet' : item.balanceSheetCategory === 'off_balance_sheet' ? 'Off-balance sheet' : '—' },
    { key: 'group', header: 'Group', render: (item) => item.code[0] },
    { key: 'currency', header: 'Currency', accessor: 'currency' },
    { key: 'journalOpening', header: 'Journal opening (D-C)', render: (item) => money(journalBalances(item).opening) },
    { key: 'journalTurnover', header: 'Journal turnover D / C', render: (item) => { const values = journalBalances(item); return `${money(values.debitTurnover)} / ${money(values.creditTurnover)}` } },
    { key: 'journalClosing', header: 'Journal closing (D-C)', render: (item) => money(journalBalances(item).closing) },
    ...balanceFields.map(({ key, label }): GridColumn<Account> => ({ key, header: label, render: (item) => item.balances[key] || '—' })),
    { key: 'status', header: 'Status', render: (item) => item.archived ? 'Archived' : 'Active' },
  ]

  return <>
    {message && <p role="status" className="accounting__message">{message}</p>}
    {accountActionError && <p role="alert">{accountActionError}</p>}
    {accountsQuery.isLoading && <p role="status">Loading accounts…</p>}
    {accountsQuery.error && <p role="alert">Could not load accounts: {accountsQuery.error} <button type="button" onClick={() => setAccountsRevision((current) => current + 1)}>Retry</button></p>}
    {accountsQuery.data !== null && tab === 'Accounts' && <section><h2>Chart of accounts</h2>
      <button type="button" disabled={!senior || isAccountBusy} onClick={() => { setAccount(emptyAccount()); setEditingBalances(null); setAccountFormError(null); setAccountFormOpen(true) }}>Add account</button>
      <p>Manually entered balances are separate from journal calculations and are not updated by journal entries. Group is the first digit of the code.</p>
      <RecordFormCard
        open={accountFormOpen}
        title={editingBalances ? `Edit category and balances for ${accounts.find((item) => item.id === editingBalances.id)?.code ?? ''}` : 'Add account'}
        fields={accountFormFields}
        error={accountFormError}
        isSaveDisabled={!senior}
        isBusy={isAccountBusy}
        cancelLabel={t('common.cancel')}
        saveLabel={t('common.save')}
        onCancel={() => { setAccountFormOpen(false); setEditingBalances(null); setAccountFormError(null) }}
        onSave={() => { void (editingBalances ? saveBalances() : addAccount()) }}
      />
      <Grid<Account>
        key={`accounts-${organizationId}-${accountsQuery.version}`}
        columns={accountColumns}
        defaultData={[...accounts].sort((a, b) => a.code.localeCompare(b.code))}
        getRowKey={(item) => item.id}
        emptyMessage="No accounts to display."
        renderCustomRowActions={(item) => <>
          <Tooltip title="Edit category and balances"><span><IconButton size="small" aria-label={`Edit category and balances for ${item.code}`} disabled={!senior || isAccountBusy} onClick={() => { setEditingBalances({ id: item.id, category: item.balanceSheetCategory, values: { ...item.balances } }); setAccountFormError(null); setAccountFormOpen(true) }}><EditIcon fontSize="small" /></IconButton></span></Tooltip>
          <Tooltip title={item.archived ? 'Reactivate' : 'Archive'}><span><IconButton size="small" aria-label={`${item.archived ? 'Reactivate' : 'Archive'} ${item.code}`} disabled={!senior || isAccountBusy} onClick={() => { void changeArchived(item) }}>{item.archived ? <UnarchiveIcon fontSize="small" /> : <ArchiveIcon fontSize="small" />}</IconButton></span></Tooltip>
        </>}
      />
    </section>}
    {accountsQuery.data !== null && tab === 'Journal' && <section><h2>General journal</h2><form onSubmit={saveEntry}>
      <div className="accounting__form"><label>Document number (optional)<input value={entry.number} onChange={(e) => setEntry({ ...entry, number: e.target.value })} /></label><label>Document type<select value={entry.type} onChange={(e) => setEntry({ ...entry, type: e.target.value })}>{['Invoice', 'Bank Statement', 'Receipt', 'Other'].map((type) => <option key={type}>{type}</option>)}</select></label><label>Accounting date<input type="date" required value={entry.date} onChange={(e) => setEntry({ ...entry, date: e.target.value })} /></label><label>Description<input required value={entry.description} onChange={(e) => setEntry({ ...entry, description: e.target.value })} /></label></div>
      <h3>Entry lines</h3><datalist id={`account-codes-${organizationId}`}>{accountOptions.map((item) => <option key={item.code} value={item.code}>{item.name}</option>)}</datalist>
      {entry.lines.map((line, index) => <div className="accounting__form accounting__line" key={index}><label>Account<input list={`account-codes-${organizationId}`} value={line.account} onChange={(e) => updateLine(index, { account: e.target.value })} required /></label><label>Side<select value={line.side} onChange={(e) => updateLine(index, { side: e.target.value as Line['side'] })}><option>Debit</option><option>Credit</option></select></label><label>Amount<input inputMode="decimal" placeholder="0.00" value={line.amount} onChange={(e) => updateLine(index, { amount: e.target.value })} required /></label><label>Cost center<input value={line.costCenter} onChange={(e) => updateLine(index, { costCenter: e.target.value })} /></label><button type="button" onClick={() => setEntry({ ...entry, lines: entry.lines.filter((_, i) => i !== index) })}>Remove line</button></div>)}
      <p>Debit: {money(debit)} · Credit: {money(credit)} · Difference: {money(debit - credit)}</p><div className="accounting__actions"><button type="button" onClick={() => setEntry({ ...entry, lines: [...entry.lines, emptyLine()] })}>Add line</button><button type="submit">Save entry</button></div>
    </form><div className="accounting__form"><label>Template name<input value={template} onChange={(e) => setTemplate(e.target.value)} /></label><button type="button" onClick={() => { if (!template.trim()) return setMessage('Enter a template name.'); setTemplates([...templates.filter((item) => item.name !== template.trim()), { name: template.trim(), lines: entry.lines.map((line) => ({ ...line })) }]); record(`Saved template ${template.trim()}`); setMessage('Template saved.') }}>Save current lines as template</button><label>Apply template<select value="" onChange={(e) => { const selected = templates.find((item) => item.name === e.target.value); if (selected) setEntry({ ...entry, lines: selected.lines.map((line) => ({ ...line })) }) }}><option value="">Select template</option>{templates.map((item) => <option key={item.name}>{item.name}</option>)}</select></label></div>
      <h3>Saved entries</h3><p>To reverse an entry, first choose the reversal accounting date above.</p><div className="accounting__table"><table><thead><tr><th>Date</th><th>Document</th><th>Type</th><th>Description</th><th>Debit / Credit</th><th></th></tr></thead><tbody>{entries.map((item) => <tr key={item.number}><td>{item.date}</td><td>{item.number}</td><td>{item.type}</td><td>{item.description}</td><td>{money(total(item.lines, 'Debit'))} / {money(total(item.lines, 'Credit'))}</td><td><button type="button" onClick={() => reverse(item)}>Reverse</button></td></tr>)}</tbody></table></div>
    </section>}
    {accountsQuery.data !== null && tab === 'Settings' && <section><h2>Application settings</h2><p>Role: {admin ? 'Administrator' : senior ? 'Senior accountant' : 'Junior accountant'}. Administrators configure settings; senior accountants can lock periods; junior accountants enter data.</p>
      <form className="accounting__form" onSubmit={(e) => { e.preventDefault(); if (!admin) return; if (settingsDraft.rates.trim() && settingsDraft.rates.split(',').some((rate) => !/^\d+(\.\d+)?$/.test(rate.trim()) || Number(rate) > 100)) return setMessage('Enter VAT rates between 0 and 100, separated by commas.'); const next = { ...settingsDraft, year: String(Number(settingsDraft.year)).padStart(4, '0'), month: String(Number(settingsDraft.month)).padStart(2, '0') }; setSettings(next); setSettingsDraft(next); record('Updated accounting settings'); setMessage('Settings saved for this session.') }}>
        {([['registration', 'Company registration number'], ['taxId', 'Tax ID'], ['address', 'Legal address'], ['bank', 'Primary bank accounts'], ['year', 'Fiscal year'], ['month', 'Current month'], ['rates', 'VAT rates (%) separated by commas']] as const).map(([key, label]) => <label key={key}>{label}<input disabled={!admin} value={settingsDraft[key]} type={key === 'year' || key === 'month' ? 'number' : 'text'} min={key === 'year' ? '1' : key === 'month' ? '1' : undefined} max={key === 'year' ? '9999' : key === 'month' ? '12' : undefined} required={key === 'year' || key === 'month'} onChange={(e) => setSettingsDraft({ ...settingsDraft, [key]: e.target.value })} /></label>)}
        {([['retained', 'Retained earnings account'], ['profit', 'Profit & loss account'], ['vat', 'VAT control account']] as const).map(([key, label]) => <label key={key}>{label}<select disabled={!admin} value={settingsDraft[key]} onChange={(e) => setSettingsDraft({ ...settingsDraft, [key]: e.target.value })}><option value="">Select account</option>{accountOptions.map((item) => <option key={item.code} value={item.code}>{item.code} — {item.name}</option>)}</select></label>)}<button disabled={!admin} type="submit">Save settings</button>
      </form>
      <h3>Period locking</h3><p>Lock a month to prevent new entries and reversals in that period.</p><div className="accounting__form"><label>Period to lock<input type="month" disabled={!senior} value={lockPeriod} onChange={(e) => setLockPeriod(e.target.value)} /></label><button disabled={!senior || !/^\d{4}-(0[1-9]|1[0-2])$/.test(lockPeriod) || locked.includes(lockPeriod)} type="button" onClick={() => { setLocked([...locked, lockPeriod]); record(`Locked period ${lockPeriod}`); setMessage(`Period ${lockPeriod} locked.`) }}>Lock period</button></div><p>Locked periods: {locked.join(', ') || 'None'}</p>
      <h3>Session audit log</h3><p>This preview log is not immutable or persistent.</p><div className="accounting__table"><table><thead><tr><th>When</th><th>Who</th><th>Action</th></tr></thead><tbody>{audit.map((item, index) => <tr key={index}><td>{item.when}</td><td>{item.who}</td><td>{item.action}</td></tr>)}</tbody></table></div>
    </section>}
    {accountsQuery.data !== null && tab === 'Reports' && <section><h2>Reports</h2><div className="accounting__form"><label>Report<select value={report} onChange={(e) => setReport(e.target.value)}>{reportNames.map((name) => <option key={name}>{name}</option>)}</select></label><label>From<input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label><label>To<input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label>{report === 'Account Ledger' && <label>Account<select value={reportAccount} onChange={(e) => setReportAccount(e.target.value)}><option value="">Select account</option>{accounts.map((item) => <option key={item.code} value={item.code}>{item.code} — {item.name}</option>)}</select></label>}</div>
      {!availableReport ? <p>This report requires additional accounting data and a backend integration; it is not available in this preview.</p> : !from || !to || from > to ? <p>Select a valid date range.</p> : report === 'Account Ledger' && !reportAccount ? <p>Select an account.</p> : <><p>{report} · {from} to {to}{report === 'Account Ledger' ? ` · Account ${reportAccount}` : ''}</p><p>Preview only. Amounts are shown in each account's currency; no foreign exchange conversion is performed. Cost center rows are journal activity, not profitability.</p><div className="accounting__actions"><button type="button" onClick={exportCsv}>Export CSV for Excel</button><button type="button" onClick={() => window.print()}>Print / Save as PDF</button></div><div className="accounting__table"><table><thead><tr>{headings.map((heading) => <th key={heading}>{heading}</th>)}</tr></thead><tbody>{rows.map((row, index) => <tr key={index}>{row.map((cell, cellIndex) => <td key={cellIndex}>{cell}</td>)}</tr>)}</tbody></table></div></>}
    </section>}
  </>
}
