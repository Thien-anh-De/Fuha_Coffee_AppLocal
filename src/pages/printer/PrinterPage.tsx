import { useState, useEffect, useMemo } from 'react'
import { useToast } from '@/hooks/useToast'
import {
  printerService,
  type PrinterSettings,
  DEFAULT_PRINTER_SETTINGS,
} from '@/services/printerService'
import { productService } from '@/services/productService'
import { matchSearchWithAcronym, getAcronym } from '@/utils/helpers'
import type { Product } from '@/types'
import {
  printReceipt,
  printBarTicket,
  printPickupSlip,
  generateReceiptHtml,
  generateBarReceiptHtml,
  generatePickupSlipHtml,
  SAMPLE_PRINT_ORDER,
  type PrintableOrder,
  type PrintableOrderItem,
} from '@/utils/printer'
import { ToastContainer } from '@/components/ui'
import {
  Printer,
  Save,
  RotateCcw,
  HelpCircle,
  Receipt,
  Store,
  Sliders,
  Plus,
  Trash2,
  ListChecks,
} from 'lucide-react'

export default function PrinterPage() {
  const { toasts, success, removeToast } = useToast()
  const [settings, setSettings] = useState<PrinterSettings>(
    DEFAULT_PRINTER_SETTINGS
  )
  const [previewMode, setPreviewMode] = useState<'CUSTOMER' | 'BAR' | 'PICKUP'>('BAR')
  const [products, setProducts] = useState<Product[]>([])
  const [demoItems, setDemoItems] = useState<PrintableOrderItem[]>(() =>
    SAMPLE_PRINT_ORDER.items.map((it) => ({ ...it }))
  )
  const [demoProductSearch, setDemoProductSearch] = useState('')
  const [selectedDemoProductId, setSelectedDemoProductId] = useState('')
  const [demoNoteInput, setDemoNoteInput] = useState('')
  const [demoQtyInput, setDemoQtyInput] = useState(1)

  useEffect(() => {
    setSettings(printerService.getSettings())
    productService
      .getActive()
      .then((list) => {
        setProducts(list)
        if (list.length > 0) setSelectedDemoProductId(list[0].id)
      })
      .catch(() => {})
  }, [])

  const filteredDemoProducts = useMemo(() => {
    if (!demoProductSearch.trim()) return products
    return products.filter((p) => matchSearchWithAcronym(p.name, demoProductSearch))
  }, [products, demoProductSearch])

  useEffect(() => {
    if (filteredDemoProducts.length > 0 && !filteredDemoProducts.some((p) => p.id === selectedDemoProductId)) {
      setSelectedDemoProductId(filteredDemoProducts[0].id)
    }
  }, [filteredDemoProducts, selectedDemoProductId])

  const demoOrder: PrintableOrder = useMemo(() => {
    const subtotal = demoItems.reduce((s, it) => s + it.subtotal, 0)
    const discount = 0
    return {
      ...SAMPLE_PRINT_ORDER,
      items: demoItems,
      subtotal,
      discount,
      total: Math.max(0, subtotal - discount),
    }
  }, [demoItems])

  const handleAddDemoItem = () => {
    const prod = products.find((p) => p.id === selectedDemoProductId)
    if (!prod) return
    const qty = Math.max(1, Number(demoQtyInput) || 1)
    setDemoItems((prev) => [
      ...prev,
      {
        product_name: prod.name,
        quantity: qty,
        unit_price: prod.price,
        subtotal: prod.price * qty,
        note: demoNoteInput.trim() || undefined,
      },
    ])
    setDemoNoteInput('')
    setDemoQtyInput(1)
  }

  const handleUpdateDemoItemQty = (idx: number, nextQty: number) => {
    const q = Math.max(1, nextQty)
    setDemoItems((prev) =>
      prev.map((it, i) => (i === idx ? { ...it, quantity: q, subtotal: it.unit_price * q } : it))
    )
  }

  const handleUpdateDemoItemNote = (idx: number, note: string) => {
    setDemoItems((prev) =>
      prev.map((it, i) => (i === idx ? { ...it, note: note || undefined } : it))
    )
  }

  const handleRemoveDemoItem = (idx: number) => {
    setDemoItems((prev) => prev.filter((_, i) => i !== idx))
  }

  const handleSave = () => {
    printerService.saveSettings(settings)
    success('Đã lưu cấu hình máy in thành công')
  }

  const handleReset = () => {
    const defaultVal = printerService.resetSettings()
    setSettings(defaultVal)
    success('Đã khôi phục cài đặt mặc định')
  }

  const handleTestPrint = () => {
    if (previewMode === 'BAR') {
      printBarTicket(demoOrder, settings)
    } else if (previewMode === 'PICKUP') {
      printPickupSlip(demoOrder, settings)
    } else {
      printReceipt(demoOrder, settings, false)
    }
  }

  const previewHtml =
    previewMode === 'BAR'
      ? generateBarReceiptHtml(demoOrder, settings)
      : previewMode === 'PICKUP'
      ? generatePickupSlipHtml(demoOrder, settings)
      : generateReceiptHtml(demoOrder, settings, false)

  return (
    <div className="animate-fade-in" style={{ maxWidth: 1200, margin: '0 auto' }}>
      <ToastContainer toasts={toasts} onRemove={removeToast} />

      {/* Page Header */}
      <div className="page-header" style={{ marginBottom: '1.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <div
            style={{
              width: 42,
              height: 42,
              borderRadius: 'var(--radius-lg)',
              background: 'linear-gradient(135deg, var(--color-coffee-500), var(--color-coffee-700))',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#ffffff',
            }}
          >
            <Printer size={22} />
          </div>
          <div>
            <h1 className="page-title">Máy in hóa đơn</h1>
            <p className="page-subtitle">
              Cấu hình khổ giấy, thông tin quán và kiểm tra in thử hóa đơn nhiệt
            </p>
          </div>
        </div>
      </div>

      {/* Main Grid: Form on Left, Live Preview on Right */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))',
          gap: '1.5rem',
          alignItems: 'start',
        }}
      >
        {/* LEFT: Settings Form */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {/* Card 1: Khổ giấy & Tùy chọn in */}
          <div className="glass-card" style={{ padding: '1.25rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
              <Sliders size={18} color="var(--color-coffee-600)" />
              <h3 style={{ fontSize: '1rem', fontWeight: 600, margin: 0 }}>
                Khổ giấy & Tùy chọn in
              </h3>
            </div>

            {/* Paper Size Selector */}
            <div style={{ marginBottom: '1rem' }}>
              <label className="input-label">Khổ giấy in nhiệt</label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <button
                  type="button"
                  onClick={() => setSettings({ ...settings, paperSize: 'K80' })}
                  className={`btn ${settings.paperSize === 'K80' ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ padding: '0.75rem', flexDirection: 'column', gap: '0.25rem' }}
                >
                  <span style={{ fontWeight: 700, fontSize: '0.9375rem' }}>Khổ K80 (80mm)</span>
                  <span style={{ fontSize: '0.75rem', opacity: 0.85 }}>Phổ biến cho quầy thu ngân</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSettings({ ...settings, paperSize: 'K58' })}
                  className={`btn ${settings.paperSize === 'K58' ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ padding: '0.75rem', flexDirection: 'column', gap: '0.25rem' }}
                >
                  <span style={{ fontWeight: 700, fontSize: '0.9375rem' }}>Khổ K58 (58mm)</span>
                  <span style={{ fontSize: '0.75rem', opacity: 0.85 }}>Máy in mini / cầm tay</span>
                </button>
              </div>
            </div>

            {/* Font Scale & Margin Selector */}
            <div style={{ marginBottom: '1rem' }}>
              <label className="input-label">Cỡ chữ & Căn lề chống tràn</label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.5rem' }}>
                <button
                  type="button"
                  onClick={() => setSettings({ ...settings, fontScale: 'compact' })}
                  className={`btn ${(settings.fontScale || 'standard') === 'compact' ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ padding: '0.5rem 0.25rem', flexDirection: 'column', gap: '0.125rem' }}
                >
                  <span style={{ fontWeight: 700, fontSize: '0.8125rem' }}>Nhỏ gọn</span>
                  <span style={{ fontSize: '0.6875rem', opacity: 0.85 }}>Chống tràn mép tối đa</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSettings({ ...settings, fontScale: 'standard' })}
                  className={`btn ${(settings.fontScale || 'standard') === 'standard' ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ padding: '0.5rem 0.25rem', flexDirection: 'column', gap: '0.125rem' }}
                >
                  <span style={{ fontWeight: 700, fontSize: '0.8125rem' }}>Tiêu chuẩn</span>
                  <span style={{ fontSize: '0.6875rem', opacity: 0.85 }}>Vừa vặn (Khuyên dùng)</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSettings({ ...settings, fontScale: 'large' })}
                  className={`btn ${(settings.fontScale || 'standard') === 'large' ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ padding: '0.5rem 0.25rem', flexDirection: 'column', gap: '0.125rem' }}
                >
                  <span style={{ fontWeight: 700, fontSize: '0.8125rem' }}>Rõ nét</span>
                  <span style={{ fontSize: '0.6875rem', opacity: 0.85 }}>Chữ to đậm nét</span>
                </button>
              </div>
            </div>

            {/* Kiểu làm nổi bật món cho Bar */}
            <div style={{ marginBottom: '1rem' }}>
              <label className="input-label">Định dạng món in cho Bar</label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <button
                  type="button"
                  onClick={() => setSettings({ ...settings, receiptStyle: 'default' })}
                  className={`btn ${(settings.receiptStyle || 'default') === 'default' ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ padding: '0.65rem 0.5rem', flexDirection: 'column', gap: '0.2rem' }}
                >
                  <span style={{ fontWeight: 700, fontSize: '0.875rem' }}>Mặc định (Hiện tại)</span>
                  <span style={{ fontSize: '0.72rem', opacity: 0.85 }}>In đậm đồng đều các món</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSettings({ ...settings, receiptStyle: 'update_v1' })}
                  className={`btn ${settings.receiptStyle === 'update_v1' ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ padding: '0.65rem 0.5rem', flexDirection: 'column', gap: '0.2rem' }}
                >
                  <span style={{ fontWeight: 700, fontSize: '0.875rem' }}>update v1</span>
                  <span style={{ fontSize: '0.72rem', opacity: 0.85 }}>Đóng khung topping/note & tô đen SL &gt; 1</span>
                </button>
              </div>
            </div>

            {/* Switches / Checkboxes */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginTop: '1rem' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.625rem', cursor: 'pointer', fontSize: '0.875rem' }}>
                <input
                  type="checkbox"
                  checked={settings.autoPrintOnPay}
                  onChange={(e) => setSettings({ ...settings, autoPrintOnPay: e.target.checked })}
                  style={{ width: 16, height: 16, accentColor: 'var(--color-coffee-600)', cursor: 'pointer' }}
                />
                <span>Tự động kích hoạt in hóa đơn ngay khi thanh toán</span>
              </label>

              <label style={{ display: 'flex', alignItems: 'center', gap: '0.625rem', cursor: 'pointer', fontSize: '0.875rem' }}>
                <input
                  type="checkbox"
                  checked={settings.printPreBill}
                  onChange={(e) => setSettings({ ...settings, printPreBill: e.target.checked })}
                  style={{ width: 16, height: 16, accentColor: 'var(--color-coffee-600)', cursor: 'pointer' }}
                />
                <span>Cho phép in phiếu tạm tính tại bàn trước khi thanh toán</span>
              </label>

              <label style={{ display: 'flex', alignItems: 'center', gap: '0.625rem', cursor: 'pointer', fontSize: '0.875rem' }}>
                <input
                  type="checkbox"
                  checked={Boolean(settings.printPickupSlip)}
                  onChange={(e) => setSettings({ ...settings, printPickupSlip: e.target.checked })}
                  style={{ width: 16, height: 16, accentColor: 'var(--color-coffee-600)', cursor: 'pointer' }}
                />
                <span>In thêm Phiếu Mã hóa đơn số to (thay thẻ bàn — tự động in cùng Bill Bar)</span>
              </label>

              <label style={{ display: 'flex', alignItems: 'center', gap: '0.625rem', cursor: 'pointer', fontSize: '0.875rem' }}>
                <input
                  type="checkbox"
                  checked={Boolean(settings.invoiceNumberMode)}
                  onChange={(e) => setSettings({ ...settings, invoiceNumberMode: e.target.checked })}
                  style={{ width: 16, height: 16, accentColor: 'var(--color-coffee-600)', cursor: 'pointer' }}
                />
                <span>Chế độ in Mã hóa đơn lớn trên bill (thay số bàn, vẫn tiết kiệm giấy)</span>
              </label>

              <label style={{ display: 'flex', alignItems: 'center', gap: '0.625rem', cursor: 'pointer', fontSize: '0.875rem' }}>
                <input
                  type="checkbox"
                  checked={settings.barPrintCompact !== false}
                  onChange={(e) => setSettings({ ...settings, barPrintCompact: e.target.checked })}
                  style={{ width: 16, height: 16, accentColor: 'var(--color-coffee-600)', cursor: 'pointer' }}
                />
                <span>Bill Quầy pha chế (Bar) in gọn tiết kiệm giấy &amp; ẩn giá topping</span>
              </label>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: '0.5rem', borderTop: '1px solid var(--color-border-light)', gap: '0.5rem', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)' }}>Khi thanh toán tự động in:</span>
                <select
                  className="select"
                  value={settings.autoPrintTarget || 'BAR_ONLY'}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      autoPrintTarget: e.target.value as PrinterSettings['autoPrintTarget'],
                    })
                  }
                  style={{ width: 'auto', padding: '0.375rem 2rem 0.375rem 0.75rem', fontSize: '0.8125rem' }}
                >
                  <option value="BAR_ONLY">Chỉ in Bill Quầy Bar (Tiết kiệm giấy)</option>
                  <option value="CUSTOMER_AND_BAR">In cả Bill Khách + Quầy Bar</option>
                  <option value="CUSTOMER_ONLY">Chỉ in Bill Khách hàng</option>
                </select>
              </div>
            </div>
          </div>

          {/* Card 2: Thông tin cửa hàng trên bill */}
          <div className="glass-card" style={{ padding: '1.25rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
              <Store size={18} color="var(--color-coffee-600)" />
              <h3 style={{ fontSize: '1rem', fontWeight: 600, margin: 0 }}>
                Thông tin quán trên hóa đơn
              </h3>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.875rem' }}>
              <div>
                <label className="input-label">Tên quán (Tiêu đề in đậm)</label>
                <input
                  className="input"
                  value={settings.shopName}
                  onChange={(e) => setSettings({ ...settings, shopName: e.target.value })}
                  placeholder="FUHA CAFE"
                />
              </div>

              <div>
                <label className="input-label">Địa chỉ</label>
                <input
                  className="input"
                  value={settings.shopAddress}
                  onChange={(e) => setSettings({ ...settings, shopAddress: e.target.value })}
                  placeholder="Trường ĐH Hà Nội, Km9 Nguyễn Trãi, Đại Mỗ"
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <div>
                  <label className="input-label">Hotline / SĐT</label>
                  <input
                    className="input"
                    value={settings.shopPhone}
                    onChange={(e) => setSettings({ ...settings, shopPhone: e.target.value })}
                    placeholder="0985162004"
                  />
                </div>
                <div>
                  <label className="input-label">Thông tin Wifi</label>
                  <input
                    className="input"
                    value={settings.wifi}
                    onChange={(e) => setSettings({ ...settings, wifi: e.target.value })}
                    placeholder="Wifi: HANU COFFEE - Pass: Hanu2026"
                  />
                </div>
              </div>

              <div>
                <label className="input-label">Lời cảm ơn chân trang</label>
                <input
                  className="input"
                  value={settings.footerMessage}
                  onChange={(e) => setSettings({ ...settings, footerMessage: e.target.value })}
                  placeholder="Cảm ơn Quý khách & Hẹn gặp lại!"
                />
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div style={{ display: 'flex', gap: '0.75rem' }}>
            <button className="btn btn-primary" onClick={handleSave} style={{ flex: 1 }}>
              <Save size={16} />
              Lưu cấu hình
            </button>
            <button className="btn btn-secondary" onClick={handleReset} title="Khôi phục mặc định">
              <RotateCcw size={16} />
              Mặc định
            </button>
          </div>
        </div>

        {/* RIGHT: Live Receipt Preview & Test Print */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div className="glass-card" style={{ padding: '1.25rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem', flexWrap: 'wrap', gap: '0.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Receipt size={18} color="var(--color-coffee-600)" />
                <h3 style={{ fontSize: '1rem', fontWeight: 600, margin: 0 }}>
                  Xem trước hóa đơn in nhiệt
                </h3>
              </div>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                <span className="badge badge-coffee">Khổ {settings.paperSize}</span>
                <span className="badge" style={{ background: '#e2e8f0', color: '#334155' }}>
                  {settings.fontScale === 'compact'
                    ? 'Cỡ nhỏ gọn'
                    : settings.fontScale === 'large'
                    ? 'Cỡ rõ nét'
                    : 'Cỡ tiêu chuẩn'}
                </span>
                {settings.receiptStyle === 'update_v1' && (
                  <span className="badge badge-warning">update v1</span>
                )}
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.45rem', marginBottom: '0.875rem' }}>
              <button
                type="button"
                className={`btn btn-sm ${previewMode === 'BAR' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setPreviewMode('BAR')}
              >
                Bill Quầy Bar
              </button>
              <button
                type="button"
                className={`btn btn-sm ${previewMode === 'PICKUP' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setPreviewMode('PICKUP')}
              >
                Phiếu Mã HĐ
              </button>
              <button
                type="button"
                className={`btn btn-sm ${previewMode === 'CUSTOMER' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setPreviewMode('CUSTOMER')}
              >
                Bill Khách hàng
              </button>
            </div>

            {/* Simulated Thermal Paper Mockup */}
            <div
              style={{
                background: '#f1f5f9',
                padding: '1.25rem 0.75rem',
                borderRadius: 'var(--radius-lg)',
                display: 'flex',
                justifyContent: 'center',
                overflowX: 'auto',
              }}
            >
              <div
                style={{
                  background: '#ffffff',
                  boxShadow: '0 4px 14px rgba(0, 0, 0, 0.08)',
                  padding: '8px 4px',
                  borderRadius: '2px',
                  borderTop: '3px solid #cbd5e1',
                  borderBottom: '3px dashed #cbd5e1',
                  width:
                    settings.paperSize === 'K58'
                      ? settings.fontScale === 'compact'
                        ? 200
                        : 220
                      : settings.fontScale === 'compact'
                      ? 270
                      : 290,
                  transition: 'width 0.2s ease',
                  boxSizing: 'border-box',
                }}
                dangerouslySetInnerHTML={{ __html: previewHtml }}
              />
            </div>

            {/* Test Print Button */}
            <div style={{ marginTop: '1.25rem' }}>
              <button
                className="btn btn-primary btn-lg"
                onClick={handleTestPrint}
                disabled={demoItems.length === 0 && previewMode !== 'PICKUP'}
                style={{ width: '100%' }}
              >
                <Printer size={20} />
                In thử hóa đơn mẫu
              </button>
            </div>
          </div>

          {/* Card: Tự chọn món in demo */}
          <div className="glass-card" style={{ padding: '1.25rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem', gap: '0.5rem', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <ListChecks size={18} color="var(--color-coffee-600)" />
                <h3 style={{ fontSize: '1rem', fontWeight: 600, margin: 0 }}>
                  Tùy chọn món in thử (Demo)
                </h3>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setDemoItems(SAMPLE_PRINT_ORDER.items.map((it) => ({ ...it })))}
                style={{ fontSize: '0.75rem' }}
              >
                <RotateCcw size={13} /> Mẫu mặc định
              </button>
            </div>

            {/* Thêm món từ menu vào danh sách demo */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginBottom: '0.875rem', padding: '0.75rem', background: '#f8fafc', borderRadius: 'var(--radius-md)', border: '1px solid var(--color-border-light)' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.4fr', gap: '0.5rem' }}>
                <input
                  className="input"
                  value={demoProductSearch}
                  onChange={(e) => setDemoProductSearch(e.target.value)}
                  placeholder="Tìm món (VD: cfn, st)..."
                  style={{ fontSize: '0.82rem', padding: '0.4rem 0.65rem' }}
                />
                <select
                  className="select"
                  value={selectedDemoProductId}
                  onChange={(e) => setSelectedDemoProductId(e.target.value)}
                  style={{ fontSize: '0.82rem', padding: '0.4rem 0.65rem' }}
                >
                  {filteredDemoProducts.length === 0 ? (
                    <option value="">Không tìm thấy món</option>
                  ) : (
                    filteredDemoProducts.map((p) => (
                      <option key={p.id} value={p.id}>
                        [{getAcronym(p.name)}] {p.name}
                      </option>
                    ))
                  )}
                </select>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 68px auto', gap: '0.5rem', alignItems: 'center' }}>
                <input
                  className="input"
                  value={demoNoteInput}
                  onChange={(e) => setDemoNoteInput(e.target.value)}
                  placeholder="Ghi chú / topping thử (VD: + Trân châu (+5.000) • 70% Đường)"
                  style={{ fontSize: '0.8rem', padding: '0.4rem 0.65rem' }}
                />
                <input
                  type="number"
                  min={1}
                  className="input"
                  value={demoQtyInput}
                  onChange={(e) => setDemoQtyInput(Math.max(1, Number(e.target.value) || 1))}
                  style={{ fontSize: '0.82rem', padding: '0.4rem', textAlign: 'center', fontWeight: 700 }}
                  title="Số lượng"
                />
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={handleAddDemoItem}
                  disabled={!selectedDemoProductId}
                  style={{ height: '34px' }}
                >
                  <Plus size={14} /> Thêm
                </button>
              </div>
            </div>

            {/* Danh sách các món đang có trong bill thử */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', maxHeight: '220px', overflowY: 'auto' }}>
              {demoItems.length === 0 ? (
                <div style={{ textAlign: 'center', color: 'var(--color-text-muted)', fontSize: '0.82rem', padding: '0.75rem' }}>
                  Chưa có món nào. Chọn món ở trên để thêm vào hóa đơn demo.
                </div>
              ) : (
                demoItems.map((it, idx) => (
                  <div
                    key={idx}
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1fr auto auto',
                      gap: '0.5rem',
                      alignItems: 'center',
                      padding: '0.45rem 0.6rem',
                      background: '#ffffff',
                      border: '1px solid var(--color-border-light)',
                      borderRadius: 'var(--radius-sm)',
                    }}
                  >
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem', minWidth: 0 }}>
                      <span style={{ fontWeight: 600, fontSize: '0.84rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {it.product_name}
                      </span>
                      <input
                        className="input"
                        value={it.note || ''}
                        onChange={(e) => handleUpdateDemoItemNote(idx, e.target.value)}
                        placeholder="Ghi chú (để trống = không note)..."
                        style={{ fontSize: '0.75rem', padding: '0.2rem 0.45rem', height: '26px' }}
                      />
                    </div>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        style={{ padding: '0.1rem 0.35rem', fontWeight: 700 }}
                        onClick={() => handleUpdateDemoItemQty(idx, it.quantity - 1)}
                      >
                        -
                      </button>
                      <span style={{ fontSize: '0.82rem', fontWeight: 800, minWidth: '18px', textAlign: 'center' }}>
                        {it.quantity}
                      </span>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        style={{ padding: '0.1rem 0.35rem', fontWeight: 700 }}
                        onClick={() => handleUpdateDemoItemQty(idx, it.quantity + 1)}
                      >
                        +
                      </button>
                    </div>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      style={{ color: 'var(--color-danger)', padding: '0.2rem' }}
                      onClick={() => handleRemoveDemoItem(idx)}
                      title="Xóa món"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Guide Card */}
          <div
            className="glass-card"
            style={{
              padding: '1.25rem',
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem', color: 'var(--color-coffee-700)' }}>
              <HelpCircle size={18} />
              <h4 style={{ fontSize: '0.875rem', fontWeight: 700, margin: 0 }}>
                Mẹo cài đặt máy in để bill không bao giờ bị tràn / mất mép
              </h4>
            </div>
            <ul style={{ margin: 0, paddingLeft: '1.25rem', fontSize: '0.8125rem', color: 'var(--color-text-secondary)', lineHeight: 1.6 }}>
              <li>
                <strong>Khổ giấy:</strong> Chọn đúng khổ giấy máy in của bạn (<strong>K80</strong> cho máy quầy 80mm như Xprinter/Rongta, hoặc <strong>K58</strong> cho máy nhỏ 58mm).
              </li>
              <li>
                <strong>Cỡ chữ:</strong> Nếu máy in của bạn bị mất chữ bên mép phải (cột Thành tiền), hãy chọn mức <strong>"Nhỏ gọn"</strong> để co hẹp lề và thu nhỏ cỡ chữ an toàn.
              </li>
              <li>
                <strong>Phần Lề (Margins) trong hộp thoại in trình duyệt:</strong> Chọn <strong>"Không có" (None)</strong> hoặc <strong>"Tối thiểu" (Minimum)</strong> để hóa đơn không bị đẩy dạt sang một bên.
              </li>
              <li>
                <strong>Tỷ lệ (Scale):</strong> Đặt là <strong>100%</strong> hoặc <strong>"Mặc định" (Default)</strong>.
              </li>
              <li>
                <strong>Tiêu đề và chân trang (Headers & Footers):</strong> Bỏ tích để ẩn ngày giờ và liên kết URL mặc định của trình duyệt.
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  )
}
