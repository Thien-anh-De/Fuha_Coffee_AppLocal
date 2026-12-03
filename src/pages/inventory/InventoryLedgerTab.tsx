import { useState, useEffect, useCallback, useMemo } from 'react'
import { materialService } from '@/services/materialService'
import { LoadingSpinner, ConfirmDialog } from '@/components/ui'
import { computeDatePreset, formatCurrency, matchSearchWithAcronym, type ReportTimePreset } from '@/utils/helpers'
import { exportReportToCsv, exportToPdf } from '@/utils/exportReport'
import { formatQty } from '@/pages/materials/materialFormatters'
import type { StockMovement, MaterialWastageReport } from '@/types'
import { FileSpreadsheet, FileText, RefreshCw, Trash2, Search, X } from 'lucide-react'

interface Props {
  refreshTrigger: number
  onChanged: () => void
  onSuccess: (msg: string) => void
  onError: (msg: string) => void
}

function parseDetailJson(detailJson?: string | null): {
  import_date?: string
  input_qty?: number
  import_unit?: string
  import_unit_price?: number
  total_cost?: number
} | null {
  if (!detailJson) return null
  try {
    return JSON.parse(detailJson)
  } catch {
    return null
  }
}

export function InventoryLedgerTab({ refreshTrigger, onChanged, onSuccess, onError }: Props) {
  const [view, setView] = useState<'IMPORTS' | 'LEDGER'>('IMPORTS')
  const [preset, setPreset] = useState<ReportTimePreset>('thismonth')
  const [dateFrom, setDateFrom] = useState(() => computeDatePreset('thismonth').from)
  const [dateTo, setDateTo] = useState(() => computeDatePreset('thismonth').to)
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)

  const [imports, setImports] = useState<StockMovement[]>([])
  const [ledgerReport, setLedgerReport] = useState<MaterialWastageReport | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<StockMovement | null>(null)

  const loadData = useCallback(async () => {
    if (!dateFrom || !dateTo) return
    setLoading(true)
    try {
      const [movs, report] = await Promise.all([
        materialService.getStockMovements({
          movement_type: 'IMPORT',
          from: dateFrom,
          to: dateTo,
        }),
        materialService.getWastageReport({ from: dateFrom, to: dateTo }),
      ])
      setImports(movs)
      setLedgerReport(report)
    } catch (err: unknown) {
      onError(err instanceof Error ? err.message : 'Không thể tải sổ nhập xuất tồn')
    } finally {
      setLoading(false)
    }
  }, [dateFrom, dateTo, onError])

  useEffect(() => {
    loadData()
  }, [loadData, refreshTrigger])

  const applyPreset = (p: ReportTimePreset) => {
    setPreset(p)
    if (p !== 'custom') {
      const r = computeDatePreset(p)
      setDateFrom(r.from)
      setDateTo(r.to)
    }
  }

  const filteredImports = useMemo(() => {
    return imports.filter((m) => matchSearchWithAcronym(m.material_name, search))
  }, [imports, search])

  const filteredLedger = useMemo(() => {
    if (!ledgerReport) return []
    return ledgerReport.inventory_ledger.filter(
      (r) => r.item_type === 'RAW' && matchSearchWithAcronym(r.material_name, search)
    )
  }, [ledgerReport, search])

  const totalImportMoney = filteredImports.reduce((s, m) => s + (m.total_cost || 0), 0)

  const handleDeleteImport = async () => {
    if (!confirmDelete) return
    try {
      await materialService.deleteStockImport(confirmDelete.id)
      onSuccess(`Đã xóa dòng nhập "${confirmDelete.material_name}" và trừ lại tồn kho`)
      setConfirmDelete(null)
      onChanged()
      loadData()
    } catch (err: unknown) {
      onError(err instanceof Error ? err.message : 'Không thể xóa dòng nhập')
      setConfirmDelete(null)
    }
  }

  const handleExportImportsCsv = () => {
    const headers = ['Ngày nhập', 'Tên nguyên vật liệu', 'SL nhập', 'ĐVT nhập', 'Đơn giá', 'Thành tiền', 'Quy đổi kho', 'Ghi chú']
    const rows = filteredImports.map((m) => {
      const det = parseDetailJson(m.detail_json)
      const dateDisp = det?.import_date || m.created_at.slice(0, 10)
      const inQty = det?.input_qty ?? m.qty_change
      const inUnit = det?.import_unit ?? m.unit
      const uPrice = det?.import_unit_price ?? (inQty > 0 ? Math.round(m.total_cost / inQty) : 0)
      return [
        dateDisp,
        m.material_name,
        inQty,
        inUnit,
        uPrice,
        m.total_cost,
        `${m.qty_change} ${m.unit}`,
        m.note || '',
      ]
    })
    exportReportToCsv(
      `Lich-su-nhap-kho-${dateFrom}-${dateTo}`,
      'LỊCH SỬ NHẬP KHO NGUYÊN VẬT LIỆU',
      `Từ ${dateFrom} đến ${dateTo}`,
      headers,
      rows,
      ['TỔNG CỘNG', '-', '-', '-', '-', totalImportMoney, '-', '-']
    )
    onSuccess('Đã xuất file CSV lịch sử nhập kho')
  }

  const handleExportLedgerPdf = async () => {
    if (!ledgerReport) return
    const headers = ['Nguyên liệu', 'ĐVT', 'Tồn đầu', 'Nhập kỳ', 'Xuất bán', 'Hao hụt', 'Kiểm kê', 'Tồn cuối']
    const rows = filteredLedger.map((r) => [
      r.material_name,
      r.unit,
      formatQty(r.opening_stock),
      formatQty(r.imported_qty),
      formatQty(r.sold_qty),
      formatQty(r.wastage_qty),
      formatQty(r.stocktake_adjust_qty),
      formatQty(r.closing_stock),
    ])
    const res = await exportToPdf(
      `Xuat-Nhap-Ton-${dateFrom}-${dateTo}`,
      'BÁO CÁO XUẤT - NHẬP - TỒN NGUYÊN VẬT LIỆU',
      `Từ ${dateFrom} đến ${dateTo}`,
      headers,
      rows
    )
    if (res.success) onSuccess('Đã xuất PDF Xuất - Nhập - Tồn')
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      {/* Bộ lọc ngày & chuyển chế độ */}
      <div className="glass-card" style={{ padding: '0.875rem 1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div style={{ display: 'flex', gap: '0.375rem', flexWrap: 'wrap', alignItems: 'center' }}>
          {[
            { key: 'today', label: 'Hôm nay' },
            { key: 'last7days', label: '7 ngày' },
            { key: 'thismonth', label: 'Tháng này' },
            { key: 'lastmonth', label: 'Tháng trước' },
          ].map((item) => (
            <button
              key={item.key}
              type="button"
              className={`btn btn-sm ${preset === item.key ? 'btn-primary' : 'btn-ghost'}`}
              onClick={() => applyPreset(item.key as ReportTimePreset)}
            >
              {item.label}
            </button>
          ))}
          <input
            type="date"
            className="input"
            value={dateFrom}
            onChange={(e) => { setPreset('custom'); setDateFrom(e.target.value) }}
            style={{ width: 138, padding: '0.35rem 0.5rem' }}
          />
          <span style={{ color: 'var(--color-text-muted)' }}>→</span>
          <input
            type="date"
            className="input"
            value={dateTo}
            onChange={(e) => { setPreset('custom'); setDateTo(e.target.value) }}
            style={{ width: 138, padding: '0.35rem 0.5rem' }}
          />
        </div>

        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ position: 'relative', width: 210 }}>
            <Search size={14} style={{ position: 'absolute', left: '0.65rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--color-text-muted)' }} />
            <input
              className="input"
              placeholder="Tìm tên NVL..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ paddingLeft: '2rem', paddingRight: search ? '1.8rem' : '0.5rem', height: '34px', fontSize: '0.82rem' }}
            />
            {search && (
              <button type="button" onClick={() => setSearch('')} style={{ position: 'absolute', right: '0.45rem', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-text-muted)' }}>
                <X size={13} />
              </button>
            )}
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleExportImportsCsv} disabled={filteredImports.length === 0}>
            <FileSpreadsheet size={14} /> CSV Nhập
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleExportLedgerPdf} disabled={filteredLedger.length === 0}>
            <FileText size={14} /> PDF X-N-T
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={loadData}>
            <RefreshCw size={14} />
          </button>
        </div>
      </div>

      {/* Sub-tabs: Lịch sử nhập vs Báo cáo Xuất-Nhập-Tồn */}
      <div style={{ display: 'flex', gap: '0.5rem' }}>
        <button
          type="button"
          className={`btn btn-sm ${view === 'IMPORTS' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setView('IMPORTS')}
        >
          Lịch sử nhập kho ({filteredImports.length} dòng · {formatCurrency(totalImportMoney)})
        </button>
        <button
          type="button"
          className={`btn btn-sm ${view === 'LEDGER' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setView('LEDGER')}
        >
          Bảng Xuất - Nhập - Tồn ({filteredLedger.length} mặt hàng)
        </button>
      </div>

      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '3rem' }}>
          <LoadingSpinner size={28} />
        </div>
      ) : view === 'IMPORTS' ? (
        <div className="glass-card" style={{ overflow: 'hidden' }}>
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Ngày nhập</th>
                  <th>Tên nguyên vật liệu</th>
                  <th style={{ textAlign: 'right' }}>SL nhập</th>
                  <th style={{ textAlign: 'right' }}>Đơn giá</th>
                  <th style={{ textAlign: 'right' }}>Thành tiền</th>
                  <th style={{ textAlign: 'right' }}>Cộng kho</th>
                  <th>Ghi chú</th>
                  <th style={{ width: 48 }}></th>
                </tr>
              </thead>
              <tbody>
                {filteredImports.length === 0 ? (
                  <tr>
                    <td colSpan={8} style={{ textAlign: 'center', color: 'var(--color-text-muted)', padding: '2rem' }}>
                      Chưa có lịch sử nhập kho trong khoảng thời gian này.
                    </td>
                  </tr>
                ) : (
                  filteredImports.map((m) => {
                    const det = parseDetailJson(m.detail_json)
                    const dispDate = det?.import_date || m.created_at.slice(0, 10)
                    const inQty = det?.input_qty ?? m.qty_change
                    const inUnit = det?.import_unit ?? m.unit
                    const uPrice = det?.import_unit_price ?? (inQty > 0 ? Math.round(m.total_cost / inQty) : 0)
                    return (
                      <tr key={m.id}>
                        <td style={{ fontSize: '0.84rem', whiteSpace: 'nowrap' }}>{dispDate}</td>
                        <td style={{ fontWeight: 600 }}>{m.material_name}</td>
                        <td style={{ textAlign: 'right', fontWeight: 700 }}>
                          {formatQty(inQty)} {inUnit}
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          {uPrice > 0 ? formatCurrency(uPrice) : '—'}
                        </td>
                        <td style={{ textAlign: 'right', fontWeight: 700, color: 'var(--color-coffee-700)' }}>
                          {m.total_cost > 0 ? formatCurrency(m.total_cost) : '—'}
                        </td>
                        <td style={{ textAlign: 'right', color: '#15803d', fontSize: '0.82rem' }}>
                          +{formatQty(m.qty_change)} {m.unit}
                        </td>
                        <td style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>
                          {m.note || '—'}
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            style={{ color: 'var(--color-danger)' }}
                            onClick={() => setConfirmDelete(m)}
                            title="Xóa dòng nhập (trừ lại tồn kho)"
                          >
                            <Trash2 size={14} />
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
      ) : (
        <div className="glass-card" style={{ overflow: 'hidden' }}>
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Tên nguyên vật liệu</th>
                  <th>ĐVT</th>
                  <th style={{ textAlign: 'right' }}>Tồn đầu</th>
                  <th style={{ textAlign: 'right' }}>Nhập kho</th>
                  <th style={{ textAlign: 'right' }}>Xuất bán</th>
                  <th style={{ textAlign: 'right' }}>Hao hụt</th>
                  <th style={{ textAlign: 'right' }}>Kiểm kê</th>
                  <th style={{ textAlign: 'right' }}>Tồn cuối</th>
                </tr>
              </thead>
              <tbody>
                {filteredLedger.length === 0 ? (
                  <tr>
                    <td colSpan={8} style={{ textAlign: 'center', color: 'var(--color-text-muted)', padding: '2rem' }}>
                      Không có dữ liệu Xuất - Nhập - Tồn.
                    </td>
                  </tr>
                ) : (
                  filteredLedger.map((r) => (
                    <tr key={r.material_id}>
                      <td style={{ fontWeight: 600 }}>{r.material_name}</td>
                      <td>{r.unit}</td>
                      <td style={{ textAlign: 'right' }}>{formatQty(r.opening_stock)}</td>
                      <td style={{ textAlign: 'right', color: '#15803d', fontWeight: 600 }}>
                        {r.imported_qty > 0 ? `+${formatQty(r.imported_qty)}` : '0'}
                      </td>
                      <td style={{ textAlign: 'right', color: 'var(--color-coffee-700)' }}>
                        {r.sold_qty > 0 ? `-${formatQty(r.sold_qty)}` : '0'}
                      </td>
                      <td style={{ textAlign: 'right', color: r.wastage_qty > 0 ? 'var(--color-danger)' : 'var(--color-text-muted)' }}>
                        {r.wastage_qty > 0 ? `-${formatQty(r.wastage_qty)}` : '0'}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        {r.stocktake_adjust_qty !== 0 ? `${r.stocktake_adjust_qty > 0 ? '+' : ''}${formatQty(r.stocktake_adjust_qty)}` : '0'}
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 800, color: r.closing_stock < 0 ? 'var(--color-danger)' : '#0f172a' }}>
                        {formatQty(r.closing_stock)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={handleDeleteImport}
        title="Xóa dòng nhập kho"
        message={`Bạn chắc chắn muốn xóa dòng nhập "${confirmDelete?.material_name}" (+${formatQty(confirmDelete?.qty_change || 0)} ${confirmDelete?.unit || ''})? Tồn kho hiện tại sẽ tự động trừ lại số lượng này.`}
        confirmText="Xóa & Trừ lại kho"
        danger
      />
    </div>
  )
}
