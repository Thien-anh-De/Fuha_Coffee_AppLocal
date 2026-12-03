import { useState, useMemo, useRef, useEffect, useCallback } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { materialService } from '@/services/materialService'
import { Modal, ConfirmDialog, LoadingSpinner, EmptyState } from '@/components/ui'
import { formatCurrency, matchSearchWithAcronym, getAcronym } from '@/utils/helpers'
import { formatQty } from '@/pages/materials/materialFormatters'
import type { Material, MeasurementUnit, ImportVoucher } from '@/types'
import { Plus, Trash2, ClipboardPaste, Search, CheckCircle2, Sparkles, Edit2, Calendar, FilePlus2 } from 'lucide-react'

interface ImportRowDraft {
  id: string
  material_id: string
  material_name: string
  is_new: boolean
  unit: string
  purchase_unit: string
  conversion_factor: string
  use_purchase_unit: boolean
  input_qty: string
  unit_price: string
  total_cost: string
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

function createEmptyRow(): ImportRowDraft {
  return {
    id: Math.random().toString(36).slice(2, 9),
    material_id: '',
    material_name: '',
    is_new: false,
    unit: 'g',
    purchase_unit: 'gói',
    conversion_factor: '1',
    use_purchase_unit: true,
    input_qty: '',
    unit_price: '',
    total_cost: '',
    note: '',
  }
}

function parseVnNumber(str: string): number {
  if (!str) return 0
  let s = str.replace(/[₫đĐvndVNĐ\s]/g, '').trim()
  if (!s) return 0
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) {
    s = s.replace(/\./g, '').replace(',', '.')
  } else if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) {
    s = s.replace(/,/g, '')
  } else {
    s = s.replace(',', '.')
  }
  const n = Number(s)
  return Number.isFinite(n) ? n : 0
}

function parseExcelDate(str: string, fallbackDate: string): string {
  const s = str.trim()
  const dmy = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/)
  if (dmy) {
    return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`
  }
  const ymd = s.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})$/)
  if (ymd) {
    return `${ymd[1]}-${ymd[2].padStart(2, '0')}-${ymd[3].padStart(2, '0')}`
  }
  return fallbackDate
}

function MaterialCellCombo({
  row,
  materials,
  onSelectExisting,
  onSetNewName,
}: {
  row: ImportRowDraft
  materials: Material[]
  onSelectExisting: (m: Material) => void
  onSetNewName: (name: string) => void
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
    if (!query.trim()) return rawMats.slice(0, 30)
    return rawMats.filter((m) => matchSearchWithAcronym(m.name, query)).slice(0, 30)
  }, [materials, query])

  const exactMatch = materials.some(
    (m) => m.name.trim().toLowerCase() === query.trim().toLowerCase()
  )

  return (
    <div ref={wrapRef} style={{ position: 'relative', minWidth: 210 }}>
      <div style={{ position: 'relative' }}>
        <input
          className="input"
          value={query}
          placeholder="Chọn hoặc gõ tên NVL (hỗ trợ viết tắt)..."
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            const val = e.target.value
            setQuery(val)
            setOpen(true)
            setHi(0)
            onSetNewName(val)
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
                onSelectExisting(matches[hi])
                setOpen(false)
              } else if (query.trim()) {
                onSetNewName(query.trim())
                setOpen(false)
              }
            } else if (e.key === 'Escape') {
              setOpen(false)
            }
          }}
          style={{
            padding: '0.35rem 0.55rem',
            paddingRight: row.is_new && row.material_name.trim() ? '3.1rem' : '1.7rem',
            fontSize: '0.84rem',
            height: '34px',
            fontWeight: row.material_id ? 600 : 500,
          }}
        />
        {row.is_new && row.material_name.trim() ? (
          <span
            style={{
              position: 'absolute',
              right: '0.35rem',
              top: '50%',
              transform: 'translateY(-50%)',
              fontSize: '0.65rem',
              fontWeight: 700,
              background: '#fef3c7',
              color: '#b45309',
              padding: '0.1rem 0.35rem',
              borderRadius: '4px',
            }}
          >
            Mới
          </span>
        ) : (
          <Search
            size={13}
            style={{
              position: 'absolute',
              right: '0.5rem',
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--color-text-muted)',
              pointerEvents: 'none',
            }}
          />
        )}
      </div>

      {open && (
        <div
          style={{
            position: 'absolute',
            top: 'calc(100% + 2px)',
            left: 0,
            zIndex: 90,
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
          {matches.map((m, idx) => (
            <div
              key={m.id}
              onMouseDown={(e) => {
                e.preventDefault()
                onSelectExisting(m)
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
                <div style={{ fontWeight: 600, color: 'var(--color-text-primary)' }}>{m.name}</div>
                <div style={{ fontSize: '0.72rem', color: 'var(--color-text-muted)' }}>
                  ĐVT nhập: <strong>{m.purchase_unit || m.unit}</strong>
                  {m.conversion_factor > 1 && m.purchase_unit ? ` (1 ${m.purchase_unit} = ${formatQty(m.conversion_factor)} ${m.unit})` : ''}
                </div>
              </div>
              <span style={{ fontSize: '0.7rem', color: '#64748b', background: '#f1f5f9', padding: '0.05rem 0.3rem', borderRadius: '3px' }}>
                {getAcronym(m.name)}
              </span>
            </div>
          ))}

          {query.trim() && !exactMatch && (
            <div
              onMouseDown={(e) => {
                e.preventDefault()
                onSetNewName(query.trim())
                setOpen(false)
              }}
              style={{
                padding: '0.55rem 0.65rem',
                cursor: 'pointer',
                background: '#fffbeb',
                color: '#92400e',
                fontSize: '0.82rem',
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                gap: '0.35rem',
              }}
            >
              <Sparkles size={14} />
              Tạo mới nguyên liệu "{query.trim()}"
            </div>
          )}
        </div>
      )}
    </div>
  )
}

interface Props {
  materials: Material[]
  units: MeasurementUnit[]
  refreshTrigger: number
  preselectedMaterialId?: string | null
  onClearPreselect?: () => void
  onSaved: () => void
  onSuccess: (msg: string) => void
  onError: (msg: string) => void
}

export function InventoryImportTab({
  materials,
  units,
  refreshTrigger,
  preselectedMaterialId,
  onClearPreselect,
  onSaved,
  onSuccess,
  onError,
}: Props) {
  const { user } = useAuth()
  const [vouchers, setVouchers] = useState<ImportVoucher[]>([])
  const [loading, setLoading] = useState(true)
  const [filterDate, setFilterDate] = useState('')

  // Modal Tạo / Sửa Phiếu nhập hàng
  const [modalOpen, setModalOpen] = useState(false)
  const [editingVoucher, setEditingVoucher] = useState<ImportVoucher | null>(null)
  const [voucherDate, setVoucherDate] = useState(getTodayYmd)
  const [voucherNote, setVoucherNote] = useState('')
  const [rows, setRows] = useState<ImportRowDraft[]>([])
  const [saving, setSaving] = useState(false)

  // Modal Paste Excel
  const [showPasteModal, setShowPasteModal] = useState(false)
  const [pasteText, setPasteText] = useState('')
  const [confirmDelete, setConfirmDelete] = useState<ImportVoucher | null>(null)

  const loadVouchers = useCallback(async () => {
    setLoading(true)
    try {
      const list = await materialService.getImportVouchers(
        filterDate ? { from: filterDate, to: filterDate } : {}
      )
      setVouchers(list)
    } catch {
      onError('Không thể tải danh sách phiếu nhập hàng')
    } finally {
      setLoading(false)
    }
  }, [filterDate, onError])

  useEffect(() => {
    loadVouchers()
  }, [loadVouchers, refreshTrigger])

  useEffect(() => {
    if (!preselectedMaterialId) return
    const mat = materials.find((m) => m.id === preselectedMaterialId)
    if (!mat) return
    setEditingVoucher(null)
    setVoucherDate(getTodayYmd())
    setVoucherNote('')
    setRows([
      {
        ...createEmptyRow(),
        material_id: mat.id,
        material_name: mat.name,
        is_new: false,
        unit: mat.unit,
        purchase_unit: mat.purchase_unit || mat.unit,
        conversion_factor: String(mat.conversion_factor || 1),
        use_purchase_unit: true,
      },
    ])
    setModalOpen(true)
    onClearPreselect?.()
  }, [preselectedMaterialId, materials, onClearPreselect])

  const unitNames = useMemo(() => {
    const base = ['g', 'gram', 'ml', 'kg', 'lít', 'thùng', 'gói', 'hộp', 'lon', 'chai', 'túi', 'tép', 'cái', 'viên', 'cuộn', 'cây', 'bịch']
    const fromDb = units.map((u) => u.name)
    return Array.from(new Set([...base, ...fromDb]))
  }, [units])

  const openCreateModal = () => {
    setEditingVoucher(null)
    setVoucherDate(getTodayYmd())
    setVoucherNote('')
    setRows([createEmptyRow(), createEmptyRow(), createEmptyRow()])
    setModalOpen(true)
  }

  const openEditModal = (v: ImportVoucher) => {
    setEditingVoucher(v)
    setVoucherDate(v.import_date || getTodayYmd())
    setVoucherNote(v.note || '')
    setRows(
      v.items.length > 0
        ? v.items.map((it) => {
            const mat = materials.find((m) => m.id === it.material_id)
            const baseUnit = mat?.unit || it.base_unit
            return {
              id: Math.random().toString(36).slice(2, 9),
              material_id: it.material_id,
              material_name: it.material_name,
              is_new: false,
              unit: baseUnit,
              purchase_unit: it.import_unit || mat?.purchase_unit || baseUnit,
              conversion_factor: String(it.factor || mat?.conversion_factor || 1),
              use_purchase_unit: it.import_unit !== baseUnit || it.factor !== 1,
              input_qty: String(it.input_qty),
              unit_price: it.unit_price > 0 ? String(it.unit_price) : '',
              total_cost: it.total_cost > 0 ? String(it.total_cost) : '',
              note: it.note || '',
            }
          })
        : [createEmptyRow()]
    )
    setModalOpen(true)
  }

  const addRow = () => setRows((prev) => [...prev, createEmptyRow()])

  const removeRow = (id: string) => {
    setRows((prev) => (prev.length <= 1 ? [createEmptyRow()] : prev.filter((r) => r.id !== id)))
  }

  const updateRow = (id: string, patch: Partial<ImportRowDraft>) => {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)))
  }

  const handleSelectExisting = (id: string, m: Material) => {
    updateRow(id, {
      material_id: m.id,
      material_name: m.name,
      is_new: false,
      unit: m.unit,
      purchase_unit: m.purchase_unit || m.unit,
      conversion_factor: String(m.conversion_factor || 1),
      use_purchase_unit: true,
    })
  }

  const handleSetNewName = (id: string, name: string) => {
    const existing = materials.find((m) => m.name.trim().toLowerCase() === name.trim().toLowerCase())
    if (existing) {
      handleSelectExisting(id, existing)
      return
    }
    updateRow(id, {
      material_id: '',
      material_name: name,
      is_new: Boolean(name.trim()),
    })
  }

  const handleQtyChange = (id: string, nextQtyStr: string, curPriceStr: string, curTotalStr: string) => {
    const q = parseVnNumber(nextQtyStr)
    const p = Number(curPriceStr.replace(/\D/g, '')) || 0
    const t = Number(curTotalStr.replace(/\D/g, '')) || 0
    if (p > 0) {
      const tot = q > 0 ? String(Math.round(q * p)) : ''
      updateRow(id, { input_qty: nextQtyStr, total_cost: tot })
    } else if (t > 0) {
      const calcPrice = q > 0 ? String(Math.round(t / q)) : ''
      updateRow(id, { input_qty: nextQtyStr, unit_price: calcPrice })
    } else {
      updateRow(id, { input_qty: nextQtyStr })
    }
  }

  const handlePriceChange = (id: string, nextPriceStr: string, curQtyStr: string) => {
    const cleanPrice = nextPriceStr.replace(/\D/g, '')
    const q = parseVnNumber(curQtyStr)
    const p = cleanPrice ? Number(cleanPrice) : 0
    const tot = q > 0 && p > 0 ? String(Math.round(q * p)) : ''
    updateRow(id, { unit_price: cleanPrice, total_cost: tot })
  }

  const handleTotalCostChange = (id: string, nextTotalStr: string, curQtyStr: string) => {
    const cleanTotal = nextTotalStr.replace(/\D/g, '')
    const q = parseVnNumber(curQtyStr)
    const t = cleanTotal ? Number(cleanTotal) : 0
    const p = q > 0 && t > 0 ? String(Math.round(t / q)) : ''
    updateRow(id, { total_cost: cleanTotal, unit_price: p })
  }

  const handleParseExcelPaste = () => {
    if (!pasteText.trim()) {
      onError('Vui lòng dán dữ liệu từ Excel trước')
      return
    }
    const lines = pasteText
      .split(/\r?\n/)
      .map((l) => l.trimEnd())
      .filter((l) => l.trim().length > 0)

    const parsedRows: ImportRowDraft[] = []
    let detectedDate = voucherDate

    for (const line of lines) {
      const cols = line.split('\t').map((c) => c.trim())
      if (cols.length < 2) continue
      if (/ngày nhập|tên nguyên/i.test(cols[0] + ' ' + cols[1])) continue

      let nameIdx = 0
      if (/^\d{1,4}[\/\-]\d{1,2}[\/\-]\d{2,4}$/.test(cols[0])) {
        detectedDate = parseExcelDate(cols[0], detectedDate)
        nameIdx = 1
      }

      const rawName = cols[nameIdx] || ''
      if (!rawName) continue

      const rest = cols.slice(nameIdx + 1)
      const numericVals: number[] = []
      let note = ''
      for (let i = 0; i < rest.length; i++) {
        const valStr = rest[i]
        if (!valStr) continue
        const num = parseVnNumber(valStr)
        if (num > 0 || /^0([.,]0+)?$/.test(valStr)) {
          numericVals.push(num)
        } else if (i >= rest.length - 1 && numericVals.length >= 2) {
          note = valStr
        }
      }

      const qty = numericVals[0] || 1
      const price = numericVals[1] || 0
      const total = numericVals[2] || Math.round(qty * price)
      const matched = materials.find((m) => m.name.trim().toLowerCase() === rawName.toLowerCase())

      parsedRows.push({
        id: Math.random().toString(36).slice(2, 9),
        material_id: matched ? matched.id : '',
        material_name: matched ? matched.name : rawName,
        is_new: !matched,
        unit: matched ? matched.unit : 'g',
        purchase_unit: matched ? matched.purchase_unit || matched.unit : 'gói',
        conversion_factor: matched ? String(matched.conversion_factor || 1) : '1',
        use_purchase_unit: true,
        input_qty: String(qty),
        unit_price: price > 0 ? String(Math.round(price)) : '',
        total_cost: total > 0 ? String(Math.round(total)) : '',
        note,
      })
    }

    if (parsedRows.length === 0) {
      onError('Không đọc được dòng dữ liệu hợp lệ nào.')
      return
    }

    setVoucherDate(detectedDate)
    setRows(parsedRows)
    setShowPasteModal(false)
    setPasteText('')
    onSuccess(`Đã nạp ${parsedRows.length} dòng từ Excel vào phiếu`)
  }

  const validRows = rows.filter((r) => (r.material_id || r.material_name.trim()) && parseVnNumber(r.input_qty) > 0)
  const grandTotal = rows.reduce((s, r) => s + parseVnNumber(r.total_cost), 0)

  const handleSaveVoucher = async () => {
    if (validRows.length === 0) {
      onError('Vui lòng nhập ít nhất 1 dòng có Tên nguyên vật liệu và Số lượng > 0')
      return
    }
    setSaving(true)
    try {
      const payload = {
        user_id: user?.id,
        import_date: voucherDate || getTodayYmd(),
        note: voucherNote.trim() || undefined,
        items: validRows.map((r) => ({
          material_id: r.material_id || undefined,
          material_name: r.material_name.trim(),
          unit: r.unit,
          purchase_unit: r.purchase_unit,
          conversion_factor: Number(r.conversion_factor) || 1,
          use_purchase_unit: r.use_purchase_unit,
          input_qty: parseVnNumber(r.input_qty),
          unit_price: parseVnNumber(r.unit_price),
          total_cost: parseVnNumber(r.total_cost),
          note: r.note.trim() || undefined,
        })),
      }
      if (editingVoucher) {
        await materialService.updateImportVoucher(editingVoucher.id, payload)
        onSuccess(`Đã cập nhật phiếu ${editingVoucher.code} (${formatCurrency(grandTotal)})`)
      } else {
        const created = await materialService.createImportVoucher(payload)
        onSuccess(`Đã lưu phiếu nhập ${created.code} (${formatCurrency(created.total_amount)})`)
      }
      setModalOpen(false)
      loadVouchers()
      onSaved()
    } catch (err: unknown) {
      onError(err instanceof Error ? err.message : 'Lỗi khi lưu phiếu nhập hàng')
    } finally {
      setSaving(false)
    }
  }

  const handleDeleteVoucher = async () => {
    if (!confirmDelete) return
    try {
      await materialService.deleteImportVoucher(confirmDelete.id)
      onSuccess(`Đã xóa phiếu ${confirmDelete.code} và trừ lại tồn kho`)
      setConfirmDelete(null)
      loadVouchers()
      onSaved()
    } catch (err: unknown) {
      onError(err instanceof Error ? err.message : 'Không thể xóa phiếu nhập')
      setConfirmDelete(null)
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      {/* Thanh công cụ danh sách phiếu nhập hàng */}
      <div className="glass-card" style={{ padding: '0.875rem 1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div>
          <div style={{ fontWeight: 700, fontSize: '1rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <FilePlus2 size={18} color="var(--color-coffee-600)" />
            Danh sách Phiếu nhập hàng ({vouchers.length})
          </div>
          <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)', marginTop: '0.15rem' }}>
            Mỗi lần nhập hàng tạo thành 1 phiếu, tự động quy đổi sang đơn vị pha chế (g/ml) để cộng vào tồn kho.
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
            />
            {filterDate && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setFilterDate('')}>
                Tất cả
              </button>
            )}
          </div>
          <button type="button" className="btn btn-primary" onClick={openCreateModal}>
            <Plus size={16} /> Tạo phiếu nhập hàng
          </button>
        </div>
      </div>

      {/* Danh sách phiếu nhập */}
      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '3rem' }}>
          <LoadingSpinner size={28} />
        </div>
      ) : vouchers.length === 0 ? (
        <div className="glass-card" style={{ padding: '2.5rem' }}>
          <EmptyState
            icon={<FilePlus2 size={48} />}
            title="Chưa có phiếu nhập hàng nào"
            description="Bấm 'Tạo phiếu nhập hàng' để nhập nguyên vật liệu theo bảng giống Excel (có hỗ trợ dán nhanh từ Excel)."
            action={
              <button type="button" className="btn btn-primary" onClick={openCreateModal}>
                <Plus size={16} /> Tạo phiếu nhập hàng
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
                  <th style={{ width: 110 }}>Ngày nhập</th>
                  <th>Các mặt hàng đã nhập</th>
                  <th style={{ width: 135, textAlign: 'right' }}>Tổng tiền</th>
                  <th style={{ width: 130 }}>Ghi chú</th>
                  <th style={{ width: 140, textAlign: 'right' }}>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {vouchers.map((v) => (
                  <tr key={v.id}>
                    <td style={{ fontWeight: 700, color: 'var(--color-coffee-700)', verticalAlign: 'top' }}>
                      {v.code}
                    </td>
                    <td style={{ fontSize: '0.85rem', fontWeight: 600, verticalAlign: 'top', whiteSpace: 'nowrap' }}>
                      {formatDateVn(v.import_date)}
                    </td>
                    <td style={{ verticalAlign: 'top' }}>
                      <div style={{ display: 'flex', gap: '0.3rem', flexWrap: 'wrap' }}>
                        {v.items.map((it) => (
                          <span key={it.id} className="badge badge-coffee">
                            {it.material_name}: {formatQty(it.input_qty)} {it.import_unit}
                            {it.factor !== 1 ? ` (+${formatQty(it.base_qty)} ${it.base_unit})` : ''}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td style={{ textAlign: 'right', fontWeight: 700, color: 'var(--color-coffee-700)', verticalAlign: 'top' }}>
                      {formatCurrency(v.total_amount)}
                    </td>
                    <td style={{ fontSize: '0.82rem', color: 'var(--color-text-muted)', verticalAlign: 'top' }}>
                      {v.note || '—'}
                    </td>
                    <td style={{ textAlign: 'right', verticalAlign: 'top' }}>
                      <div style={{ display: 'inline-flex', gap: '0.35rem' }}>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => openEditModal(v)}>
                          <Edit2 size={13} /> Sửa
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          style={{ color: 'var(--color-danger)' }}
                          onClick={() => setConfirmDelete(v)}
                          title="Xóa phiếu & trừ lại tồn kho"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal Tạo / Sửa Phiếu nhập hàng */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        wide
        contentStyle={{ maxWidth: '68rem' }}
        title={editingVoucher ? `Sửa phiếu nhập hàng: ${editingVoucher.code}` : 'Tạo phiếu nhập hàng mới'}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.875rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '0.75rem', padding: '0.75rem', background: '#f8fafc', borderRadius: 'var(--radius-md)', border: '1px solid var(--color-border-light)' }}>
            <div style={{ display: 'flex', gap: '0.75rem', flex: 1, flexWrap: 'wrap' }}>
              <div style={{ width: 170 }}>
                <label className="input-label" style={{ fontSize: '0.8rem' }}>Ngày nhập (mặc định hôm nay)</label>
                <input type="date" className="input" value={voucherDate} onChange={(e) => setVoucherDate(e.target.value)} style={{ fontWeight: 600 }} />
              </div>
              <div style={{ flex: 1, minWidth: 200 }}>
                <label className="input-label" style={{ fontSize: '0.8rem' }}>Ghi chú phiếu (VD: Nhà cung cấp, Đợt nhập...)</label>
                <input className="input" value={voucherNote} onChange={(e) => setVoucherNote(e.target.value)} placeholder="Nhập ghi chú phiếu nếu có..." />
              </div>
            </div>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowPasteModal(true)}>
              <ClipboardPaste size={14} /> Dán nhanh từ Excel
            </button>
          </div>

          <div style={{ border: '1px solid var(--color-border)', borderRadius: 'var(--radius-lg)', overflow: 'visible' }}>
            <div style={{ overflowX: 'auto', overflowY: 'visible' }}>
              <table className="data-table" style={{ minWidth: 780 }}>
                <thead>
                  <tr>
                    <th style={{ width: 38, textAlign: 'center' }}>#</th>
                    <th style={{ minWidth: 220 }}>Tên nguyên vật liệu</th>
                    <th style={{ width: 110 }}>Đơn vị nhập</th>
                    <th style={{ width: 95, textAlign: 'right' }}>SL nhập</th>
                    <th style={{ width: 120, textAlign: 'right' }}>Đơn giá (đ)</th>
                    <th style={{ width: 130, textAlign: 'right' }}>Thành tiền (đ)</th>
                    <th style={{ minWidth: 110 }}>Ghi chú</th>
                    <th style={{ width: 40 }}></th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, idx) => {
                    const conv = Math.max(0.0001, Number(row.conversion_factor) || 1)
                    const qtyNum = parseVnNumber(row.input_qty)
                    const baseConverted = row.use_purchase_unit ? roundNum(qtyNum * conv) : qtyNum
                    return (
                      <tr key={row.id}>
                        <td style={{ textAlign: 'center', color: 'var(--color-text-muted)', fontWeight: 600 }}>{idx + 1}</td>
                        <td style={{ overflow: 'visible' }}>
                          <MaterialCellCombo
                            row={row}
                            materials={materials}
                            onSelectExisting={(m) => handleSelectExisting(row.id, m)}
                            onSetNewName={(name) => handleSetNewName(row.id, name)}
                          />
                        </td>
                        <td>
                          {row.is_new ? (
                            <select
                              className="select"
                              value={row.unit}
                              onChange={(e) => {
                                const val = e.target.value
                                updateRow(row.id, { purchase_unit: val, unit: val, conversion_factor: '1', use_purchase_unit: false })
                              }}
                              style={{ padding: '0.3rem 0.45rem', fontSize: '0.82rem', height: '34px', width: '100%' }}
                            >
                              {unitNames.map((u) => <option key={u} value={u}>{u}</option>)}
                            </select>
                          ) : row.purchase_unit && row.purchase_unit !== row.unit ? (
                            <select
                              className="select"
                              value={row.use_purchase_unit ? 'PURCHASE' : 'BASE'}
                              onChange={(e) => {
                                updateRow(row.id, { use_purchase_unit: e.target.value === 'PURCHASE' })
                              }}
                              style={{ padding: '0.3rem 0.45rem', fontSize: '0.82rem', height: '34px', width: '100%' }}
                            >
                              <option value="PURCHASE">{row.purchase_unit}</option>
                              <option value="BASE">{row.unit}</option>
                            </select>
                          ) : (
                            <div style={{ padding: '0.3rem 0.45rem', fontSize: '0.84rem', fontWeight: 600 }}>
                              {row.unit}
                            </div>
                          )}
                          {qtyNum > 0 && row.use_purchase_unit && conv !== 1 && (
                            <div style={{ fontSize: '0.68rem', color: 'var(--color-coffee-700)', marginTop: '2px', whiteSpace: 'nowrap' }}>
                              (+{formatQty(baseConverted)} {row.unit})
                            </div>
                          )}
                        </td>
                        <td>
                          <input
                            type="text"
                            inputMode="decimal"
                            className="input"
                            placeholder="0"
                            value={row.input_qty}
                            onChange={(e) => handleQtyChange(row.id, e.target.value, row.unit_price, row.total_cost)}
                            style={{ padding: '0.35rem 0.5rem', fontSize: '0.86rem', height: '34px', textAlign: 'right', fontWeight: 700 }}
                          />
                        </td>
                        <td>
                          <input
                            type="text"
                            inputMode="numeric"
                            className="input"
                            placeholder="0"
                            value={row.unit_price ? Number(row.unit_price.replace(/\D/g, '')).toLocaleString('en-US') : ''}
                            onChange={(e) => handlePriceChange(row.id, e.target.value, row.input_qty)}
                            style={{ padding: '0.35rem 0.5rem', fontSize: '0.85rem', height: '34px', textAlign: 'right' }}
                          />
                        </td>
                        <td>
                          <input
                            type="text"
                            inputMode="numeric"
                            className="input"
                            placeholder="0"
                            value={row.total_cost ? Number(row.total_cost.replace(/\D/g, '')).toLocaleString('en-US') : ''}
                            onChange={(e) => handleTotalCostChange(row.id, e.target.value, row.input_qty)}
                            style={{ padding: '0.35rem 0.5rem', fontSize: '0.86rem', height: '34px', textAlign: 'right', fontWeight: 700, color: 'var(--color-coffee-700)' }}
                          />
                        </td>
                        <td>
                          <input
                            className="input"
                            placeholder="Ghi chú..."
                            value={row.note}
                            onChange={(e) => updateRow(row.id, { note: e.target.value })}
                            style={{ padding: '0.35rem 0.5rem', fontSize: '0.82rem', height: '34px' }}
                          />
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <button type="button" className="btn btn-ghost btn-sm" style={{ color: 'var(--color-danger)', padding: '0.25rem' }} onClick={() => removeRow(row.id)}>
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
                <tfoot>
                  <tr style={{ background: '#fdf8f0', fontWeight: 800 }}>
                    <td colSpan={5} style={{ textAlign: 'right', padding: '0.65rem 0.75rem', fontSize: '0.9rem' }}>
                      TỔNG TIỀN PHIẾU NHẬP ({validRows.length} món):
                    </td>
                    <td style={{ textAlign: 'right', padding: '0.65rem 0.75rem', fontSize: '1rem', color: 'var(--color-coffee-700)' }}>
                      {formatCurrency(grandTotal)}
                    </td>
                    <td colSpan={2}></td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={addRow}>
              <Plus size={14} /> + Thêm dòng
            </button>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>Hủy</button>
              <button type="button" className="btn btn-primary" disabled={saving || validRows.length === 0} onClick={handleSaveVoucher}>
                <CheckCircle2 size={16} />
                {saving ? 'Đang lưu...' : editingVoucher ? `Cập nhật phiếu (${formatCurrency(grandTotal)})` : `Lưu phiếu nhập (${formatCurrency(grandTotal)})`}
              </button>
            </div>
          </div>
        </div>
      </Modal>

      {/* Modal Dán nhanh từ Excel */}
      <Modal open={showPasteModal} onClose={() => setShowPasteModal(false)} wide title="Dán dữ liệu từ Excel vào phiếu nhập">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.875rem' }}>
          <div style={{ fontSize: '0.84rem', color: 'var(--color-text-secondary)', background: '#f8fafc', padding: '0.75rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--color-border-light)' }}>
            Copy các dòng từ file Excel của quán (bôi đen từ cột <strong>Ngày nhập</strong> hoặc <strong>Tên nguyên vật liệu</strong> đến hết <strong>Thành tiền / Ghi chú</strong>, nhấn <code>Ctrl + C</code>), rồi nhấn <code>Ctrl + V</code> vào ô dưới:
          </div>
          <textarea
            className="input"
            rows={8}
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            placeholder={`02/11/2026\tcafe lets Việt trắng\t15\t104.760 đ\t1.571.400 đ`}
            style={{ fontFamily: 'monospace', fontSize: '0.8rem', whiteSpace: 'pre' }}
            autoFocus
          />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
            <button type="button" className="btn btn-secondary" onClick={() => setShowPasteModal(false)}>Đóng</button>
            <button type="button" className="btn btn-primary" onClick={handleParseExcelPaste}>
              <ClipboardPaste size={15} /> Nạp vào phiếu nhập
            </button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={handleDeleteVoucher}
        title="Xóa phiếu nhập hàng"
        message={`Bạn chắc chắn muốn xóa phiếu "${confirmDelete?.code}" (${formatCurrency(confirmDelete?.total_amount || 0)})? Toàn bộ số lượng đã cộng của phiếu này sẽ bị trừ lại khỏi tồn kho.`}
        confirmText="Xóa & Trừ lại kho"
        danger
      />
    </div>
  )
}

function roundNum(n: number): number {
  return Math.round((Number(n) || 0) * 1000) / 1000
}
