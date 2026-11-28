'use client';

import React, { useState } from 'react';
import SkeletonImage from '@/components/ui/SkeletonImage';
import { useRouter } from 'next/navigation';
import {
  Plus,
  Search,
  Download,
  Calendar,
  CheckCircle2,
  Clock,
  FileText,
  DollarSign,
  TrendingUp,
  Package,
  X,
  Loader2,
  Receipt,
  Sparkles,
  ArrowRight,
  Trash2,
  Edit2,
  AlertCircle,
  Truck,
  XCircle,
  RotateCcw,
  FileDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from 'lucide-react';
import { formatRupiah } from '@/lib/utils';
import { useToast } from '@/context/AdminToastContext';

export interface TransactionItemData {
  id: string;
  productId?: string | null;
  productName: string;
  productSku: string;
  price: number;
  quantity: number;
  subtotal: number;
  product?: {
    images?: { url: string }[];
  } | null;
}

export interface TransactionData {
  id: string;
  invoiceNumber: string;
  totalAmount: number;
  paymentMethod: string;
  paymentStatus: string;
  orderStatus: string;
  notes?: string | null;
  transactionDate: string;
  deliveryDate?: string | null;
  createdAt: string;
  items: TransactionItemData[];
}

export interface CategoryOption {
  id: string;
  name: string;
  slug: string;
  image: string;
  sampleProductId?: string | null;
  sampleSku: string;
  samplePrice: number;
}

interface Props {
  initialTransactions: TransactionData[];
  initialCategories?: CategoryOption[];
}

export default function TransactionManagementClient({
  initialTransactions,
  initialCategories = [],
}: Props) {
  const router = useRouter();
  const { showToast } = useToast();
  const [transactions, setTransactions] = useState<TransactionData[]>(initialTransactions);
  const [categories, setCategories] = useState<CategoryOption[]>(initialCategories);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Modal State: Create Transaction
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [selectedTx, setSelectedTx] = useState<TransactionData | null>(null);
  const [editingTxId, setEditingTxId] = useState<string | null>(null);
  const [isDeletingId, setIsDeletingId] = useState<string | null>(null);

  // Form State
  const [paymentMethod, setPaymentMethod] = useState('TRANSFER');
  const [paymentStatus, setPaymentStatus] = useState('PAID');
  const [orderStatus, setOrderStatus] = useState('PROCESSING');
  const [notes, setNotes] = useState('');
  const [customDate, setCustomDate] = useState(() =>
    new Date().toISOString().slice(0, 16)
  );
  const [deliveryDate, setDeliveryDate] = useState('');

  // Form Items State (Kategori Standing Flower Terpilih)
  const [items, setItems] = useState<
    {
      categoryId?: string;
      productId: string | null;
      productSku: string;
      productName: string;
      price: number;
      quantity: number;
      subtotal: number;
      imageUrl: string;
    }[]
  >([]);

  const [customPriceInput, setCustomPriceInput] = useState('');

  // Fallback to fetch categories if not provided
  React.useEffect(() => {
    if (categories.length === 0) {
      fetch('/api/admin/categories')
        .then((res) => res.json())
        .then((data) => {
          if (data.categories) {
            setCategories(
              data.categories.map((c: any) => ({
                id: c.id,
                name: c.name,
                slug: c.slug,
                image: c.image || '/images/categories/standing-acrylic.png',
                sampleSku: c.slug.toUpperCase(),
                samplePrice: 500000,
              }))
            );
          }
        })
        .catch(() => {});
    }
  }, [categories.length]);

  // Loading & Error states
  const [isSaving, setIsSaving] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [isUpdatingStatusId, setIsUpdatingStatusId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Calculate Aggregates
  const totalOmset = transactions.reduce((acc, t) => acc + t.totalAmount, 0);
  const totalCompleted = transactions.filter((t) => t.orderStatus === 'COMPLETED').length;
  const totalPcs = transactions.reduce(
    (acc, t) => acc + t.items.reduce((sum, it) => sum + it.quantity, 0),
    0
  );

  // Find Top Selling Product from transactions
  const productCountMap: Record<string, { name: string; qty: number }> = {};
  transactions.forEach((t) => {
    t.items.forEach((it) => {
      if (!productCountMap[it.productSku]) {
        productCountMap[it.productSku] = { name: it.productName, qty: 0 };
      }
      productCountMap[it.productSku].qty += it.quantity;
    });
  });
  const topProduct = Object.values(productCountMap).sort((a, b) => b.qty - a.qty)[0];

  // Status Lifecycle Update Handler
  const handleUpdateStatus = async (txId: string, nextStatus: string) => {
    setIsUpdatingStatusId(txId);
    try {
      const res = await fetch(`/api/admin/transactions/${txId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderStatus: nextStatus }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal mengubah status pesanan');
      }

      setTransactions((prev) =>
        prev.map((t) => (t.id === txId ? { ...t, orderStatus: nextStatus } : t))
      );

      if (selectedTx?.id === txId) {
        setSelectedTx((prev) => (prev ? { ...prev, orderStatus: nextStatus } : null));
      }

      const statusLabels: Record<string, string> = {
        PROCESSING: 'Diproses',
        DELIVERING: 'Sedang Dikirim',
        COMPLETED: 'Selesai',
        CANCELLED: 'Dibatalkan',
      };

      showToast.success(
        'Status Pesanan Diperbarui',
        `Status pesanan berhasil diubah menjadi "${statusLabels[nextStatus] || nextStatus}".`
      );
      router.refresh();
    } catch (err: any) {
      showToast.error('Gagal Memperbarui Status', err.message || 'Terjadi kesalahan sistem.');
    } finally {
      setIsUpdatingStatusId(null);
    }
  };

  const handleCancelOrder = async (txId: string) => {
    if (!confirm('Yakin ingin membatalkan pesanan ini? Status pesanan akan diubah menjadi "Dibatalkan".')) {
      return;
    }
    await handleUpdateStatus(txId, 'CANCELLED');
  };

  const renderStatusBadge = (status: string) => {
    switch (status) {
      case 'PROCESSING':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#FFF9ED] text-[#8E6D14] border border-[#F5E0A3]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#8E6D14] animate-pulse" />
            Diproses
          </span>
        );
      case 'DELIVERING':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE]">
            <Truck className="w-3.5 h-3.5 text-[#1D4ED8]" />
            Dikirim
          </span>
        );
      case 'COMPLETED':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#E8F8EE] text-[#1E7E34] border border-[#C3E6CB]">
            <CheckCircle2 className="w-3.5 h-3.5 text-[#1E7E34]" />
            Selesai
          </span>
        );
      case 'CANCELLED':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#FEF2F2] text-[#DC2626] border border-[#FECACA]">
            <XCircle className="w-3.5 h-3.5 text-[#DC2626]" />
            Dibatalkan
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#F3F4F6] text-[#4B5563] border border-[#E5E7EB]">
            {status}
          </span>
        );
    }
  };

  // Select Category Handler
  const handleSelectCategory = (catId: string) => {
    if (!catId) return;
    const cat = categories.find((c) => c.id === catId);
    if (!cat) return;

    const existingIndex = items.findIndex(
      (it) => it.categoryId === cat.id || it.productName === cat.name
    );

    if (existingIndex >= 0) {
      const updated = [...items];
      updated[existingIndex].quantity += 1;
      updated[existingIndex].subtotal =
        updated[existingIndex].quantity * updated[existingIndex].price;
      setItems(updated);
    } else {
      setItems((prev) => [
        ...prev,
        {
          categoryId: cat.id,
          productId: cat.sampleProductId || null,
          productSku: cat.sampleSku || cat.slug.toUpperCase(),
          productName: cat.name,
          price: cat.samplePrice,
          quantity: 1,
          subtotal: cat.samplePrice,
          imageUrl: cat.image,
        },
      ]);
    }
  };

  const updateItemQty = (index: number, newQty: number) => {
    if (newQty < 1) return;
    const updated = [...items];
    updated[index].quantity = newQty;
    updated[index].subtotal = newQty * updated[index].price;
    setItems(updated);
  };

  const removeItem = (index: number) => {
    setItems((prev) => prev.filter((_, i) => i !== index));
  };

  const defaultCatalogTotal = items.reduce((acc, it) => acc + (it.price * it.quantity), 0);
  const formGrandTotal =
    customPriceInput && Number(customPriceInput) > 0
      ? Number(customPriceInput)
      : defaultCatalogTotal;

  const openCreateModal = () => {
    setEditingTxId(null);
    setPaymentMethod('TRANSFER');
    setPaymentStatus('PAID');
    setOrderStatus('PROCESSING');
    setNotes('');
    setCustomDate(new Date().toISOString().slice(0, 16));
    setDeliveryDate('');
    setItems([]);
    setCustomPriceInput('');
    setErrorMsg(null);
    setIsCreateModalOpen(true);
  };

  const openEditModal = (tx: TransactionData) => {
    setEditingTxId(tx.id);
    setPaymentMethod(tx.paymentMethod);
    setPaymentStatus(tx.paymentStatus);
    setOrderStatus(tx.orderStatus);
    setNotes(tx.notes || '');
    setCustomDate(
      tx.transactionDate
        ? new Date(tx.transactionDate).toISOString().slice(0, 16)
        : new Date().toISOString().slice(0, 16)
    );
    setDeliveryDate(tx.deliveryDate ? tx.deliveryDate.slice(0, 10) : '');
    setItems(
      tx.items.map((it) => ({
        productId: it.productId || null,
        productSku: it.productSku,
        productName: it.productName,
        price: it.price,
        quantity: it.quantity,
        subtotal: it.subtotal,
        imageUrl: it.product?.images?.[0]?.url || '/images/categories/standing-acrylic.png',
      }))
    );
    setCustomPriceInput(String(tx.totalAmount));
    setErrorMsg(null);
    setIsDetailModalOpen(false);
    setIsCreateModalOpen(true);
  };

  const handleDeleteTransaction = async (tx: TransactionData) => {
    if (
      !confirm(
        `Yakin ingin menghapus transaksi ${tx.invoiceNumber}?\n\nJumlah total penjualan produk terkait akan disesuaikan otomatis.`
      )
    ) {
      return;
    }

    setIsDeletingId(tx.id);
    try {
      const res = await fetch(`/api/admin/transactions/${tx.id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal menghapus transaksi');
      }

      setTransactions((prev) => prev.filter((t) => t.id !== tx.id));
      if (selectedTx?.id === tx.id) {
        setIsDetailModalOpen(false);
        setSelectedTx(null);
      }
      showToast.success('Transaksi Dihapus', `Transaksi ${tx.invoiceNumber} telah dihapus.`);
      router.refresh();
    } catch (err: any) {
      showToast.error('Gagal Menghapus Transaksi', err.message || 'Terjadi kesalahan sistem.');
    } finally {
      setIsDeletingId(null);
    }
  };

  const handleSaveTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0) {
      setErrorMsg('Pilih minimal 1 kategori standing flower pesanan.');
      showToast.warning('Kategori Belum Dipilih', 'Pilih minimal 1 kategori standing flower pesanan.');
      return;
    }

    setIsSaving(true);
    setErrorMsg(null);

    const finalPriceTotal =
      customPriceInput && Number(customPriceInput) > 0
        ? Number(customPriceInput)
        : defaultCatalogTotal;

    const finalItems = items.map((it) => {
      if (items.length === 1) {
        const qty = Math.max(1, it.quantity);
        return {
          ...it,
          price: Math.round(finalPriceTotal / qty),
          subtotal: finalPriceTotal,
        };
      } else {
        const ratio = defaultCatalogTotal > 0 ? finalPriceTotal / defaultCatalogTotal : 1;
        const itemPrice = Math.round(it.price * ratio);
        return {
          ...it,
          price: itemPrice,
          subtotal: itemPrice * it.quantity,
        };
      }
    });

    try {
      const payload = {
        deliveryDate: deliveryDate || null,
        paymentMethod,
        paymentStatus,
        orderStatus,
        notes,
        customDate,
        totalAmount: finalPriceTotal,
        items: finalItems,
      };

      const url = editingTxId
        ? `/api/admin/transactions/${editingTxId}`
        : '/api/admin/transactions';
      const method = editingTxId ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        let message = data.error || 'Gagal menyimpan transaksi';
        if (data.details && typeof data.details === 'object') {
          const detailMessages = Object.entries(data.details)
            .map(([field, msgs]) => `${field}: ${(msgs as string[]).join(', ')}`)
            .join(' | ');
          if (detailMessages) message = `${data.error || 'Validasi gagal'}: ${detailMessages}`;
        }
        throw new Error(message);
      }

      showToast.persistSuccess(
        editingTxId ? 'Transaksi Diperbarui' : 'Transaksi Baru Tercatat',
        `Transaksi ${editingTxId ? 'berhasil diperbarui' : 'baru berhasil disimpan'} ke sistem.`
      );

      setIsCreateModalOpen(false);
      setEditingTxId(null);
      window.location.reload();
    } catch (err: any) {
      const msg = err.message || 'Terjadi kesalahan sistem.';
      setErrorMsg(msg);
      showToast.error('Gagal Menyimpan Transaksi', msg);
    } finally {
      setIsSaving(false);
    }
  };

  // Download Excel Rekap
  const handleDownloadExcel = async () => {
    setIsDownloading(true);
    showToast.info('Mengunduh Rekap...', 'Sedang menyiapkan data transaksi CSV.');
    try {
      const res = await fetch('/api/admin/transactions/export');
      if (!res.ok) throw new Error('Gagal mengunduh rekap transaksi');

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const todayStr = new Date().toISOString().slice(0, 10);
      a.download = `Rekap-Transaksi-AurvellaFlorist-${todayStr}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      showToast.success('Unduhan Selesai', `File ${a.download} berhasil diunduh.`);
    } catch (err: any) {
      showToast.error('Gagal Mengunduh Rekap', err.message || 'Terjadi kesalahan saat download Excel/CSV');
    } finally {
      setIsDownloading(false);
    }
  };

  const formatDate = (iso: string) =>
    new Date(iso).toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });

  const escapeHtml = (s: string) =>
    s
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  // Filtered transactions
  const filtered = transactions.filter((t) => {
    const matchSearch =
      t.invoiceNumber.toLowerCase().includes(search.toLowerCase()) ||
      t.items.some(
        (it) =>
          it.productName.toLowerCase().includes(search.toLowerCase()) ||
          it.productSku.toLowerCase().includes(search.toLowerCase())
      );

    const matchStatus = statusFilter === 'ALL' || t.orderStatus === statusFilter;

    return matchSearch && matchStatus;
  });

  // Pagination calculation
  const totalItems = filtered.length;
  const totalPages = pageSize > 0 ? Math.max(1, Math.ceil(totalItems / pageSize)) : 1;
  const safeCurrentPage = Math.min(Math.max(1, currentPage), totalPages);
  const paginatedTransactions =
    pageSize > 0
      ? filtered.slice((safeCurrentPage - 1) * pageSize, safeCurrentPage * pageSize)
      : filtered;

  // Download Rekap PDF
  const handleDownloadPdf = () => {
    const statusLabelMap: Record<string, string> = {
      PROCESSING: 'Diproses',
      DELIVERING: 'Sedang Dikirim',
      COMPLETED: 'Selesai',
      CANCELLED: 'Dibatalkan',
    };

    const filteredOmset = filtered.reduce((acc, t) => acc + t.totalAmount, 0);
    const filteredPaid = filtered
      .filter((t) => t.paymentStatus === 'PAID')
      .reduce((acc, t) => acc + t.totalAmount, 0);
    const filteredCompleted = filtered.filter((t) => t.orderStatus === 'COMPLETED').length;
    const filteredPcs = filtered.reduce(
      (acc, t) => acc + t.items.reduce((sum, it) => sum + it.quantity, 0),
      0
    );

    const rows = filtered
      .map((tx, idx) => {
        const itemsText = tx.items
          .map(
            (it) =>
              `${escapeHtml(it.productName)} (${escapeHtml(it.productSku)}) × ${it.quantity}`
          )
          .join('<br/>');

        return `<tr>
          <td class="c">${idx + 1}</td>
          <td><b>${escapeHtml(tx.invoiceNumber)}</b></td>
          <td>${formatDate(tx.transactionDate)}</td>
          <td>${tx.deliveryDate ? formatDate(tx.deliveryDate) : '-'}</td>
          <td>${itemsText}</td>
          <td>${escapeHtml(tx.paymentMethod)} (${escapeHtml(tx.paymentStatus)})</td>
          <td>${escapeHtml(statusLabelMap[tx.orderStatus] || tx.orderStatus)}</td>
          <td class="r"><b>${formatRupiah(tx.totalAmount)}</b></td>
        </tr>`;
      })
      .join('');

    const summaryRows: [string, string][] = [
      ['Total Transaksi Penjualan', `${filtered.length} Pesanan`],
      ['Total Rangkaian Standing Flower Terjual', `${filteredPcs} Rangkaian`],
      ['Total Pesanan Selesai (Completed)', `${filteredCompleted} Pesanan`],
      ['Total Pembayaran Lunas (PAID)', formatRupiah(filteredPaid)],
      ['Total Omset Penjualan', formatRupiah(filteredOmset)],
    ];

    const html = `<!doctype html><html><head><meta charset="utf-8" />
      <title>Rekap Transaksi Penjualan - Aurvella Florist</title>
      <style>
        body{font-family:Arial,sans-serif;color:#2D2527;padding:32px;font-size:12px}
        h1{font-size:20px;margin:0 0 4px}
        p{margin:0 0 16px;color:#7A6D72}
        table{width:100%;border-collapse:collapse;margin-bottom:24px}
        th,td{border:1px solid #ddd;padding:6px 8px;text-align:left;vertical-align:top}
        th{background:#f4eef0}
        .r{text-align:right;white-space:nowrap}
        .c{text-align:center}
        .sum td:first-child{width:60%}
        tfoot td{background:#faf6f8;font-weight:bold}
      </style></head><body>
      <h1>Rekap Transaksi Penjualan - Aurvella Florist</h1>
      <p>Dicetak pada ${new Date().toLocaleDateString('id-ID', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      })}</p>
      <table class="sum">${summaryRows
        .map(([l, v]) => `<tr><td>${l}</td><td class="r"><b>${v}</b></td></tr>`)
        .join('')}</table>
      <table>
        <thead>
          <tr>
            <th class="c">No</th>
            <th>No. Invoice</th>
            <th>Tgl Pesanan</th>
            <th>Tgl Pengiriman</th>
            <th>Rincian Produk Standing Flower</th>
            <th>Pembayaran</th>
            <th>Status</th>
            <th class="r">Total Nilai</th>
          </tr>
        </thead>
        <tbody>${rows || '<tr><td colspan="8" class="c">Belum ada data transaksi.</td></tr>'}</tbody>
        ${
          filtered.length > 0
            ? `<tfoot><tr><td colspan="7" class="r">TOTAL OMSET PENJUALAN</td><td class="r">${formatRupiah(
                filteredOmset
              )}</td></tr></tfoot>`
            : ''
        }
      </table>
      <script>window.onload=function(){window.print()}</script>
      </body></html>`;

    const w = window.open('', '_blank');
    if (!w) {
      showToast.error(
        'Gagal Membuka Laporan PDF',
        'Izinkan pop-up pada browser untuk mengunduh rekap PDF.'
      );
      return;
    }
    w.document.open();
    w.document.write(html);
    w.document.close();
  };

  return (
    <div className="space-y-8">
      {/* Page Title & Top CTA Buttons */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs uppercase tracking-widest text-[#B83253] font-bold">
            Modul Penjualan
          </span>
          <h1 className="font-serif text-3xl font-bold text-[#2D2527] mt-1">
            Data Transaksi &amp; Penjualan
          </h1>
          <p className="text-xs sm:text-sm text-[#7A6D72] mt-1">
            Kelola transaksi masuk, alur status pesanan, dan unduh rekap Excel atau PDF.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Download Excel Button */}
          <button
            type="button"
            onClick={handleDownloadExcel}
            disabled={isDownloading}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs text-[#1E7E34] bg-[#E8F8EE] border border-[#28A745]/30 hover:bg-[#D4EDDA] shadow-sm transition-all hover:scale-[1.02] disabled:opacity-50"
          >
            {isDownloading ? (
              <Loader2 className="w-4 h-4 animate-spin text-[#1E7E34]" />
            ) : (
              <Download className="w-4 h-4 text-[#1E7E34]" />
            )}
            <span>Download Rekap Excel</span>
          </button>

          {/* Download PDF Button */}
          <button
            type="button"
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs text-[#B83253] bg-[#FFF0F4] border border-[#B83253]/30 hover:bg-[#FDE2E8] shadow-sm transition-all hover:scale-[1.02]"
          >
            <FileDown className="w-4 h-4 text-[#B83253]" />
            <span>Download Rekap PDF</span>
          </button>

          {/* Input Transaksi Button */}
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-xs text-white bg-gradient-to-r from-[#B83253] to-[#DF4D73] hover:opacity-95 shadow-md shadow-[#B83253]/25 transition-all hover:scale-[1.02]"
          >
            <Plus className="w-4 h-4" />
            <span>Input Transaksi Baru</span>
          </button>
        </div>
      </div>

      {/* KPI Sales Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-white border border-[#EFE4E7] shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#7A6D72]">Total Omset Penjualan</span>
            <div className="w-9 h-9 rounded-xl bg-[#E8F8EE] flex items-center justify-center text-[#28A745]">
              <DollarSign className="w-5 h-5" />
            </div>
          </div>
          <span className="font-serif text-2xl font-bold text-[#2D2527] block mt-2">
            {formatRupiah(totalOmset)}
          </span>
          <span className="text-[11px] text-[#28A745] font-semibold mt-1 flex items-center gap-1">
            <TrendingUp className="w-3.5 h-3.5" />
            Dari {transactions.length} total transaksi tercatat
          </span>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-[#EFE4E7] shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#7A6D72]">Pesanan Selesai</span>
            <div className="w-9 h-9 rounded-xl bg-[#FFF0F4] flex items-center justify-center text-[#B83253]">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </div>
          <span className="font-serif text-2xl font-bold text-[#B83253] block mt-2">
            {totalCompleted} Pesanan
          </span>
          <span className="text-[11px] text-[#7A6D72] mt-1 block">
            {transactions.length - totalCompleted} sedang diproses/berlangsung
          </span>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-[#EFE4E7] shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#7A6D72]">Total Bunga Terjual</span>
            <div className="w-9 h-9 rounded-xl bg-[#FFF9ED] flex items-center justify-center text-[#8E6D14]">
              <Package className="w-5 h-5" />
            </div>
          </div>
          <span className="font-serif text-2xl font-bold text-[#8E6D14] block mt-2">
            {totalPcs} Rangkaian
          </span>
          <span className="text-[11px] text-[#7A6D72] mt-1 block">
            Standing Flower terkirim
          </span>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-[#EFE4E7] shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#7A6D72]">Produk Terlaris</span>
            <div className="w-9 h-9 rounded-xl bg-[#F0F5FF] flex items-center justify-center text-[#2563EB]">
              <Sparkles className="w-5 h-5" />
            </div>
          </div>
          <span className="font-bold text-sm text-[#2D2527] block mt-2 truncate" title={topProduct?.name || '-'}>
            {topProduct?.name || '-'}
          </span>
          <span className="text-[11px] text-[#2563EB] font-bold mt-1 block">
            🔥 Terjual {topProduct?.qty || 0} pcs
          </span>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white rounded-2xl p-4 shadow-sm border border-[#EFE4E7] flex flex-wrap items-center justify-between gap-4">
        <div className="relative flex-1 min-w-[260px]">
          <Search className="w-4 h-4 text-[#8A7E82] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Cari No. Invoice, Nama Produk, atau SKU..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setCurrentPage(1);
            }}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#E8D9DC] text-xs focus:outline-none focus:border-[#B83253]"
          />
        </div>

        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="px-3.5 py-2.5 rounded-xl border border-[#E8D9DC] text-xs bg-white focus:outline-none focus:border-[#B83253]"
          >
            <option value="ALL">Semua Status Pesanan</option>
            <option value="COMPLETED">Selesai (Completed)</option>
            <option value="PROCESSING">Diproses (Processing)</option>
            <option value="DELIVERING">Sedang Dikirim (Delivering)</option>
            <option value="CANCELLED">Dibatalkan (Cancelled)</option>
          </select>
        </div>
      </div>

      {/* Transactions Table */}
      <div className="bg-white rounded-2xl shadow-sm border border-[#EFE4E7] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[#FAF6F8] border-b border-[#EFE4E7] text-[#6B5A60] font-bold uppercase tracking-wider text-[11px]">
                <th className="py-3.5 px-4">Invoice</th>
                <th className="py-3.5 px-4">Waktu Transaksi</th>
                <th className="py-3.5 px-4">Produk Standing Flower</th>
                <th className="py-3.5 px-4">Total Nilai</th>
                <th className="py-3.5 px-4">Status Pesanan</th>
                <th className="py-3.5 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F5E6EA]">
              {paginatedTransactions.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-12 text-[#8A7E82]">
                    Belum ada data transaksi yang sesuai pencarian.
                  </td>
                </tr>
              ) : (
                paginatedTransactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-[#FFF8FA] transition-colors">
                    {/* Invoice & Date */}
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className="font-mono font-bold text-[#B83253] block">
                        {tx.invoiceNumber}
                      </span>
                    </td>

                    {/* Order & Delivery Date */}
                    <td className="py-3 px-4 whitespace-nowrap text-[11px] text-[#4A3E42] space-y-0.5">
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3 h-3 text-[#DFB758]" />
                        <span className="text-[#7A6D72]">Pesanan:</span>
                        <strong>{formatDate(tx.transactionDate)}</strong>
                      </span>
                      <span className="flex items-center gap-1">
                        <Truck className="w-3 h-3 text-[#0284C7]" />
                        <span className="text-[#7A6D72]">Pengiriman:</span>
                        <strong>{tx.deliveryDate ? formatDate(tx.deliveryDate) : '-'}</strong>
                      </span>
                    </td>

                    {/* Products */}
                    <td className="py-3 px-4">
                      <div className="space-y-1">
                        {tx.items.map((item) => (
                          <div key={item.id} className="flex items-center gap-2">
                            <span className="px-1.5 py-0.5 rounded font-mono text-[10px] font-semibold bg-[#FAF3F5] text-[#B83253] border border-[#F5D5DE]">
                              {item.productSku}
                            </span>
                            <span className="font-medium text-[#2D2527] line-clamp-1">
                              {item.productName}
                            </span>
                            <span className="text-[10px] text-[#8E6D14] font-bold">
                              ×{item.quantity}
                            </span>
                          </div>
                        ))}
                      </div>
                    </td>

                    {/* Total Amount */}
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className="font-bold text-[#2D2527] block">
                        {formatRupiah(tx.totalAmount)}
                      </span>
                      <span className="text-[10px] uppercase font-semibold text-[#7A6D72]">
                        {tx.paymentMethod} • {tx.paymentStatus}
                      </span>
                    </td>

                    {/* Status */}
                    <td className="py-3 px-4 whitespace-nowrap">
                      {renderStatusBadge(tx.orderStatus)}
                    </td>

                    {/* Actions */}
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        {/* Alur Aksi Update Status Pesanan */}
                        {tx.orderStatus === 'PROCESSING' && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleUpdateStatus(tx.id, 'DELIVERING')}
                              disabled={isUpdatingStatusId === tx.id}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-white bg-[#0284C7] hover:bg-[#0369A1] shadow-sm hover:scale-[1.02] transition-all disabled:opacity-50"
                              title="Lanjutkan Proses ke Status Dikirim"
                            >
                              {isUpdatingStatusId === tx.id ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Truck className="w-3.5 h-3.5" />
                              )}
                              <span>Lanjutkan Proses</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleCancelOrder(tx.id)}
                              disabled={isUpdatingStatusId === tx.id}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#DC2626] bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FECACA] transition-all disabled:opacity-50"
                              title="Batalkan Pesanan (Cancel)"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Cancel</span>
                            </button>
                          </>
                        )}

                        {tx.orderStatus === 'DELIVERING' && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleUpdateStatus(tx.id, 'COMPLETED')}
                              disabled={isUpdatingStatusId === tx.id}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-white bg-[#16A34A] hover:bg-[#15803D] shadow-sm hover:scale-[1.02] transition-all disabled:opacity-50"
                              title="Lanjutkan Proses ke Status Selesai"
                            >
                              {isUpdatingStatusId === tx.id ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              )}
                              <span>Lanjutkan Proses</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleCancelOrder(tx.id)}
                              disabled={isUpdatingStatusId === tx.id}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#DC2626] bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FECACA] transition-all disabled:opacity-50"
                              title="Batalkan Pesanan (Cancel)"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Cancel</span>
                            </button>
                          </>
                        )}

                        {tx.orderStatus === 'CANCELLED' && (
                          <button
                            type="button"
                            onClick={() => handleUpdateStatus(tx.id, 'PROCESSING')}
                            disabled={isUpdatingStatusId === tx.id}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#7A6D72] bg-[#F5F5F5] hover:bg-[#E5E5E5] border border-[#E5E5E5] transition-all disabled:opacity-50"
                            title="Pulihkan pesanan ke status Diproses"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Pulihkan</span>
                          </button>
                        )}

                        {/* Divider */}
                        <div className="h-4 w-px bg-[#E8D9DC] mx-1" />

                        <button
                          type="button"
                          onClick={() => {
                            setSelectedTx(tx);
                            setIsDetailModalOpen(true);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#B83253] bg-[#FAF3F5] hover:bg-[#FDE2E8] transition-colors"
                          title="Lihat Nota & Rincian Transaksi"
                        >
                          <Receipt className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">Nota</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => openEditModal(tx)}
                          className="p-1.5 rounded-lg border border-[#E8D9DC] text-[#4A3E42] hover:bg-[#FFF5F7] hover:text-[#B83253] transition-colors"
                          title="Edit Transaksi"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDeleteTransaction(tx)}
                          disabled={isDeletingId === tx.id}
                          className="p-1.5 rounded-lg border border-[#E8D9DC] text-[#EF4444] hover:bg-[#FEE2E2] disabled:opacity-50 transition-colors"
                          title="Hapus Transaksi"
                        >
                          {isDeletingId === tx.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer Controls */}
        <div className="p-4 border-t border-[#F0E4E7] bg-[#FAF8F8] flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#6B5E63]">
          {/* Left: Info & Rows per page selector */}
          <div className="flex flex-wrap items-center gap-3">
            <span>
              Menampilkan{' '}
              <strong className="text-[#2D2527]">
                {totalItems === 0
                  ? 0
                  : pageSize > 0
                  ? `${(safeCurrentPage - 1) * pageSize + 1} - ${Math.min(
                      safeCurrentPage * pageSize,
                      totalItems
                    )}`
                  : `1 - ${totalItems}`}
              </strong>{' '}
              dari <strong className="text-[#2D2527]">{totalItems}</strong> transaksi
            </span>

            <div className="flex items-center gap-1.5 border-l border-gray-300 pl-3">
              <span>Baris per halaman:</span>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="px-2 py-1 rounded-lg border border-gray-300 bg-white text-xs font-semibold focus:outline-none focus:border-[#B83253]"
              >
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
                <option value={0}>Semua ({totalItems})</option>
              </select>
            </div>
          </div>

          {/* Right: Page Buttons */}
          {totalPages > 1 && pageSize > 0 && (
            <div className="flex items-center gap-1">
              {/* First Page */}
              <button
                type="button"
                onClick={() => setCurrentPage(1)}
                disabled={safeCurrentPage === 1}
                className="p-1.5 rounded-lg border border-gray-200 bg-white hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                title="Halaman Pertama"
              >
                <ChevronsLeft className="w-3.5 h-3.5" />
              </button>

              {/* Prev Page */}
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={safeCurrentPage === 1}
                className="p-1.5 rounded-lg border border-gray-200 bg-white hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                title="Halaman Sebelumnya"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>

              {/* Page Number Chips */}
              <div className="flex items-center gap-1 px-1">
                {Array.from({ length: totalPages }, (_, i) => i + 1)
                  .filter((p) => {
                    return (
                      p === 1 ||
                      p === totalPages ||
                      Math.abs(p - safeCurrentPage) <= 2
                    );
                  })
                  .map((p, idx, arr) => {
                    const prevP = arr[idx - 1];
                    const hasGap = prevP && p - prevP > 1;

                    return (
                      <React.Fragment key={p}>
                        {hasGap && <span className="px-1 text-gray-400">...</span>}
                        <button
                          type="button"
                          onClick={() => setCurrentPage(p)}
                          className={`w-7 h-7 rounded-lg font-bold text-xs transition-all ${
                            p === safeCurrentPage
                              ? 'bg-[#B83253] text-white shadow-xs'
                              : 'bg-white hover:bg-gray-100 border border-gray-200 text-[#4A3E42]'
                          }`}
                        >
                          {p}
                        </button>
                      </React.Fragment>
                    );
                  })}
              </div>

              {/* Next Page */}
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={safeCurrentPage === totalPages}
                className="p-1.5 rounded-lg border border-gray-200 bg-white hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                title="Halaman Berikutnya"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>

              {/* Last Page */}
              <button
                type="button"
                onClick={() => setCurrentPage(totalPages)}
                disabled={safeCurrentPage === totalPages}
                className="p-1.5 rounded-lg border border-gray-200 bg-white hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                title="Halaman Terakhir"
              >
                <ChevronsRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* MODAL 1: INPUT TRANSAKSI BARU */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl border border-[#F0E4E7] my-8 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-[#F5E6EA] mb-6">
              <div>
                <h2 className="font-serif text-xl font-bold text-[#2D2527]">
                  {editingTxId ? 'Edit Data Transaksi Penjualan' : 'Input Transaksi Penjualan Baru'}
                </h2>
                <span className="text-xs text-[#7A6D72]">
                  {editingTxId
                    ? 'Perbarui kategori pesanan atau waktu transaksi.'
                    : 'Pilih kategori standing flower pesanan dan isi waktu transaksi.'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setIsCreateModalOpen(false)}
                className="p-2 rounded-xl text-[#7A6D72] hover:bg-[#FAF3F5]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {errorMsg && (
              <div className="mb-6 p-4 rounded-xl bg-[#FDEEEF] text-[#B83253] text-xs font-medium">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleSaveTransaction} className="space-y-6 text-xs">
              {/* SECTION: CATEGORY SELECTION */}
              <div className="p-4 rounded-2xl bg-[#FFF8FA] border border-[#F8E1E7] space-y-4">
                <div>
                  <span className="font-bold text-[#B83253] text-xs uppercase tracking-wider block">
                    1. Pilih Kategori Standing Flower
                  </span>
                  <span className="text-[11px] text-[#7A6D72]">
                    Pilih kategori standing flower yang dipesan oleh pelanggan.
                  </span>
                </div>

                {/* Dropdown Select & Quick Buttons */}
                <div className="space-y-2">
                  <label className="block font-semibold text-[#4A3E42] text-xs">
                    Kategori Standing Flower <span className="text-[#B83253]">*</span>
                  </label>
                  <select
                    value=""
                    onChange={(e) => handleSelectCategory(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E8D9DC] text-xs bg-white font-medium text-[#2D2527] focus:outline-none focus:border-[#B83253]"
                  >
                    <option value="">-- Klik untuk Pilih Kategori Bunga --</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>

                  {/* Quick Select Category Badges */}
                  <div className="flex flex-wrap gap-2 pt-1">
                    {categories.map((c) => {
                      const isSelected = items.some(
                        (it) => it.categoryId === c.id || it.productName === c.name
                      );
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => handleSelectCategory(c.id)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 ${
                            isSelected
                              ? 'bg-[#B83253] text-white shadow-xs scale-[1.02]'
                              : 'bg-white border border-[#E8D9DC] text-[#4A3E42] hover:bg-[#FAF3F5] hover:border-[#B83253]'
                          }`}
                        >
                          <span>{c.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Selected Category in Form */}
                <div className="space-y-3 pt-2 border-t border-[#F5D5DE]">
                  <span className="font-semibold text-[#4A3E42] block text-xs">
                    Kategori Terpilih ({items.length}):
                  </span>

                  {items.length === 0 ? (
                    <div className="p-4 rounded-xl bg-white text-center text-[#8A7E82] border border-dashed border-[#E8D9DC]">
                      Belum ada kategori yang dipilih. Silakan pilih kategori standing flower di atas.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {items.map((it, idx) => (
                        <div
                          key={it.categoryId || it.productSku || idx}
                          className="p-3 rounded-xl bg-white border border-[#E8D9DC] flex items-center justify-between gap-3 shadow-xs"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-10 h-10 rounded-lg overflow-hidden relative bg-[#FAF6F8] shrink-0 border border-[#F4E6EB]">
                              <SkeletonImage
                                src={it.imageUrl || '/images/categories/standing-acrylic.png'}
                                alt={it.productName}
                                fill
                                sizes="40px"
                                className="object-cover"
                              />
                            </div>
                            <div className="min-w-0">
                              <span className="font-bold text-[#2D2527] block truncate text-xs">
                                {it.productName}
                              </span>
                              <span className="text-[10px] font-mono text-[#7A6D72]">
                                Kategori Standing Flower
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-3 shrink-0">
                            <div className="flex items-center border border-[#E8D9DC] rounded-lg overflow-hidden">
                              <button
                                type="button"
                                onClick={() => updateItemQty(idx, it.quantity - 1)}
                                className="px-2 py-1 bg-[#FAF6F8] hover:bg-[#F5E6EA] text-xs font-bold"
                              >
                                -
                              </button>
                              <span className="px-3 py-1 font-bold text-xs">
                                {it.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => updateItemQty(idx, it.quantity + 1)}
                                className="px-2 py-1 bg-[#FAF6F8] hover:bg-[#F5E6EA] text-xs font-bold"
                              >
                                +
                              </button>
                            </div>

                            <button
                              type="button"
                              onClick={() => removeItem(idx)}
                              className="p-1 rounded text-[#EF4444] hover:bg-[#FDEEEF]"
                              title="Hapus kategori"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}

                      {/* Form Input Harga Pesanan */}
                      <div className="p-3.5 rounded-xl bg-white border border-[#E8D9DC] space-y-1.5">
                        <label className="block font-semibold text-[#4A3E42] text-xs">
                          Harga Pesanan (Rp)
                        </label>
                        <div className="relative">
                          <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-[#7A6D72]">
                            Rp
                          </span>
                          <input
                            type="text"
                            inputMode="numeric"
                            placeholder={
                              defaultCatalogTotal > 0
                                ? defaultCatalogTotal.toLocaleString('id-ID')
                                : 'Contoh: 550.000'
                            }
                            value={
                              customPriceInput
                                ? Number(customPriceInput).toLocaleString('id-ID')
                                : ''
                            }
                            onChange={(e) =>
                              setCustomPriceInput(e.target.value.replace(/\D/g, ''))
                            }
                            className="w-full pl-10 pr-4 py-2 rounded-xl border border-[#E8D9DC] text-xs font-bold text-[#2D2527] bg-[#FAF8F9] focus:bg-white focus:outline-none focus:border-[#B83253]"
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* SECTION: CUSTOMER & ORDER DETAILS */}
              <div className="space-y-4">
                <span className="font-bold text-[#B83253] text-xs uppercase tracking-wider block">
                  2. Waktu Transaksi
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-semibold text-[#4A3E42] mb-1">
                      Tanggal Pesanan
                    </label>
                    <input
                      type="datetime-local"
                      value={customDate}
                      onChange={(e) => setCustomDate(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border border-[#E8D9DC] text-xs focus:outline-none focus:border-[#B83253]"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-[#4A3E42] mb-1">
                      Tanggal Pengiriman
                    </label>
                    <input
                      type="date"
                      value={deliveryDate}
                      onChange={(e) => setDeliveryDate(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border border-[#E8D9DC] text-xs focus:outline-none focus:border-[#B83253]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-semibold text-[#4A3E42] mb-1">
                      Metode Pembayaran
                    </label>
                    <select
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border border-[#E8D9DC] text-xs bg-white focus:outline-none focus:border-[#B83253]"
                    >
                      <option value="TRANSFER">Transfer Bank</option>
                      <option value="QRIS">QRIS</option>
                      <option value="SHOPEE">Shopee Pay / App</option>
                      <option value="CASH">Tunai (Cash)</option>
                    </select>
                  </div>

                </div>

                {editingTxId && (
                  <div className="flex items-center justify-between p-3 rounded-xl bg-[#FAF6F8] border border-[#F2E4E8]">
                    <span className="text-xs text-[#7A6D72] font-semibold">Status Pesanan Saat Ini:</span>
                    <div className="flex items-center gap-2">
                      {renderStatusBadge(orderStatus)}
                      <span className="text-[10px] text-[#8A7E82] hidden sm:inline">
                        (Status diubah melalui tombol aksi pada tabel atau nota)
                      </span>
                    </div>
                  </div>
                )}

                <div>
                  <label className="block font-semibold text-[#4A3E42] mb-1">
                    Catatan Khusus Florist (Opsional)
                  </label>
                  <input
                    type="text"
                    placeholder="Contoh: Kirim sebelum jam 09.00 pagi. Foto standing di lokasi."
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-[#E8D9DC] text-xs focus:outline-none focus:border-[#B83253]"
                  />
                </div>
              </div>

              {/* Submit Button */}
              <div className="pt-4 border-t border-[#F5E6EA] flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="px-5 py-2.5 rounded-xl border border-[#E8D9DC] font-semibold text-[#6B5A60] hover:bg-[#FAF6F8]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSaving || items.length === 0}
                  className="px-6 py-2.5 rounded-xl font-bold text-white bg-gradient-to-r from-[#B83253] to-[#DF4D73] hover:opacity-95 shadow-md shadow-[#B83253]/25 disabled:opacity-50 flex items-center gap-2"
                >
                  {isSaving && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{editingTxId ? 'Simpan Perubahan' : 'Simpan Transaksi'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: DETAIL NOTA TRANSAKSI */}
      {isDetailModalOpen && selectedTx && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border border-[#F0E4E7] my-8">
            <div className="flex items-center justify-between pb-4 border-b border-[#F5E6EA] mb-6">
              <div>
                <span className="font-mono text-xs font-bold text-[#B83253]">
                  {selectedTx.invoiceNumber}
                </span>
                <h2 className="font-serif text-lg font-bold text-[#2D2527]">
                  Detail Nota Transaksi
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsDetailModalOpen(false)}
                className="p-2 rounded-xl text-[#7A6D72] hover:bg-[#FAF3F5]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div className="p-3.5 rounded-xl bg-[#FFF8FA] border border-[#F8E1E7] space-y-2">
                <div className="flex justify-between">
                  <span className="text-[#7A6D72]">Tanggal Pesanan:</span>
                  <span>{formatDate(selectedTx.transactionDate)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#7A6D72]">Tanggal Pengiriman:</span>
                  <span>{selectedTx.deliveryDate ? formatDate(selectedTx.deliveryDate) : '-'}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-[#7A6D72]">Metode Pembayaran:</span>
                  <span className="font-semibold text-[#4A3E42]">
                    {selectedTx.paymentMethod} ({selectedTx.paymentStatus})
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-[#7A6D72]">Status Pesanan:</span>
                  <div>{renderStatusBadge(selectedTx.orderStatus)}</div>
                </div>
              </div>

              {/* Status Workflow Action Box */}
              <div className="p-3.5 rounded-2xl bg-[#FAF6F8] border border-[#F2E4E8] space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#4A3E42]">Alur Status Pesanan</span>
                  <span className="text-[11px] text-[#7A6D72]">
                    {selectedTx.orderStatus === 'PROCESSING' && 'Tahap 1: Persiapan Rangkaian'}
                    {selectedTx.orderStatus === 'DELIVERING' && 'Tahap 2: Pengantaran Kurir'}
                    {selectedTx.orderStatus === 'COMPLETED' && 'Tahap 3: Pesanan Selesai'}
                    {selectedTx.orderStatus === 'CANCELLED' && 'Status: Dibatalkan'}
                  </span>
                </div>

                {selectedTx.orderStatus === 'PROCESSING' && (
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => handleUpdateStatus(selectedTx.id, 'DELIVERING')}
                      disabled={isUpdatingStatusId === selectedTx.id}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-white bg-[#0284C7] hover:bg-[#0369A1] shadow-sm transition-all disabled:opacity-50"
                    >
                      {isUpdatingStatusId === selectedTx.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Truck className="w-3.5 h-3.5" />
                      )}
                      <span>Lanjutkan Proses (Kirim)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCancelOrder(selectedTx.id)}
                      disabled={isUpdatingStatusId === selectedTx.id}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold text-[#DC2626] bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FECACA] transition-all disabled:opacity-50"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Batalkan (Cancel)</span>
                    </button>
                  </div>
                )}

                {selectedTx.orderStatus === 'DELIVERING' && (
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => handleUpdateStatus(selectedTx.id, 'COMPLETED')}
                      disabled={isUpdatingStatusId === selectedTx.id}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-white bg-[#16A34A] hover:bg-[#15803D] shadow-sm transition-all disabled:opacity-50"
                    >
                      {isUpdatingStatusId === selectedTx.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      )}
                      <span>Lanjutkan Proses (Selesai)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCancelOrder(selectedTx.id)}
                      disabled={isUpdatingStatusId === selectedTx.id}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold text-[#DC2626] bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FECACA] transition-all disabled:opacity-50"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Batalkan (Cancel)</span>
                    </button>
                  </div>
                )}

                {selectedTx.orderStatus === 'COMPLETED' && (
                  <div className="p-2.5 rounded-xl bg-[#E8F8EE] border border-[#C3E6CB] flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#1E7E34] shrink-0" />
                    <span className="font-bold text-[#1E7E34] text-xs">Pesanan telah berhasil diselesaikan.</span>
                  </div>
                )}

                {selectedTx.orderStatus === 'CANCELLED' && (
                  <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA]">
                    <div className="flex items-center gap-2">
                      <XCircle className="w-4 h-4 text-[#DC2626] shrink-0" />
                      <span className="font-bold text-[#DC2626] text-xs">Pesanan dibatalkan.</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleUpdateStatus(selectedTx.id, 'PROCESSING')}
                      disabled={isUpdatingStatusId === selectedTx.id}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#7A6D72] bg-white border border-[#E5E5E5] hover:bg-[#F5F5F5] transition-all"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Pulihkan ke Diproses</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Items List */}
              <div className="border-t border-[#F5E6EA] pt-3">
                <span className="font-bold text-[#4A3E42] block mb-2">Item Rangkaian:</span>
                <div className="space-y-2">
                  {selectedTx.items.map((item) => (
                    <div key={item.id} className="flex justify-between items-center">
                      <div>
                        <span className="font-bold text-[#2D2527] block">{item.productName}</span>
                        <span className="text-[10px] text-[#7A6D72] font-mono">
                          {item.productSku} • {formatRupiah(item.price)} × {item.quantity}
                        </span>
                      </div>
                      <span className="font-bold text-[#B83253]">{formatRupiah(item.subtotal)}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="border-t border-[#F5E6EA] pt-3 flex justify-between items-center font-bold text-sm text-[#2D2527]">
                <span>Total Tagihan:</span>
                <span className="text-[#B83253] text-base">{formatRupiah(selectedTx.totalAmount)}</span>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap justify-between items-center gap-2 pt-4 border-t border-[#F5E6EA]">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => openEditModal(selectedTx)}
                  className="px-3.5 py-2 rounded-xl border border-[#E8D9DC] text-[#4A3E42] hover:bg-[#FFF5F7] hover:text-[#B83253] font-semibold text-xs flex items-center gap-1.5 transition-colors"
                >
                  <Edit2 className="w-3.5 h-3.5 text-[#B83253]" />
                  <span>Edit Transaksi</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteTransaction(selectedTx)}
                  disabled={isDeletingId === selectedTx.id}
                  className="px-3.5 py-2 rounded-xl border border-[#E8D9DC] text-[#EF4444] hover:bg-[#FEE2E2] font-semibold text-xs flex items-center gap-1.5 disabled:opacity-50 transition-colors"
                >
                  {isDeletingId === selectedTx.id ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="w-3.5 h-3.5" />
                  )}
                  <span>Hapus Transaksi</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setIsDetailModalOpen(false)}
                className="px-5 py-2 rounded-xl bg-[#FAF3F5] text-[#B83253] font-bold text-xs hover:bg-[#FDE2E8]"
              >
                Tutup Nota
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
