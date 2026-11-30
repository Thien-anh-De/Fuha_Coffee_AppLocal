import { useState, useEffect, useCallback, useMemo } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { materialService } from '@/services/materialService'
import { formatCurrency, matchSearchWithAcronym } from '@/utils/helpers'
import { formatQty } from '@/pages/materials/materialFormatters'
import type { Material, Stocktake } from '@/types'
import { ClipboardCheck, Search, X, History } from 'lucide-react'

interface Props {
  materials: Material[]
  onSaved: () => void
  onSuccess: (msg: string) => void
  onError: (msg: string) => void
}

export function InventoryStocktakeTab({ materials, onSaved, onSuccess, onError }: Props) {
  const { user } = useAuth()
  const [title, setTitle] = useState(() => `Kiểm kê kho ${new Date().toLocaleDateString('vi-VN')}`)
  const [search, setSearch] = useState('')
  const [actualInputs, setActualInputs] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const [history, setHistory] = useState<Stocktake[]>([])

  const rawMaterials = useMemo(
    () => materials.filter((m) => m.active && m.item_type === 'RAW'),
    [materials]
  )

  const loadHistory = useCallback(async () => {
    try {
      const list = await materialService.getStocktakes()
      setHistory(list)
    } catch {
      // ignore
    }
  }, [])

  useEffect(() => {
    loadHistory()
  }, [loadHistory])

  const filtered = useMemo(() => {
    return rawMaterials.filter((m) => matchSearchWithAcronym(m.name, search))
  }, [rawMaterials, search])

  const editedItems = useMemo(() => {
    return rawMaterials
      .filter((m) => actualInputs[m.id] !== undefined && actualInputs[m.id] !== '')
      .map((m) => {
        const act = Number(actualInputs[m.id])
        const diff = Number.isFinite(act) ? Math.round((act - m.current_stock) * 1000) / 1000 : 0
        return {
          material: m,
          actual_stock: act,
          diff,
          varianceCost: Math.round(diff * (m.unit_cost || 0)),
        }
      })
  }, [rawMaterials, actualInputs])

  const handleSaveStocktake = async () => {
    if (editedItems.length === 0) {
      onError('Vui lòng nhập số lượng thực tế ít nhất 1 mặt hàng')
      return
    }
    for (const item of editedItems) {
      if (!Number.isFinite(item.actual_stock) || item.actual_stock < 0) {
        onError(`Số lượng thực tế của "${item.material.name}" không hợp lệ`)
        return
      }
    }

    setSaving(true)
    try {
      await materialService.createStocktake({
        title: title.trim() || `Kiểm kê kho ${new Date().toLocaleDateString('vi-VN')}`,
        items: editedItems.map((it) => ({
          material_id: it.material.id,
          actual_stock: it.actual_stock,
        })),
        user_id: user?.id,
      })
      onSuccess(`Đã lưu phiếu kiểm kê (${editedItems.length} mặt hàng) và cân bằng lại tồn kho`)
      setActualInputs({})
      loadHistory()
      onSaved()
    } catch (err: unknown) {
      onError(err instanceof Error ? err.message : 'Lỗi khi lưu phiếu kiểm kê')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.125rem' }}>
      <div className="glass-card" style={{ padding: '0.875rem 1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap', flex: 1 }}>
          <input
            className="input"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Tên phiếu kiểm kê..."
            style={{ maxWidth: 260 }}
          />
          <div style={{ position: 'relative', width: 240 }}>
            <Search size={14} style={{ position: 'absolute', left: '0.65rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--color-text-muted)' }} />
            <input
              className="input"
              placeholder="Tìm nguyên liệu..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ paddingLeft: '2rem', paddingRight: search ? '1.8rem' : '0.5rem' }}
            />
            {search && (
              <button type="button" onClick={() => setSearch('')} style={{ position: 'absolute', right: '0.45rem', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-text-muted)' }}>
                <X size={13} />
              </button>
            )}
          </div>
        </div>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          disabled={saving || editedItems.length === 0}
          onClick={handleSaveStocktake}
        >
          <ClipboardCheck size={15} />
          {saving ? 'Đang lưu...' : `Hoàn tất kiểm kê (${editedItems.length} món đã nhập)`}
        </button>
      </div>

      <div className="glass-card" style={{ overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto', maxHeight: '420px', overflowY: 'auto' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Tên nguyên vật liệu</th>
                <th style={{ textAlign: 'right' }}>Tồn phần mềm</th>
                <th style={{ width: 170, textAlign: 'right' }}>Thực tế đếm được</th>
                <th style={{ textAlign: 'right' }}>Chênh lệch</th>
                <th style={{ textAlign: 'right' }}>Giá trị lệch</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((m) => {
                const rawVal = actualInputs[m.id] ?? ''
                const hasVal = rawVal !== ''
                const act = Number(rawVal)
                const diff = hasVal && Number.isFinite(act) ? Math.round((act - m.current_stock) * 1000) / 1000 : 0
                const varCost = Math.round(diff * (m.unit_cost || 0))
                return (
                  <tr key={m.id}>
                    <td style={{ fontWeight: 600 }}>{m.name}</td>
                    <td style={{ textAlign: 'right', color: 'var(--color-text-secondary)' }}>
                      {formatQty(m.current_stock)} {m.unit}
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', justifyContent: 'flex-end' }}>
                        <input
                          type="number"
                          step="any"
                          min="0"
                          className="input"
                          placeholder={String(m.current_stock)}
                          value={rawVal}
                          onChange={(e) => setActualInputs((prev) => ({ ...prev, [m.id]: e.target.value }))}
                          style={{ width: 110, textAlign: 'right', fontWeight: 700, padding: '0.35rem 0.5rem', height: '34px' }}
                        />
                        <span style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)', minWidth: 26 }}>{m.unit}</span>
                      </div>
                    </td>
                    <td style={{ textAlign: 'right', fontWeight: 700, color: !hasVal || diff === 0 ? 'var(--color-text-muted)' : diff < 0 ? 'var(--color-danger)' : '#15803d' }}>
                      {hasVal ? `${diff > 0 ? '+' : ''}${formatQty(diff)} ${m.unit}` : '—'}
                    </td>
                    <td style={{ textAlign: 'right', color: !hasVal || varCost === 0 ? 'var(--color-text-muted)' : varCost < 0 ? 'var(--color-danger)' : '#15803d' }}>
                      {hasVal && varCost !== 0 ? formatCurrency(varCost) : '—'}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      {history.length > 0 && (
        <div className="glass-card" style={{ overflow: 'hidden' }}>
          <div style={{ padding: '0.875rem 1.25rem', borderBottom: '1px solid var(--color-border)', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <History size={16} color="var(--color-coffee-600)" />
            Lịch sử các lần kiểm kê ({history.length})
          </div>
          <table className="data-table">
            <thead>
              <tr>
                <th>Tiêu đề phiếu</th>
                <th>Người kiểm kê</th>
                <th>Thời gian</th>
                <th style={{ textAlign: 'right' }}>Số mặt hàng</th>
                <th style={{ textAlign: 'right' }}>Tổng lệch giá trị</th>
              </tr>
            </thead>
            <tbody>
              {history.map((st) => (
                <tr key={st.id}>
                  <td style={{ fontWeight: 600 }}>{st.title}</td>
                  <td>{st.created_by_name || 'Quản lý'}</td>
                  <td style={{ fontSize: '0.82rem' }}>{st.completed_at || st.created_at}</td>
                  <td style={{ textAlign: 'right' }}>{st.items?.length || 0}</td>
                  <td style={{ textAlign: 'right', fontWeight: 700, color: st.total_variance_cost < 0 ? 'var(--color-danger)' : '#15803d' }}>
                    {formatCurrency(st.total_variance_cost)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
