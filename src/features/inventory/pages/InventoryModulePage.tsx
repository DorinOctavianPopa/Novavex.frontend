import Inventory2Icon from '@mui/icons-material/Inventory2'
import DescriptionIcon from '@mui/icons-material/Description'
import PlaceIcon from '@mui/icons-material/Place'
import PeopleIcon from '@mui/icons-material/People'
import StraightenIcon from '@mui/icons-material/Straighten'
import WarehouseIcon from '@mui/icons-material/Warehouse'
import { Link, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'

import { DashboardSidenav } from '@/features/dashboard/components/DashboardSidenav'
import { AssetRegistryPage } from '@/features/inventory/pages/AssetRegistryPage'
import { DocumentPage } from '@/features/inventory/pages/DocumentPage'
import { LocationsPage } from '@/features/inventory/pages/LocationsPage'
import { PersonnelPage } from '@/features/inventory/pages/PersonnelPage'
import { UnitsOfMeasurePage } from '@/features/inventory/pages/UnitsOfMeasurePage'
import { WarehousesPage } from '@/features/inventory/pages/WarehousesPage'

import '@/features/dashboard/pages/DashboardPage.css'
import './InventoryModulePage.css'

export function InventoryModulePage() {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const navigationItems = [
    { key: 'registry', labelKey: 'inventoryPage.registry.title', icon: Inventory2Icon, path: '/inventory', allowed: true },
    { key: 'units', labelKey: 'inventoryPage.units.title', icon: StraightenIcon, path: '/inventory/units', allowed: true },
    { key: 'locations', labelKey: 'inventoryPage.locations.title', icon: PlaceIcon, path: '/inventory/locations', allowed: true },
    { key: 'personnel', labelKey: 'inventoryPage.personnel.title', icon: PeopleIcon, path: '/inventory/personnel', allowed: true },
    { key: 'warehouses', labelKey: 'inventoryPage.warehouses.title', icon: WarehouseIcon, path: '/inventory/warehouses', allowed: true },
    { key: 'documents', labelKey: 'inventoryPage.documents.title', icon: DescriptionIcon, path: '/inventory/documents', allowed: true },
  ]

  return (
    <div className="dashboard-shell">
      <DashboardSidenav navigationItems={navigationItems} navigationLabel={t('inventoryPage.navigationLabel')} />
      <main className="inventory-page">
        <div className="inventory-page__header">
          <Link className="inventory-page__back-link" to="/">
            {t('inventoryPage.backToDashboard')}
          </Link>
          <p className="inventory-page__eyebrow">{t('inventoryPage.eyebrow')}</p>
          <h1>{t('inventoryPage.title')}</h1>
          <p className="inventory-page__description">{t('inventoryPage.description')}</p>
        </div>
        {pathname === '/inventory/units' ? <UnitsOfMeasurePage />
          : pathname === '/inventory/locations' ? <LocationsPage />
          : pathname === '/inventory/personnel' ? <PersonnelPage />
          : pathname === '/inventory/warehouses' ? <WarehousesPage />
            : pathname === '/inventory/documents' ? <DocumentPage /> : <AssetRegistryPage />}
      </main>
    </div>
  )
}
