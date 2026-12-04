import { useMemo } from 'react'
import { useMaterialReactTable } from 'material-react-table'
import type { MRT_ColumnDef } from 'material-react-table'
import { useTranslation } from 'react-i18next'

import type { AssetFields, AssetSummary } from '@/features/inventory/types'
import { booleanFieldKeys, registryFields } from '@/features/inventory/types/registryFields'

interface AssetRegistryPrintProps {
  readonly assets: AssetSummary[]
  readonly organization: string
  readonly search: string
  readonly classificationId: string
  readonly stateId: string
  readonly formatValue: (asset: AssetSummary, key: keyof AssetFields) => string
}

export function AssetRegistryPrint({ assets, organization, search, classificationId, stateId, formatValue }: AssetRegistryPrintProps) {
  const { t } = useTranslation()
  const columns = useMemo<MRT_ColumnDef<AssetSummary>[]>(() => registryFields.map(({ key }) => ({
    id: key,
    header: t(`inventoryPage.registry.fields.${key}`),
    accessorFn: (asset) => formatValue(asset, key),
  })), [formatValue, t])
  const table = useMaterialReactTable({
    columns,
    data: assets,
    enablePagination: false,
    enableRowVirtualization: false,
    enableColumnVirtualization: false,
    enableSorting: false,
    enableColumnFilters: false,
    enableGlobalFilter: false,
  })
  const leafColumns = table.getAllLeafColumns()
  const identifiers = leafColumns.filter((column) => column.id === 'inventoryNumber' || column.id === 'name')
  const otherColumns = leafColumns.filter((column) => column.id !== 'inventoryNumber' && column.id !== 'name')
  const groups = Array.from({ length: Math.ceil(otherColumns.length / 6) }, (_, index) => [
    ...identifiers,
    ...otherColumns.slice(index * 6, (index + 1) * 6),
  ])
  const rows = table.getRowModel().rows

  return <div className="asset-registry-print">
    <h1>{t('inventoryPage.registry.title')}</h1>
    <p>{t('inventoryPage.registry.organization')}: {organization}</p>
    {search ? <p>{t('inventoryPage.registry.filters.search')}: {search}</p> : null}
    {classificationId ? <p>{t('inventoryPage.registry.fields.classificationId')}: {classificationId}</p> : null}
    {stateId ? <p>{t('inventoryPage.registry.fields.stateId')}: {stateId}</p> : null}
    {rows.length === 0 ? <p>{t('inventoryPage.registry.grid.empty')}</p> : groups.map((group, index) =>
      <table key={index}>
        <thead><tr>{group.map((column) => <th key={column.id}>{column.columnDef.header}</th>)}</tr></thead>
        <tbody>{rows.map((row) => <tr key={row.id}>{group.map((column) =>
          <td key={column.id}>{booleanFieldKeys.has(column.id)
            ? <input type="checkbox" checked={row.getValue(column.id) === t('inventoryPage.registry.yes')}
              readOnly tabIndex={-1} aria-label={column.columnDef.header} />
            : String(row.getValue(column.id) ?? '—')}</td>)}</tr>)}</tbody>
      </table>)}
  </div>
}
