import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { materialService } from '@/services/materialService'
import { ConfirmDialog, LoadingSpinner, Modal, EmptyState } from '@/components/ui'
import { matchSearchWithAcronym, getAcronym } from '@/utils/helpers'
import { formatQty } from '@/pages/materials/materialFormatters'
import type { Material, ShiftUsageVoucher } from '@/types'
import { Plus, Trash2, CheckCircle2, Search, Edit2, ClipboardMinus, Calendar } from 'lucide-react'

interface VoucherRowDraft {
  id: string
  material_id: string
  material_name: string
  use_purchase_unit: boolean
  used_qty: string
  note: string
}

function getTodayYmd(): string {
  const d = new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function formatDateVn(ymd: string): string {
  const m = String(ymd || '').match(/^(\d{4})-(\d{2})-(\d{2})/)
  return m ? `${m[3]}/${m[2]}/${m[1]}` : ymd
}

function createEmptyRow(): VoucherRowDraft {
  return {
    id: Math.random().toString(36).slice(2, 9),
    material_id: '',
    material_name: '',
    use_purchase_unit: false,
    used_qty: '',
    note: '',
  }
}

function UsageMaterialPicker({
  row,
  materials,
  onSelect,
}: {
  row: VoucherRowDraft
  materials: Material[]
  onSelect: (m: Material) => void
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState(row.material_name)
  const [hi, setHi] = useState(0)
  const wrapRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setQuery(row.material_name)
  }, [row.material_name])

  useEffect(() => {
    const handleOut = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    if (open) document.addEventListener('mousedown', handleOut)
    return () => document.removeEventListener('mousedown', handleOut)
  }, [open])

  const matches = useMemo(() => {
    const rawMats = materials.filter((m) => m.active && m.item_type === 'RAW')
    if (!query.trim()) return rawMats.slice(0, 35)
    return rawMats.filter((m) => matchSearchWithAcronym(m.name, query)).slice(0, 35)
  }, [materials, query])

  return (
    <div ref={wrapRef} style={{ position: 'relative', minWidth: 220 }}>
      <div style={{ position: 'relative' }}>
        <input
          className="input"
          value={query}
          placeholder="Tìm & chọn nguyên liệu (gõ tên hoặc viết tắt)..."
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value)
            setOpen(true)
            setHi(0)
          }}
          onKeyDown={(e) => {
            if (!open) return
            if (e.key === 'ArrowDown') {
              e.preventDefault()
              setHi((prev) => (prev + 1 < matches.length ? prev + 1 : 0))
            } else if (e.key === 'ArrowUp') {
              e.preventDefault()
              setHi((prev) => (prev - 1 >= 0 ? prev - 1 : Math.max(0, matches.length - 1)))
            } else if (e.key === 'Enter') {
              e.preventDefault()
              if (matches[hi]) {
                onSelect(matches[hi])
                setOpen(false)
              }
            } else if (e.key === 'Escape') {
              setOpen(false)
            }
          }}
          style={{ padding: '0.35rem 1.75rem 0.35rem 0.55rem', fontSize: '0.84rem', height: '34px', fontWeight: row.material_id ? 600 : 400 }}
        />
        <Search size={13} style={{ position: 'absolute', right: '0.5rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--color-text-muted)', pointerEvents: 'none' }} />
      </div>

      {open && (
        <div
          style={{
            position: 'absolute',
            top: 'calc(100% + 2px)',
            left: 0,
            zIndex: 80,
            minWidth: '280px',
            width: '100%',
            background: '#ffffff',
            border: '1.5px solid var(--color-coffee-500)',
            borderRadius: 'var(--radius-md)',
            boxShadow: '0 10px 25px -5px rgba(0,0,0,0.18)',
            maxHeight: '220px',
            overflowY: 'auto',
          }}
        >
          {matches.length === 0 ? (
            <div style={{ padding: '0.65rem', textAlign: 'center', fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>
              Không tìm thấy nguyên liệu nào khớp "{query}"
            </div>
          ) : (
            matches.map((m, idx) => (
              <div
                key={m.id}
                onMouseDown={(e) => {
                  e.preventDefault()
                  onSelect(m)
                  setOpen(false)
                }}
                onMouseEnter={() => setHi(idx)}
                style={{
                  padding: '0.45rem 0.65rem',
                  cursor: 'pointer',
                  background: idx === hi ? '#f5e6d3' : m.id === row.material_id ? '#fdf8f0' : '#ffffff',
                  borderLeft: idx === hi ? '3px solid var(--color-coffee-600)' : '3px solid transparent',
                  borderBottom: '1px solid #f1f5f9',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '0.5rem',
                  fontSize: '0.82rem',
                }}
              >
                <div>
                  <div style={{ fontWeight: 600 }}>{m.name}</div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--color-text-muted)' }}>
                    Tồn hiện tại: <strong>{formatQty(m.current_stock)} {m.unit}</strong>
                  </div>
                </div>
                <span style={{ fontSize: '0.7rem', color: '#64748b', background: '#f1f5f9', padding: '0.05rem 0.3rem', borderRadius: '3px' }}>
                  {getAcronym(m.name)}
                </span>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  )
}

interface Props {
  materials: Material[]
  refreshTrigger: number
  onSaved: () => void
  onSuccess: (msg: string) => void
  onError: (msg: string) => void
}

export function InventoryShiftUsageTab({
  materials,
  refreshTrigger,
  onSaved,
  onSuccess,
  onError,
}: Props) {
  const { user, hasRole } = useAuth()
  const isManager = hasRole('OWNER', 'MANAGER')

  const [vouchers, setVouchers] = useState<ShiftUsageVoucher[]>([])
  const [loading, setLoading] = useState(true)
  const [filterDate, setFilterDate] = useState('')

  // Modal Tạo / Sửa phiếu xuất kho
  const [modalOpen, setModalOpen] = useState(false)
  const [editingVoucher, setEditingVoucher] = useState<ShiftUsageVoucher | null>(null)
  const [voucherDate, setVoucherDate] = useState(getTodayYmd)
  const [voucherNote, setVoucherNote] = useState('')
  const [rows, setRows] = useState<VoucherRowDraft[]>([])
  const [saving, setSaving] = useState(false)

  const [confirmDeleteVoucher, setConfirmDeleteVoucher] = useState<ShiftUsageVoucher | null>(null)

  const matMap = useMemo(() => new Map(materials.map((m) => [m.id, m])), [materials])

  const loadVouchers = useCallback(async () => {
    setLoading(true)
    try {
      const list = await materialService.getShiftUsageVouchers(
        filterDate ? { from: filterDate, to: filterDate } : {}
      )
      setVouchers(list)
    } catch {
      onError('Không thể tải danh sách phiếu xuất kho')
    } finally {
      setLoading(false)
    }
  }, [filterDate, onError])

  useEffect(() => {
    loadVouchers()
  }, [loadVouchers, refreshTrigger])

  const openCreateModal = () => {
    setEditingVoucher(null)
    setVoucherDate(getTodayYmd()) // Auto là ngày hôm nay (nhân viên có thể sửa nếu quên)
    setVoucherNote('')
    setRows([createEmptyRow(), createEmptyRow(), createEmptyRow()])
    setModalOpen(true)
  }

  const openEditModal = (v: ShiftUsageVoucher) => {
    setEditingVoucher(v)
    setVoucherDate(v.usage_date || getTodayYmd())
    setVoucherNote(v.note || '')
    setRows(
      v.items.length > 0
        ? v.items.map((it) => ({
            id: Math.random().toString(36).slice(2, 9),
            material_id: it.material_id,
            material_name: it.material_name,
            use_purchase_unit: Boolean(it.use_purchase_unit),
            used_qty: String(it.used_qty),
            note: it.note || '',
          }))
        : [createEmptyRow()]
    )
    setModalOpen(true)
  }

  const addRow = () => setRows((prev) => [...prev, createEmptyRow()])

  const removeRow = (id: string) => {
    setRows((prev) => (prev.length <= 1 ? [createEmptyRow()] : prev.filter((r) => r.id !== id)))
  }

  const updateRow = (id: string, patch: Partial<VoucherRowDraft>) => {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)))
  }

  const handleSelectMaterial = (id: string, m: Material) => {
    const hasPurchase = Boolean(m.purchase_unit && m.conversion_factor > 1)
    updateRow(id, {
      material_id: m.id,
      material_name: m.name,
      use_purchase_unit: hasPurchase,
    })
  }

  const validRows = rows.filter((r) => r.material_id && Number(r.used_qty) > 0)

  const handleSaveVoucher = async () => {
    if (validRows.length === 0) {
      onError('Vui lòng chọn ít nhất 1 nguyên liệu và nhập số lượng đã dùng > 0')
      return
    }
    setSaving(true)
    try {
      const payload = {
        user_id: user?.id,
        usage_date: voucherDate || getTodayYmd(),
        note: voucherNote.trim() || undefined,
        items: validRows.map((r) => ({
          material_id: r.material_id,
          used_qty: Number(r.used_qty),
          use_purchase_unit: r.use_purchase_unit,
          note: r.note.trim() || undefined,
        })),
      }
      if (editingVoucher) {
        await materialService.updateShiftUsageVoucher(editingVoucher.id, payload)
        onSuccess(`Đã cập nhật phiếu ${editingVoucher.code} và cân bằng lại tồn kho`)
      } else {
        const created = await materialService.createShiftUsageVoucher(payload)
        onSuccess(`Đã tạo phiếu ${created.code} (${validRows.length} món) và trừ tồn kho`)
      }
      setModalOpen(false)
      loadVouchers()
      onSaved()
    } catch (err: unknown) {
      onError(err instanceof Error ? err.message : 'Không thể lưu phiếu xuất kho')
    } finally {
      setSaving(false)
    }
  }

  const handleDeleteVoucher = async () => {
    if (!confirmDeleteVoucher) return
    try {
      await materialService.deleteShiftUsageVoucher(confirmDeleteVoucher.id)
      onSuccess(`Đã xóa phiếu ${confirmDeleteVoucher.code} và cộng trả lại tồn kho`)
      setConfirmDeleteVoucher(null)
      loadVouchers()
      onSaved()
    } catch (err: unknown) {
      onError(err instanceof Error ? err.message : 'Không thể xóa phiếu xuất kho')
      setConfirmDeleteVoucher(null)
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      {/* Thanh công cụ danh sách phiếu */}
      <div className="glass-card" style={{ padding: '0.875rem 1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div>
          <div style={{ fontWeight: 700, fontSize: '1rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <ClipboardMinus size={18} color="var(--color-coffee-600)" />
            Danh sách Phiếu xuất kho / Đồ đã bóc cuối ca ({vouchers.length})
          </div>
          <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)', marginTop: '0.15rem' }}>
            Nhân viên tạo phiếu các đồ đã bóc/dùng trong ngày để hệ thống tự động trừ tồn kho. Có thể bấm <strong>Sửa phiếu</strong> nếu cần điều chỉnh.
          </div>
        </div>

        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
            <Calendar size={14} color="var(--color-text-muted)" />
            <input
              type="date"
              className="input"
              value={filterDate}
              onChange={(e) => setFilterDate(e.target.value)}
              style={{ width: 145, padding: '0.35rem 0.5rem', height: '36px' }}
              title="Lọc theo ngày (để trống = xem tất cả gần đây)"
            />
            {filterDate && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setFilterDate('')}>
                Tất cả
              </button>
            )}
          </div>
          <button type="button" className="btn btn-primary" onClick={openCreateModal}>
            <Plus size={16} /> Tạo phiếu xuất kho
          </button>
        </div>
      </div>

      {/* Danh sách các phiếu xuất kho */}
      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '3rem' }}>
          <LoadingSpinner size={28} />
        </div>
      ) : vouchers.length === 0 ? (
        <div className="glass-card" style={{ padding: '2.5rem' }}>
          <EmptyState
            icon={<ClipboardMinus size={48} />}
            title="Chưa có phiếu xuất kho nào"
            description="Bấm 'Tạo phiếu xuất kho' để nhập các nguyên vật liệu đã bóc / đã dùng trong ca hôm nay."
            action={
              <button type="button" className="btn btn-primary" onClick={openCreateModal}>
                <Plus size={16} /> Tạo phiếu xuất kho ngay
              </button>
            }
          />
        </div>
      ) : (
        <div className="glass-card" style={{ overflow: 'hidden' }}>
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th style={{ width: 105 }}>Mã phiếu</th>
                  <th style={{ width: 110 }}>Ngày xuất</th>
                  <th>Các đồ đã bóc / đã dùng</th>
                  <th style={{ width: 130 }}>Người lập</th>
                  <th style={{ width: 150 }}>Ghi chú</th>
                  <th style={{ width: 145, textAlign: 'right' }}>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {vouchers.map((v) => (
                  <tr key={v.id}>
                    <td style={{ fontWeight: 700, color: 'var(--color-coffee-700)', verticalAlign: 'top' }}>
                      {v.code}
                    </td>
                    <td style={{ fontSize: '0.85rem', fontWeight: 600, verticalAlign: 'top', whiteSpace: 'nowrap' }}>
                      {formatDateVn(v.usage_date)}
                    </td>
                    <td style={{ verticalAlign: 'top' }}>
                      <div style={{ display: 'flex', gap: '0.3rem', flexWrap: 'wrap' }}>
                        {v.items.map((it) => (
                          <span key={it.id} className="badge badge-coffee">
                            {it.material_name}: {formatQty(it.used_qty)} {it.used_unit}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td style={{ fontSize: '0.84rem', verticalAlign: 'top' }}>
                      {v.created_by_name || 'Nhân viên'}
                    </td>
                    <td style={{ fontSize: '0.82rem', color: 'var(--color-text-muted)', verticalAlign: 'top' }}>
                      {v.note || '—'}
                    </td>
                    <td style={{ textAlign: 'right', verticalAlign: 'top' }}>
                      <div style={{ display: 'inline-flex', gap: '0.35rem' }}>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => openEditModal(v)}
                          title="Sửa phiếu này"
                        >
                          <Edit2 size={13} /> Sửa
                        </button>
                        {isManager && (
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            style={{ color: 'var(--color-danger)' }}
                            onClick={() => setConfirmDeleteVoucher(v)}
                            title="Xóa phiếu & hoàn lại tồn kho"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal Tạo / Sửa Phiếu xuất kho */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        wide
        contentStyle={{ maxWidth: '58rem' }}
        title={editingVoucher ? `Sửa phiếu xuất kho: ${editingVoucher.code}` : 'Tạo phiếu xuất kho cuối ca'}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {/* Phần đầu phiếu: Ngày (auto hôm nay, có thể sửa) + Ghi chú */}
          <div style={{ display: 'grid', gridTemplateColumns: '180px 1fr', gap: '0.75rem', padding: '0.75rem', background: '#f8fafc', borderRadius: 'var(--radius-md)', border: '1px solid var(--color-border-light)' }}>
            <div>
              <label className="input-label" style={{ fontSize: '0.8rem' }}>
                Ngày xuất (mặc định hôm nay)
              </label>
              <input
                type="date"
                className="input"
                value={voucherDate}
                onChange={(e) => setVoucherDate(e.target.value)}
                style={{ fontWeight: 600 }}
              />
            </div>
            <div>
              <label className="input-label" style={{ fontSize: '0.8rem' }}>
                Ghi chú phiếu (VD: Ca sáng, Ca tối, Đồ đã bóc...)
              </label>
              <input
                className="input"
                value={voucherNote}
                onChange={(e) => setVoucherNote(e.target.value)}
                placeholder="Nhập ghi chú nếu có..."
              />
            </div>
          </div>

          {/* Phần dưới: Nhập tên + số lượng */}
          <div style={{ border: '1px solid var(--color-border)', borderRadius: 'var(--radius-lg)', overflow: 'visible' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th style={{ width: 40, textAlign: 'center' }}>#</th>
                  <th style={{ minWidth: 230 }}>Tên nguyên vật liệu</th>
                  <th style={{ width: 120, textAlign: 'right' }}>Tồn hiện tại</th>
                  <th style={{ width: 135 }}>Đơn vị</th>
                  <th style={{ width: 115, textAlign: 'right' }}>Số lượng</th>
                  <th style={{ width: 44 }}></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row, idx) => {
                  const mat = row.material_id ? matMap.get(row.material_id) : undefined
                  const hasPurchase = Boolean(mat && mat.purchase_unit && mat.conversion_factor > 1)
                  const factor = mat && row.use_purchase_unit ? (mat.conversion_factor || 1) : 1
                  const usedNum = Number(row.used_qty) || 0
                  const baseDeduct = Math.round(usedNum * factor * 1000) / 1000

                  return (
                    <tr key={row.id}>
                      <td style={{ textAlign: 'center', color: 'var(--color-text-muted)', fontWeight: 600 }}>
                        {idx + 1}
                      </td>
                      <td style={{ overflow: 'visible' }}>
                        <UsageMaterialPicker
                          row={row}
                          materials={materials}
                          onSelect={(m) => handleSelectMaterial(row.id, m)}
                        />
                      </td>
                      <td style={{ textAlign: 'right', fontSize: '0.84rem', color: 'var(--color-text-secondary)' }}>
                        {mat ? `${formatQty(mat.current_stock)} ${mat.unit}` : '—'}
                      </td>
                      <td>
                        {mat ? (
                          hasPurchase ? (
                            <select
                              className="select"
                              value={row.use_purchase_unit ? 'PURCHASE' : 'BASE'}
                              onChange={(e) => updateRow(row.id, { use_purchase_unit: e.target.value === 'PURCHASE' })}
                              style={{ padding: '0.3rem 0.4rem', fontSize: '0.8rem', height: '34px' }}
                            >
                              <option value="PURCHASE">{mat.purchase_unit}</option>
                              <option value="BASE">{mat.unit}</option>
                            </select>
                          ) : (
                            <span style={{ fontSize: '0.84rem', fontWeight: 600 }}>{mat.unit}</span>
                          )
                        ) : (
                          <span style={{ color: 'var(--color-text-muted)' }}>—</span>
                        )}
                      </td>
                      <td>
                        <input
                          type="number"
                          step="any"
                          min="0"
                          className="input"
                          placeholder="0"
                          value={row.used_qty}
                          onChange={(e) => updateRow(row.id, { used_qty: e.target.value })}
                          style={{ padding: '0.35rem 0.5rem', fontSize: '0.88rem', height: '34px', textAlign: 'right', fontWeight: 700 }}
                        />
                        {usedNum > 0 && mat && factor !== 1 && (
                          <div style={{ fontSize: '0.68rem', color: 'var(--color-danger)', textAlign: 'right', marginTop: '2px' }}>
                            trừ {formatQty(baseDeduct)} {mat.unit}
                          </div>
                        )}
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          style={{ color: 'var(--color-danger)', padding: '0.25rem' }}
                          onClick={() => removeRow(row.id)}
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={addRow}>
              <Plus size={14} /> + Thêm dòng
            </button>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>
                Hủy
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={saving || validRows.length === 0}
                onClick={handleSaveVoucher}
              >
                <CheckCircle2 size={16} />
                {saving
                  ? 'Đang lưu...'
                  : editingVoucher
                  ? `Cập nhật phiếu (${validRows.length} món)`
                  : `Lưu phiếu & Trừ tồn (${validRows.length} món)`}
              </button>
            </div>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDeleteVoucher)}
        onCancel={() => setConfirmDeleteVoucher(null)}
        onConfirm={handleDeleteVoucher}
        title="Xóa phiếu xuất kho"
        message={`Bạn chắc chắn muốn xóa phiếu "${confirmDeleteVoucher?.code}"? Toàn bộ số lượng đã trừ của phiếu này sẽ được cộng trả lại tồn kho.`}
        confirmText="Xóa & Trả lại kho"
        danger
      />
    </div>
  )
}
