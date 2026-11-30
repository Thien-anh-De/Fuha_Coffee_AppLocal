import { useState, useMemo } from 'react'
import { materialService } from '@/services/materialService'
import { Modal } from '@/components/ui'
import { formatCurrency, matchSearchWithAcronym, getAcronym } from '@/utils/helpers'
import { formatQty } from '@/pages/materials/materialFormatters'
import type { Material, MeasurementUnit } from '@/types'
import { Search, X, AlertTriangle, PackagePlus, Settings2, Boxes } from 'lucide-react'

interface Props {
  materials: Material[]
  units: MeasurementUnit[]
  canManage?: boolean
  onQuickImport: (materialId: string) => void
  onChanged: () => void
  onSuccess: (msg: string) => void
  onError: (msg: string) => void
}

export function InventoryStockTab({
  materials,
  units,
  canManage = true,
  onQuickImport,
  onChanged,
  onSuccess,
  onError,
}: Props) {
  const [search, setSearch] = useState('')
  const [onlyLowStock, setOnlyLowStock] = useState(false)
  const [editingMat, setEditingMat] = useState<Material | null>(null)
  const [editMinStock, setEditMinStock] = useState('0')
  const [editPurchaseUnit, setEditPurchaseUnit] = useState('')
  const [editConvFactor, setEditConvFactor] = useState('1')
  const [editUnitCost, setEditUnitCost] = useState('0')

  const rawMaterials = useMemo(
    () => materials.filter((m) => m.active && m.item_type === 'RAW'),
    [materials]
  )

  const lowStockCount = rawMaterials.filter(
    (m) => m.current_stock <= 0 || (m.min_stock > 0 && m.current_stock <= m.min_stock)
  ).length

  const totalInventoryValue = rawMaterials.reduce(
    (s, m) => s + Math.max(0, m.current_stock) * (m.unit_cost || 0),
    0
  )

  const filtered = useMemo(() => {
    return rawMaterials.filter((m) => {
      if (!matchSearchWithAcronym(m.name, search)) return false
      if (onlyLowStock) {
        return m.current_stock <= 0 || (m.min_stock > 0 && m.current_stock <= m.min_stock)
      }
      return true
    })
  }, [rawMaterials, search, onlyLowStock])

  const openConfigModal = (m: Material) => {
    setEditingMat(m)
    setEditMinStock(String(m.min_stock || 0))
    setEditPurchaseUnit(m.purchase_unit || m.unit)
    setEditConvFactor(String(m.conversion_factor || 1))
    setEditUnitCost(String(m.unit_cost || 0))
  }

  const handleSaveConfig = async () => {
    if (!editingMat) return
    try {
      await materialService.update(editingMat.id, {
        min_stock: Math.max(0, Number(editMinStock) || 0),
        purchase_unit: editPurchaseUnit.trim() || editingMat.unit,
        conversion_factor: Math.max(0.0001, Number(editConvFactor) || 1),
        unit_cost: Math.max(0, Number(editUnitCost) || 0),
      })
      onSuccess(`Đã cập nhật cấu hình tồn kho "${editingMat.name}"`)
      setEditingMat(null)
      onChanged()
    } catch (err: unknown) {
      onError(err instanceof Error ? err.message : 'Lỗi cập nhật cấu hình')
    }
  }

  const unitNames = Array.from(
    new Set(['g', 'ml', 'kg', 'lít', 'gói', 'hộp', 'lon', 'chai', 'túi', 'cái', ...units.map((u) => u.name)])
  )

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      {/* 3 Thẻ tóm tắt tồn kho */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }}>
        <div className="stat-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="stat-label" style={{ marginTop: 0 }}>Tổng mặt hàng kho</span>
            <Boxes size={18} color="var(--color-coffee-600)" />
          </div>
          <div className="stat-value" style={{ fontSize: '1.45rem', marginTop: '0.4rem' }}>
            {rawMaterials.length} loại
          </div>
          <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)', marginTop: '0.2rem' }}>
            Nguyên vật liệu gốc đang theo dõi
          </div>
        </div>

        <div className="stat-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="stat-label" style={{ marginTop: 0 }}>Cảnh báo hết / sắp hết</span>
            <AlertTriangle size={18} color={lowStockCount > 0 ? 'var(--color-danger)' : '#16a34a'} />
          </div>
          <div className="stat-value" style={{ fontSize: '1.45rem', color: lowStockCount > 0 ? 'var(--color-danger)' : '#15803d', marginTop: '0.4rem' }}>
            {lowStockCount} mặt hàng
          </div>
          <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)', marginTop: '0.2rem' }}>
            Tồn &le; 0 hoặc dưới mức tối thiểu
          </div>
        </div>

        <div className="stat-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="stat-label" style={{ marginTop: 0 }}>Tổng giá trị tồn kho</span>
            <PackagePlus size={18} color="#16a34a" />
          </div>
          <div className="stat-value" style={{ fontSize: '1.45rem', color: '#15803d', marginTop: '0.4rem' }}>
            {formatCurrency(Math.round(totalInventoryValue))}
          </div>
          <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)', marginTop: '0.2rem' }}>
            Tính theo đơn giá vốn bình quân
          </div>
        </div>
      </div>

      {/* Bộ lọc */}
      <div className="glass-card" style={{ padding: '0.875rem 1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ position: 'relative', width: 290 }}>
            <Search size={15} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--color-text-muted)' }} />
            <input
              className="input"
              placeholder="Tìm nguyên liệu (gõ tên hoặc viết tắt: sd, st)..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ paddingLeft: '2.25rem', paddingRight: search ? '2rem' : '0.75rem' }}
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                style={{ position: 'absolute', right: '0.5rem', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-text-muted)' }}
              >
                <X size={14} />
              </button>
            )}
          </div>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.85rem', cursor: 'pointer' }}>
            <input type="checkbox" checked={onlyLowStock} onChange={(e) => setOnlyLowStock(e.target.checked)} />
            Chỉ hiện hàng sắp hết / hết ({lowStockCount})
          </label>
        </div>
      </div>

      {/* Bảng tồn kho */}
      <div className="glass-card" style={{ overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Tên nguyên vật liệu</th>
                <th style={{ textAlign: 'right' }}>Tồn hiện tại</th>
                <th>Quy đổi ĐVT nhập</th>
                <th style={{ textAlign: 'right' }}>Cảnh báo tối thiểu</th>
                <th style={{ textAlign: 'right' }}>Giá vốn BQ</th>
                <th style={{ textAlign: 'right' }}>Giá trị tồn</th>
                <th style={{ textAlign: 'right' }}>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', color: 'var(--color-text-muted)', padding: '2rem' }}>
                    Không tìm thấy nguyên vật liệu nào.
                  </td>
                </tr>
              ) : (
                filtered.map((m) => {
                  const isNegative = m.current_stock < 0
                  const isZero = m.current_stock === 0
                  const isLow = m.min_stock > 0 && m.current_stock <= m.min_stock
                  const hasConv = Boolean(m.purchase_unit && m.conversion_factor > 1)
                  const stockInPurchase = hasConv ? m.current_stock / m.conversion_factor : null
                  const stockValue = Math.max(0, m.current_stock) * (m.unit_cost || 0)

                  return (
                    <tr key={m.id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                          <span style={{ fontWeight: 600 }}>{m.name}</span>
                          <span style={{ fontSize: '0.68rem', color: '#64748b', background: '#f1f5f9', padding: '0.05rem 0.35rem', borderRadius: '4px' }}>
                            {getAcronym(m.name)}
                          </span>
                        </div>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <div
                          style={{
                            fontWeight: 800,
                            fontSize: '0.94rem',
                            color: isNegative || isZero ? 'var(--color-danger)' : isLow ? '#d97706' : '#15803d',
                          }}
                        >
                          {formatQty(m.current_stock)} {m.unit}
                        </div>
                        {stockInPurchase !== null && (
                          <div style={{ fontSize: '0.72rem', color: 'var(--color-text-muted)' }}>
                            (≈ {formatQty(stockInPurchase)} {m.purchase_unit})
                          </div>
                        )}
                      </td>
                      <td style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)' }}>
                        {hasConv ? `1 ${m.purchase_unit} = ${formatQty(m.conversion_factor)} ${m.unit}` : `1 ${m.unit}`}
                      </td>
                      <td style={{ textAlign: 'right', fontSize: '0.84rem', color: 'var(--color-text-secondary)' }}>
                        {m.min_stock > 0 ? `${formatQty(m.min_stock)} ${m.unit}` : '—'}
                      </td>
                      <td style={{ textAlign: 'right', fontSize: '0.84rem' }}>
                        {m.unit_cost > 0 ? `${formatCurrency(m.unit_cost)}/${m.unit}` : '—'}
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 600 }}>
                        {stockValue > 0 ? formatCurrency(Math.round(stockValue)) : '—'}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        {canManage ? (
                          <div style={{ display: 'inline-flex', gap: '0.35rem' }}>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => openConfigModal(m)}
                              title="Cài đặt định mức tối thiểu & đơn vị quy đổi"
                            >
                              <Settings2 size={13} />
                            </button>
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => onQuickImport(m.id)}
                            >
                              + Nhập
                            </button>
                          </div>
                        ) : (
                          <span style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)' }}>—</span>
                        )}
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Cấu hình quy đổi & cảnh báo */}
      <Modal
        open={Boolean(editingMat)}
        onClose={() => setEditingMat(null)}
        title={editingMat ? `Cấu hình kho: ${editingMat.name}` : ''}
      >
        {editingMat && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.875rem' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
              <div>
                <label className="input-label">Đơn vị khi nhập hàng</label>
                <select className="select" value={editPurchaseUnit} onChange={(e) => setEditPurchaseUnit(e.target.value)}>
                  {unitNames.map((u) => (
                    <option key={u} value={u}>{u}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="input-label">Quy đổi (1 {editPurchaseUnit} = ? {editingMat.unit})</label>
                <input
                  type="number"
                  step="any"
                  min="0.001"
                  className="input"
                  value={editConvFactor}
                  onChange={(e) => setEditConvFactor(e.target.value)}
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
              <div>
                <label className="input-label">Cảnh báo tồn tối thiểu ({editingMat.unit})</label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  className="input"
                  value={editMinStock}
                  onChange={(e) => setEditMinStock(e.target.value)}
                />
              </div>
              <div>
                <label className="input-label">Đơn giá vốn ({editingMat.unit})</label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  className="input"
                  value={editUnitCost}
                  onChange={(e) => setEditUnitCost(e.target.value)}
                />
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', paddingTop: '0.5rem' }}>
              <button type="button" className="btn btn-secondary" onClick={() => setEditingMat(null)}>
                Hủy
              </button>
              <button type="button" className="btn btn-primary" onClick={handleSaveConfig}>
                Lưu cấu hình
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
