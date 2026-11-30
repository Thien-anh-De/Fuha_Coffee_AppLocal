import { useState, useEffect, useCallback } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { useToast } from '@/hooks/useToast'
import { materialService } from '@/services/materialService'
import { ToastContainer, LoadingSpinner } from '@/components/ui'
import type { Material, MeasurementUnit } from '@/types'
import { InventoryImportTab } from './InventoryImportTab'
import { InventoryStockTab } from './InventoryStockTab'
import { InventoryShiftUsageTab } from './InventoryShiftUsageTab'
import { InventoryCatalogTab } from './InventoryCatalogTab'
import { InventoryLedgerTab } from './InventoryLedgerTab'
import { Warehouse, FilePlus2, Boxes, History, ClipboardMinus, ArrowRightLeft } from 'lucide-react'

type InventoryTab = 'import' | 'stock' | 'shift_usage' | 'catalog' | 'ledger'

export default function InventoryPage() {
  const { hasRole } = useAuth()
  const isManager = hasRole('OWNER', 'MANAGER')

  const { toasts, success, error: toastError, removeToast } = useToast()
  const [activeTab, setActiveTab] = useState<InventoryTab>(isManager ? 'import' : 'shift_usage')
  const [loading, setLoading] = useState(true)
  const [refreshTrigger, setRefreshTrigger] = useState(0)
  const [materials, setMaterials] = useState<Material[]>([])
  const [units, setUnits] = useState<MeasurementUnit[]>([])
  const [preselectedMatId, setPreselectedMatId] = useState<string | null>(null)

  const loadBase = useCallback(async () => {
    try {
      const [mats, uList] = await Promise.all([
        materialService.getAll(true),
        materialService.getUnits(),
      ])
      setMaterials(mats)
      setUnits(uList)
    } catch {
      toastError('Không thể tải dữ liệu kho nguyên vật liệu')
    } finally {
      setLoading(false)
    }
  }, [toastError])

  useEffect(() => {
    loadBase()
  }, [loadBase, refreshTrigger])

  const triggerRefresh = useCallback(() => {
    setRefreshTrigger((n) => n + 1)
  }, [])

  const visibleTabs = [
    ...(isManager ? [{ id: 'import' as InventoryTab, label: '1. Nhập hàng (Phiếu)', icon: FilePlus2 }] : []),
    { id: 'stock' as InventoryTab, label: isManager ? '2. Tồn kho hiện tại' : '1. Tồn kho hiện tại', icon: Boxes },
    { id: 'shift_usage' as InventoryTab, label: isManager ? '3. Xuất cuối ca (Phiếu)' : '2. Xuất cuối ca (Phiếu)', icon: ClipboardMinus },
    ...(isManager ? [{ id: 'catalog' as InventoryTab, label: '4. Danh mục NVL & Quy đổi', icon: ArrowRightLeft }] : []),
    ...(isManager ? [{ id: 'ledger' as InventoryTab, label: '5. Xuất - Nhập - Tồn', icon: History }] : []),
  ]

  return (
    <div className="animate-fade-in" style={{ paddingBottom: '2.5rem' }}>
      <ToastContainer toasts={toasts} onRemove={removeToast} />

      <div className="page-header" style={{ marginBottom: '1.25rem' }}>
        <h1 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: '0.625rem' }}>
          <Warehouse color="var(--color-coffee-600)" size={26} />
          Nhập Kho &amp; Tồn Kho Nguyên Vật Liệu
        </h1>
        <p className="page-subtitle">
          Quản lý phiếu nhập hàng, tồn kho hiện tại, phiếu đồ đã bóc cuối ca và quy đổi đơn vị nhập sang công thức
        </p>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.25rem', flexWrap: 'wrap' }}>
        {visibleTabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={`btn ${activeTab === tab.id ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setActiveTab(tab.id)}
            style={{ borderRadius: 'var(--radius-lg)', fontWeight: activeTab === tab.id ? 700 : 600 }}
          >
            <tab.icon size={16} />
            {tab.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '3rem' }}>
          <LoadingSpinner size={30} />
        </div>
      ) : (
        <>
          {activeTab === 'import' && isManager && (
            <InventoryImportTab
              materials={materials}
              units={units}
              refreshTrigger={refreshTrigger}
              preselectedMaterialId={preselectedMatId}
              onClearPreselect={() => setPreselectedMatId(null)}
              onSaved={triggerRefresh}
              onSuccess={success}
              onError={toastError}
            />
          )}

          {activeTab === 'stock' && (
            <InventoryStockTab
              materials={materials}
              units={units}
              canManage={isManager}
              onQuickImport={(matId) => {
                if (!isManager) return
                setPreselectedMatId(matId)
                setActiveTab('import')
              }}
              onChanged={triggerRefresh}
              onSuccess={success}
              onError={toastError}
            />
          )}

          {activeTab === 'shift_usage' && (
            <InventoryShiftUsageTab
              materials={materials}
              refreshTrigger={refreshTrigger}
              onSaved={triggerRefresh}
              onSuccess={success}
              onError={toastError}
            />
          )}

          {activeTab === 'catalog' && isManager && (
            <InventoryCatalogTab
              materials={materials}
              units={units}
              onChanged={triggerRefresh}
              onSuccess={success}
              onError={toastError}
            />
          )}

          {activeTab === 'ledger' && isManager && (
            <InventoryLedgerTab
              refreshTrigger={refreshTrigger}
              onChanged={triggerRefresh}
              onSuccess={success}
              onError={toastError}
            />
          )}
        </>
      )}
    </div>
  )
}
