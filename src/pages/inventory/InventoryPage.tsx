import { useState, useEffect, useCallback } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { useToast } from '@/hooks/useToast'
import { materialService } from '@/services/materialService'
import { userService } from '@/services/userService'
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
  const canImport = hasRole('OWNER', 'MANAGER', 'CASHIER')

  const { toasts, success, error: toastError, removeToast } = useToast()
  const [activeTab, setActiveTab] = useState<InventoryTab>(canImport ? 'import' : 'stock')
  const [loading, setLoading] = useState(true)
  const [refreshTrigger, setRefreshTrigger] = useState(0)
  const [materials, setMaterials] = useState<Material[]>([])
  const [units, setUnits] = useState<MeasurementUnit[]>([])
  const [preselectedMatId, setPreselectedMatId] = useState<string | null>(null)
  const [posDeductOnSale, setPosDeductOnSale] = useState<boolean>(true)
  const [savingDeductMode, setSavingDeductMode] = useState<boolean>(false)

  const loadBase = useCallback(async () => {
    try {
      const [mats, uList, deductVal] = await Promise.all([
        materialService.getAll(true),
        materialService.getUnits(),
        userService.getSetting('pos_deduct_stock_on_sale').catch(() => null),
      ])
      setMaterials(mats)
      setUnits(uList)
      setPosDeductOnSale(deductVal !== '0')
    } catch {
      toastError('Không thể tải dữ liệu kho nguyên vật liệu')
    } finally {
      setLoading(false)
    }
  }, [toastError])

  const handleChangeDeductMode = async (nextPosDeduct: boolean) => {
    if (savingDeductMode || nextPosDeduct === posDeductOnSale) return
    setSavingDeductMode(true)
    try {
      await userService.saveSetting('pos_deduct_stock_on_sale', nextPosDeduct ? '1' : '0')
      setPosDeductOnSale(nextPosDeduct)
      success(
        nextPosDeduct
          ? 'Đã bật: Tự động trừ tồn kho khi bán trên POS'
          : 'Đã chuyển sang: Chỉ trừ tồn kho theo Phiếu chốt đồ bóc ca (POS chỉ ghi báo cáo công thức)'
      )
    } catch {
      toastError('Không thể lưu chế độ trừ tồn kho')
    } finally {
      setSavingDeductMode(false)
    }
  }

  useEffect(() => {
    loadBase()
  }, [loadBase, refreshTrigger])

  const triggerRefresh = useCallback(() => {
    setRefreshTrigger((n) => n + 1)
  }, [])

  const visibleTabs = [
    ...(canImport ? [{ id: 'import' as InventoryTab, label: '1. Nhập hàng (Phiếu)', icon: FilePlus2 }] : []),
    { id: 'stock' as InventoryTab, label: canImport ? '2. Tồn kho hiện tại' : '1. Tồn kho hiện tại', icon: Boxes },
    { id: 'shift_usage' as InventoryTab, label: canImport ? '3. Chốt đồ bóc theo ca' : '2. Chốt đồ bóc theo ca', icon: ClipboardMinus },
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
      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.85rem', flexWrap: 'wrap' }}>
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

      {isManager && (
        <div
          className="glass-card"
          style={{
            padding: '0.65rem 1rem',
            marginBottom: '1rem',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '0.75rem',
            background: posDeductOnSale ? '#f8fafc' : '#fdf8f0',
            border: `1px solid ${posDeductOnSale ? 'var(--color-border)' : 'var(--color-coffee-300)'}`,
          }}
        >
          <div style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)' }}>
            <strong>Chế độ trừ tồn kho:</strong>{' '}
            {posDeductOnSale
              ? 'Trừ tự động khi bán trên POS (và trừ thêm nếu lập phiếu chốt ca).'
              : 'Chỉ trừ theo Phiếu chốt đồ bóc ca (bán trên POS chỉ ghi báo cáo công thức & giá vốn, không trừ kho lần 2).'}
          </div>
          <div style={{ display: 'inline-flex', gap: '0.35rem', background: '#e2e8f0', padding: '0.2rem', borderRadius: 'var(--radius-md)' }}>
            <button
              type="button"
              className={`btn btn-sm ${posDeductOnSale ? 'btn-primary' : 'btn-ghost'}`}
              disabled={savingDeductMode}
              onClick={() => handleChangeDeductMode(true)}
            >
              Trừ theo bán POS
            </button>
            <button
              type="button"
              className={`btn btn-sm ${!posDeductOnSale ? 'btn-primary' : 'btn-ghost'}`}
              disabled={savingDeductMode}
              onClick={() => handleChangeDeductMode(false)}
            >
              Chỉ trừ theo Chốt ca
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '3rem' }}>
          <LoadingSpinner size={30} />
        </div>
      ) : (
        <>
          {activeTab === 'import' && canImport && (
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
