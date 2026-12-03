import { useState, useMemo } from 'react'
import { materialService } from '@/services/materialService'
import { Modal } from '@/components/ui'
import { matchSearchWithAcronym, getAcronym } from '@/utils/helpers'
import { formatQty } from '@/pages/materials/materialFormatters'
import type { Material, MeasurementUnit } from '@/types'
import { Plus, Search, X, Edit2, ArrowRightLeft } from 'lucide-react'

interface Props {
  materials: Material[]
  units: MeasurementUnit[]
  onChanged: () => void
  onSuccess: (msg: string) => void
  onError: (msg: string) => void
}

export function InventoryCatalogTab({
  materials,
  units,
  onChanged,
  onSuccess,
  onError,
}: Props) {
  const [search, setSearch] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [editingMat, setEditingMat] = useState<Material | null>(null)

  const [name, setName] = useState('')
  const [purchaseUnit, setPurchaseUnit] = useState('gói')
  const [baseUnit, setBaseUnit] = useState('g')
  const [convFactor, setConvFactor] = useState('500')
  const [minStock, setMinStock] = useState('0')
  const [saving, setSaving] = useState(false)

  const rawMaterials = useMemo(
    () => materials.filter((m) => m.active && m.item_type === 'RAW'),
    [materials]
  )

  const filtered = useMemo(() => {
    return rawMaterials.filter((m) => matchSearchWithAcronym(m.name, search))
  }, [rawMaterials, search])

  const unitNames = useMemo(
    () =>
      Array.from(
        new Set(['g', 'gram', 'ml', 'kg', 'lít', 'thùng', 'gói', 'hộp', 'lon', 'chai', 'túi', 'tép', 'cái', 'viên', 'cuộn', 'cây', 'bịch', ...units.map((u) => u.name)])
      ),
    [units]
  )

  const openCreate = () => {
    setEditingMat(null)
    setName('')
    setPurchaseUnit('gói')
    setBaseUnit('g')
    setConvFactor('500')
    setMinStock('0')
    setModalOpen(true)
  }

  const openEdit = (m: Material) => {
    setEditingMat(m)
    setName(m.name)
    setPurchaseUnit(m.purchase_unit || m.unit)
    setBaseUnit(m.unit)
    setConvFactor(String(m.conversion_factor || 1))
    setMinStock(String(m.min_stock || 0))
    setModalOpen(true)
  }

  const handleSave = async () => {
    if (!name.trim()) {
      onError('Vui lòng nhập tên nguyên vật liệu')
      return
    }
    const factor = Number(convFactor)
    if (!Number.isFinite(factor) || factor <= 0) {
      onError('Hệ số quy đổi phải lớn hơn 0')
      return
    }
    setSaving(true)
    try {
      const payload = {
        name: name.trim(),
        item_type: 'RAW' as const,
        unit: baseUnit.trim() || 'g',
        purchase_unit: purchaseUnit.trim() || baseUnit.trim() || 'g',
        conversion_factor: factor,
        min_stock: Math.max(0, Number(minStock) || 0),
      }
      if (editingMat) {
        await materialService.update(editingMat.id, payload)
        onSuccess(`Đã cập nhật quy đổi cho "${payload.name}"`)
      } else {
        await materialService.create(payload)
        onSuccess(`Đã thêm nguyên liệu "${payload.name}"`)
      }
      setModalOpen(false)
      onChanged()
    } catch (err: unknown) {
      onError(err instanceof Error ? err.message : 'Lỗi khi lưu nguyên liệu')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      {/* Header */}
      <div className="glass-card" style={{ padding: '0.875rem 1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div>
          <div style={{ fontWeight: 700, fontSize: '1rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <ArrowRightLeft size={18} color="var(--color-coffee-600)" />
            Danh mục Nguyên liệu &amp; Quy đổi đơn vị ({rawMaterials.length})
          </div>
          <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)', marginTop: '0.15rem' }}>
            Thiết lập sẵn <strong>Đơn vị nhập</strong> và <strong>Quy đổi sang đơn vị pha chế</strong> (VD: 1 gói = 500 g, 1 hộp = 1000 ml) để khi nhập hàng tự động đổi sang công thức.
          </div>
        </div>

        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ position: 'relative', width: 250 }}>
            <Search size={14} style={{ position: 'absolute', left: '0.65rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--color-text-muted)' }} />
            <input
              className="input"
              placeholder="Tìm nguyên liệu (gõ tên hoặc viết tắt)..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ paddingLeft: '2rem', paddingRight: search ? '1.8rem' : '0.5rem', height: '36px', fontSize: '0.84rem' }}
            />
            {search && (
              <button type="button" onClick={() => setSearch('')} style={{ position: 'absolute', right: '0.45rem', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-text-muted)' }}>
                <X size={13} />
              </button>
            )}
          </div>
          <button type="button" className="btn btn-primary" onClick={openCreate}>
            <Plus size={16} /> Thêm nguyên liệu
          </button>
        </div>
      </div>

      {/* Bảng danh mục & quy đổi */}
      <div className="glass-card" style={{ overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Tên nguyên vật liệu</th>
                <th>Đơn vị nhập hàng</th>
                <th>Quy đổi sang pha chế</th>
                <th>Đơn vị pha chế (công thức)</th>
                <th style={{ textAlign: 'right' }}>Tồn hiện tại</th>
                <th style={{ width: 110, textAlign: 'right' }}>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', color: 'var(--color-text-muted)', padding: '2rem' }}>
                    Không tìm thấy nguyên liệu nào.
                  </td>
                </tr>
              ) : (
                filtered.map((m) => {
                  const pUnit = m.purchase_unit || m.unit
                  const factor = m.conversion_factor || 1
                  return (
                    <tr key={m.id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                          <span style={{ fontWeight: 600 }}>{m.name}</span>
                          <span style={{ fontSize: '0.68rem', color: '#64748b', background: '#f1f5f9', padding: '0.05rem 0.35rem', borderRadius: '4px' }}>
                            {getAcronym(m.name)}
                          </span>
                        </div>
                      </td>
                      <td>
                        <span className="badge badge-coffee">{pUnit}</span>
                      </td>
                      <td style={{ fontWeight: 700, color: 'var(--color-coffee-700)' }}>
                        1 {pUnit} = {formatQty(factor)} {m.unit}
                      </td>
                      <td>
                        <span className="badge" style={{ background: '#ecfdf5', color: '#15803d' }}>
                          {m.unit}
                        </span>
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 600 }}>
                        {formatQty(m.current_stock)} {m.unit}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => openEdit(m)}>
                          <Edit2 size={13} /> Sửa
                        </button>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Thêm / Sửa Nguyên liệu & Quy đổi */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingMat ? `Cài đặt quy đổi: ${editingMat.name}` : 'Thêm nguyên liệu & quy đổi đơn vị'}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.875rem' }}>
          <div>
            <label className="input-label">Tên nguyên vật liệu</label>
            <input
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="VD: Hồng trà SunCha, Sữa Happy Barn 3,8..."
              autoFocus
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
            <div>
              <label className="input-label">Đơn vị nhập hàng (lúc mua)</label>
              <select className="select" value={purchaseUnit} onChange={(e) => setPurchaseUnit(e.target.value)}>
                {unitNames.map((u) => (
                  <option key={u} value={u}>{u}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="input-label">Đơn vị pha chế (trong công thức)</label>
              <select className="select" value={baseUnit} onChange={(e) => setBaseUnit(e.target.value)}>
                {unitNames.map((u) => (
                  <option key={u} value={u}>{u}</option>
                ))}
              </select>
            </div>
          </div>

          <div style={{ padding: '0.75rem', background: '#fdf8f0', borderRadius: 'var(--radius-md)', border: '1px solid var(--color-coffee-300)' }}>
            <label className="input-label" style={{ color: 'var(--color-coffee-800)', fontWeight: 700 }}>
              Quy đổi: 1 {purchaseUnit} nhập hàng bằng bao nhiêu {baseUnit} pha chế?
            </label>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span style={{ fontWeight: 700, whiteSpace: 'nowrap' }}>1 {purchaseUnit} =</span>
              <input
                type="number"
                step="any"
                min="0.001"
                className="input"
                value={convFactor}
                onChange={(e) => setConvFactor(e.target.value)}
                style={{ width: 120, textAlign: 'right', fontWeight: 800, fontSize: '1rem' }}
              />
              <span style={{ fontWeight: 700 }}>{baseUnit}</span>
            </div>
          </div>

          <div>
            <label className="input-label">Cảnh báo tồn tối thiểu ({baseUnit})</label>
            <input
              type="number"
              step="any"
              min="0"
              className="input"
              value={minStock}
              onChange={(e) => setMinStock(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', paddingTop: '0.5rem' }}>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>
              Hủy
            </button>
            <button type="button" className="btn btn-primary" disabled={saving} onClick={handleSave}>
              {saving ? 'Đang lưu...' : 'Lưu nguyên liệu'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
