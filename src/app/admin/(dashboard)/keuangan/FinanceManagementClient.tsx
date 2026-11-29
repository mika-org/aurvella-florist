'use client';

import React, { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Plus,
  Search,
  FileDown,
  X,
  Loader2,
  Trash2,
  Edit2,
  Banknote,
  Wallet,
  TrendingUp,
  ArrowUpRight,
  ArrowDownRight,
  CheckCircle2,
  Calendar,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  ShieldCheck,
  AlertTriangle,
  AlertCircle,
  Filter,
  Sparkles,
} from 'lucide-react';
import { formatRupiah } from '@/lib/utils';
import { useToast } from '@/context/AdminToastContext';
import {
  FINANCE_TYPE_LABEL,
  balanceStatus,
  computeSummary,
  entryValue,
  expenseStatus,
  netProfitStatus,
  omsetStatus,
  type FinanceEntryData,
  type FinanceType,
  type StatusLevel,
} from '@/lib/finance';

interface Props {
  initialEntries: FinanceEntryData[];
}

const STATUS_STYLE: Record<StatusLevel, { badge: string; border: string; bg: string }> = {
  SANGAT_BAIK: {
    badge: 'bg-[#B9F36B] border-[#7BC62A] text-[#1F4D0A]',
    border: 'border-[#7BC62A]/40',
    bg: 'bg-[#F4FDF0]',
  },
  BAIK: {
    badge: 'bg-[#CFF0C4] border-[#8FCB7E] text-[#1E5B12]',
    border: 'border-[#8FCB7E]/40',
    bg: 'bg-[#F7FCF5]',
  },
  CUKUP: {
    badge: 'bg-[#C5E5FF] border-[#6BB4E0] text-[#0B3F63]',
    border: 'border-[#6BB4E0]/40',
    bg: 'bg-[#F2F9FF]',
  },
  AMAN: {
    badge: 'bg-[#BFE3FA] border-[#6BB4E0] text-[#0B3F63]',
    border: 'border-[#6BB4E0]/40',
    bg: 'bg-[#F0F8FF]',
  },
  KURANG_BAIK: {
    badge: 'bg-[#FFE7A8] border-[#E8C25A] text-[#7A5600]',
    border: 'border-[#E8C25A]/40',
    bg: 'bg-[#FFFDF5]',
  },
  OVER: {
    badge: 'bg-[#FF8A8A] border-[#E04848] text-[#5E0B0B]',
    border: 'border-[#E04848]/40',
    bg: 'bg-[#FFF5F5]',
  },
};

const TYPE_BADGE: Record<FinanceType, string> = {
  SALES_INCOME: 'bg-[#E8F8EE] text-[#1E7E34] border-[#C3E6CB]',
  OTHER_INCOME: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]',
  EXPENSE: 'bg-[#FEF2F2] text-[#DC2626] border-[#FECACA]',
};

const MONTH_NAMES = [
  { value: '01', label: 'Januari' },
  { value: '02', label: 'Februari' },
  { value: '03', label: 'Maret' },
  { value: '04', label: 'April' },
  { value: '05', label: 'Mei' },
  { value: '06', label: 'Juni' },
  { value: '07', label: 'Juli' },
  { value: '08', label: 'Agustus' },
  { value: '09', label: 'September' },
  { value: '10', label: 'Oktober' },
  { value: '11', label: 'November' },
  { value: '12', label: 'Desember' },
];

const todayInput = () => new Date().toISOString().slice(0, 10);

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' });

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

type DateFilterMode = 'ALL' | 'THIS_MONTH' | 'MONTH_YEAR' | 'RANGE';

export default function FinanceManagementClient({ initialEntries }: Props) {
  const router = useRouter();
  const { showToast } = useToast();
  const [entries, setEntries] = useState<FinanceEntryData[]>(initialEntries);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | FinanceType>('ALL');

  // Date Filter State
  const [dateFilterMode, setDateFilterMode] = useState<DateFilterMode>('ALL');
  const now = new Date();
  const defaultYear = String(now.getFullYear());
  const defaultMonth = String(now.getMonth() + 1).padStart(2, '0');
  const [selectedMonth, setSelectedMonth] = useState<string>(defaultMonth);
  const [selectedYear, setSelectedYear] = useState<string>(defaultYear);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Modal / form State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formType, setFormType] = useState<FinanceType>('SALES_INCOME');
  const [revenue, setRevenue] = useState('');
  const [cost, setCost] = useState('');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [entryDate, setEntryDate] = useState(todayInput());
  const [isSaving, setIsSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Available years from entries
  const availableYears = useMemo(() => {
    const currentY = now.getFullYear();
    const yearsSet = new Set<number>([currentY]);
    entries.forEach((e) => {
      const y = parseInt(e.entryDate.slice(0, 4), 10);
      if (!isNaN(y)) yearsSet.add(y);
    });
    return Array.from(yearsSet).sort((a, b) => b - a);
  }, [entries, now]);

  // Date Filtered Entries (for Summary & Status)
  const dateFilteredEntries = useMemo(() => {
    const currentY = now.getFullYear();
    const currentM = String(now.getMonth() + 1).padStart(2, '0');

    return entries.filter((e) => {
      const dStr = e.entryDate.slice(0, 10);
      if (dateFilterMode === 'THIS_MONTH') {
        return dStr.startsWith(`${currentY}-${currentM}`);
      }
      if (dateFilterMode === 'MONTH_YEAR') {
        if (selectedYear !== 'ALL' && !dStr.startsWith(selectedYear)) return false;
        if (selectedMonth !== 'ALL' && dStr.slice(5, 7) !== selectedMonth) return false;
        return true;
      }
      if (dateFilterMode === 'RANGE') {
        if (startDate && dStr < startDate) return false;
        if (endDate && dStr > endDate) return false;
        return true;
      }
      return true;
    });
  }, [entries, dateFilterMode, selectedMonth, selectedYear, startDate, endDate, now]);

  // Summary computed based on active date period
  const summary = useMemo(() => computeSummary(dateFilteredEntries), [dateFilteredEntries]);

  // Financial health status items
  const statuses = useMemo(
    () => [
      {
        key: 'omset',
        title: 'OMSET PENJUALAN',
        value: summary.totalOmset,
        result: omsetStatus(summary.totalOmset),
        guide: '>100 Jt: Sangat Baik • 50-100 Jt: Baik • <50 Jt: Kurang Baik',
        icon: TrendingUp,
      },
      {
        key: 'net',
        title: 'NETT PROFIT',
        value: summary.netProfit,
        result: netProfitStatus(summary.netProfit),
        guide: '>25 Jt: Sangat Baik • 15-25 Jt: Baik • 10-15 Jt: Cukup • <10 Jt: Kurang Baik',
        icon: Banknote,
      },
      {
        key: 'saldo',
        title: 'SALDO REKENING',
        value: summary.balance,
        result: balanceStatus(summary.balance),
        guide: '>50 Jt: Aman • 20-50 Jt: Baik • <20 Jt: Kurang Baik',
        icon: Wallet,
      },
      {
        key: 'out',
        title: 'PENGELUARAN',
        value: summary.totalExpense,
        result: expenseStatus(summary.totalExpense),
        guide: '<10 Jt: Sangat Baik • 10-20 Jt: Kurang Baik • >20 Jt: Over',
        icon: ArrowDownRight,
      },
    ],
    [summary]
  );

  // Full filtered list (date filter + search + type filter)
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return dateFilteredEntries.filter((e) => {
      const matchSearch =
        !q ||
        e.description.toLowerCase().includes(q) ||
        FINANCE_TYPE_LABEL[e.type].toLowerCase().includes(q);
      const matchType = typeFilter === 'ALL' || e.type === typeFilter;
      return matchSearch && matchType;
    });
  }, [dateFilteredEntries, search, typeFilter]);

  // Pagination calculation
  const totalItems = filtered.length;
  const totalPages = pageSize > 0 ? Math.max(1, Math.ceil(totalItems / pageSize)) : 1;
  const safeCurrentPage = Math.min(Math.max(1, currentPage), totalPages);
  const paginatedEntries =
    pageSize > 0
      ? filtered.slice((safeCurrentPage - 1) * pageSize, safeCurrentPage * pageSize)
      : filtered;

  // Active filter label helper
  const getActiveFilterLabel = () => {
    if (dateFilterMode === 'THIS_MONTH') {
      const currentMonthLabel = MONTH_NAMES.find((m) => m.value === defaultMonth)?.label;
      return `Bulan Ini (${currentMonthLabel} ${defaultYear})`;
    }
    if (dateFilterMode === 'MONTH_YEAR') {
      const monthLabel =
        selectedMonth === 'ALL'
          ? 'Semua Bulan'
          : MONTH_NAMES.find((m) => m.value === selectedMonth)?.label || selectedMonth;
      const yearLabel = selectedYear === 'ALL' ? 'Semua Tahun' : selectedYear;
      return `${monthLabel} ${yearLabel}`;
    }
    if (dateFilterMode === 'RANGE') {
      if (startDate && endDate) return `${formatDate(startDate)} - ${formatDate(endDate)}`;
      if (startDate) return `Mulai ${formatDate(startDate)}`;
      if (endDate) return `Sampai ${formatDate(endDate)}`;
      return 'Rentang Tanggal Kustom';
    }
    return 'Semua Waktu';
  };

  const resetDateFilters = () => {
    setDateFilterMode('ALL');
    setSelectedMonth(defaultMonth);
    setSelectedYear(defaultYear);
    setStartDate('');
    setEndDate('');
    setCurrentPage(1);
  };

  const resetForm = () => {
    setFormType('SALES_INCOME');
    setRevenue('');
    setCost('');
    setAmount('');
    setDescription('');
    setEntryDate(todayInput());
    setErrorMsg(null);
  };

  const openCreateModal = () => {
    resetForm();
    setEditingId(null);
    setIsModalOpen(true);
  };

  const openEditModal = (e: FinanceEntryData) => {
    setEditingId(e.id);
    setFormType(e.type);
    setRevenue(e.type === 'SALES_INCOME' ? String(e.revenue) : '');
    setCost(e.type === 'SALES_INCOME' ? String(e.cost) : '');
    setAmount(e.type !== 'SALES_INCOME' ? String(e.amount) : '');
    setDescription(e.description);
    setEntryDate(e.entryDate.slice(0, 10));
    setErrorMsg(null);
    setIsModalOpen(true);
  };

  const handleSave = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setIsSaving(true);
    setErrorMsg(null);

    const payload =
      formType === 'SALES_INCOME'
        ? { type: formType, revenue: Number(revenue), cost: Number(cost || 0), description, entryDate }
        : { type: formType, amount: Number(amount), description, entryDate };

    try {
      const res = await fetch(editingId ? `/api/admin/finance/${editingId}` : '/api/admin/finance', {
        method: editingId ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan transaksi keuangan');

      const saved: FinanceEntryData = data.entry;
      setEntries((prev) => {
        const next = editingId
          ? prev.map((x) => (x.id === editingId ? saved : x))
          : [saved, ...prev];
        return next.sort((a, b) => b.entryDate.localeCompare(a.entryDate));
      });
      showToast.success(
        editingId ? 'Data Keuangan Diperbarui' : 'Transaksi Keuangan Tercatat',
        'Data keuangan berhasil disimpan.'
      );
      setIsModalOpen(false);
      setEditingId(null);
      router.refresh();
    } catch (err: any) {
      const msg = err.message || 'Terjadi kesalahan sistem.';
      setErrorMsg(msg);
      showToast.error('Gagal Menyimpan', msg);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (e: FinanceEntryData) => {
    if (!confirm(`Yakin ingin menghapus data "${e.description}"?`)) return;
    setDeletingId(e.id);
    try {
      const res = await fetch(`/api/admin/finance/${e.id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menghapus data keuangan');
      setEntries((prev) => prev.filter((x) => x.id !== e.id));
      showToast.success('Data Dihapus', 'Data keuangan telah dihapus.');
      router.refresh();
    } catch (err: any) {
      showToast.error('Gagal Menghapus', err.message || 'Terjadi kesalahan sistem.');
    } finally {
      setDeletingId(null);
    }
  };

  // Unduh PDF Siap Cetak
  const handleDownloadPdf = () => {
    const rows = filtered
      .map(
        (e) => `<tr>
          <td>${FINANCE_TYPE_LABEL[e.type]}</td>
          <td>${formatDate(e.entryDate)}</td>
          <td>${escapeHtml(e.description)}</td>
          <td class="r">${formatRupiah(entryValue(e))}</td>
        </tr>`
      )
      .join('');

    const summaryRows: [string, number][] = [
      ['Total Omset Penjualan', summary.totalOmset],
      ['Total HPP & BOP', summary.totalCost],
      ['Pemasukan Lainnya', summary.totalOtherIncome],
      ['Total Nett Profit', summary.netProfit],
      ['Total Pengeluaran', summary.totalExpense],
      ['Total Saldo di Rekening Bisnis', summary.balance],
    ];

    const statusRows = statuses
      .map(
        (s) =>
          `<tr><td>${s.title}</td><td><b>${formatRupiah(s.value)}</b></td><td><b>${s.result.label}</b></td></tr>`
      )
      .join('');

    const html = `<!doctype html><html><head><meta charset="utf-8" />
      <title>Laporan Keuangan Aurvella Florist - ${escapeHtml(getActiveFilterLabel())}</title>
      <style>
        body{font-family:Arial,sans-serif;color:#2D2527;padding:32px;font-size:12px}
        h1{font-size:20px;margin:0 0 4px} p{margin:0 0 16px;color:#7A6D72}
        table{width:100%;border-collapse:collapse;margin-bottom:24px}
        th,td{border:1px solid #ddd;padding:6px 8px;text-align:left}
        th{background:#f4eef0} .r{text-align:right}
        .sum td:first-child{width:60%}
      </style></head><body>
      <h1>Laporan Keuangan - Aurvella Florist</h1>
      <p>Periode: <b>${escapeHtml(getActiveFilterLabel())}</b> | Dicetak: ${formatDate(
      new Date().toISOString()
    )}</p>

      <h3>Ringkasan Status Keuangan</h3>
      <table>
        <thead><tr><th>Indikator</th><th>Nilai</th><th>Status Evaluasi</th></tr></thead>
        <tbody>${statusRows}</tbody>
      </table>

      <h3>Ringkasan Rekap Angka</h3>
      <table class="sum">${summaryRows
        .map(([l, v]) => `<tr><td>${l}</td><td class="r"><b>${formatRupiah(v)}</b></td></tr>`)
        .join('')}</table>

      <h3>Rincian Riwayat Transaksi (${filtered.length} Transaksi)</h3>
      <table><thead><tr><th>Status</th><th>Waktu Transaksi</th><th>Keterangan</th><th class="r">Total Nilai</th></tr></thead>
      <tbody>${rows || '<tr><td colspan="4">Belum ada data.</td></tr>'}</tbody></table>
      <script>window.onload=function(){window.print()}</script>
      </body></html>`;

    const w = window.open('', '_blank');
    if (!w) {
      showToast.error('Gagal Membuka Laporan', 'Izinkan pop-up pada browser untuk mengunduh PDF.');
      return;
    }
    w.document.open();
    w.document.write(html);
    w.document.close();
  };

  const summaryCards = [
    { label: 'Total Omset Penjualan', value: summary.totalOmset, icon: TrendingUp, tone: 'text-[#28A745] bg-[#E8F8EE]' },
    { label: 'Total HPP & BOP', value: summary.totalCost, icon: Wallet, tone: 'text-[#8E6D14] bg-[#FFF9ED]' },
    { label: 'Total Nett Profit', value: summary.netProfit, icon: Banknote, tone: 'text-[#2563EB] bg-[#F0F5FF]' },
    { label: 'Total Pemasukan Lainnya', value: summary.totalOtherIncome, icon: ArrowUpRight, tone: 'text-[#1D4ED8] bg-[#EFF6FF]' },
    { label: 'Total Saldo di Rekening Bisnis', value: summary.balance, icon: Wallet, tone: 'text-[#B83253] bg-[#FFF0F4]' },
    { label: 'Total Pengeluaran', value: summary.totalExpense, icon: ArrowDownRight, tone: 'text-[#DC2626] bg-[#FEF2F2]' },
  ];

  const inputCls =
    'w-full px-3.5 py-2.5 rounded-xl border border-[#E8D9DC] text-xs focus:outline-none focus:border-[#B83253]';

  const nominalField = (
    label: string,
    value: string,
    onChange: (v: string) => void,
    required = true
  ) => (
    <div>
      <label className="block font-semibold text-[#4A3E42] mb-1">
        {label} {required && <span className="text-[#B83253]">*</span>}
      </label>
      <div className="relative">
        <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-[#7A6D72]">Rp</span>
        <input
          type="text"
          inputMode="numeric"
          required={required}
          value={value ? Number(value).toLocaleString('id-ID') : ''}
          onChange={(e) => onChange(e.target.value.replace(/\D/g, ''))}
          placeholder="0"
          className={`${inputCls} pl-10 font-bold`}
        />
      </div>
    </div>
  );

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs uppercase tracking-widest text-[#B83253] font-bold">Catatan Keuangan</span>
          <h1 className="font-serif text-3xl font-bold text-[#2D2527] mt-1 uppercase">
            Data Transaksi Keuangan
          </h1>
          <p className="text-xs sm:text-sm text-[#7A6D72] mt-1">
            Kelola transaksi keuangan masuk &amp; keluar, evaluasi status kesehatan bisnis, dan filter periode.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs text-[#1E7E34] bg-[#E8F8EE] border border-[#28A745]/40 hover:bg-[#D4EDDA] shadow-sm transition-all hover:scale-[1.02]"
          >
            <FileDown className="w-4 h-4" />
            <span>Unduh Sebagai PDF</span>
          </button>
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

      {/* Date Filter Toolbar Card */}
      <div className="bg-white rounded-2xl p-5 shadow-sm border border-[#EFE4E7] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-[#FAF3F5] text-[#B83253] flex items-center justify-center">
              <Calendar className="w-4 h-4 text-[#B83253]" />
            </div>
            <div>
              <span className="font-bold text-xs text-[#2D2527] block">Filter Waktu &amp; Periode Laporan</span>
              <span className="text-[11px] text-[#7A6D72]">
                Periode aktif:{' '}
                <strong className="text-[#B83253] font-semibold">{getActiveFilterLabel()}</strong> ({dateFilteredEntries.length} transaksi)
              </span>
            </div>
          </div>

          {/* Quick Filter Mode Buttons */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setDateFilterMode('ALL');
                setCurrentPage(1);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                dateFilterMode === 'ALL'
                  ? 'bg-[#B83253] text-white shadow-xs'
                  : 'bg-[#FAF3F5] text-[#4A3E42] hover:bg-[#F5E6EB]'
              }`}
            >
              Semua Waktu
            </button>
            <button
              type="button"
              onClick={() => {
                setDateFilterMode('THIS_MONTH');
                setCurrentPage(1);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 ${
                dateFilterMode === 'THIS_MONTH'
                  ? 'bg-[#B83253] text-white shadow-xs'
                  : 'bg-[#FAF3F5] text-[#4A3E42] hover:bg-[#F5E6EB]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-[#DFB758]" />
              <span>Bulan Ini</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setDateFilterMode('MONTH_YEAR');
                setCurrentPage(1);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                dateFilterMode === 'MONTH_YEAR'
                  ? 'bg-[#B83253] text-white shadow-xs'
                  : 'bg-[#FAF3F5] text-[#4A3E42] hover:bg-[#F5E6EB]'
              }`}
            >
              Pilih Bulan &amp; Tahun
            </button>
            <button
              type="button"
              onClick={() => {
                setDateFilterMode('RANGE');
                setCurrentPage(1);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                dateFilterMode === 'RANGE'
                  ? 'bg-[#B83253] text-white shadow-xs'
                  : 'bg-[#FAF3F5] text-[#4A3E42] hover:bg-[#F5E6EB]'
              }`}
            >
              Rentang Tanggal
            </button>
            {dateFilterMode !== 'ALL' && (
              <button
                type="button"
                onClick={resetDateFilters}
                className="p-1.5 rounded-xl text-[#7A6D72] hover:text-[#B83253] hover:bg-[#FAF3F5] transition-colors ml-1"
                title="Reset Filter Tanggal"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Dynamic Controls based on Filter Mode */}
        {dateFilterMode === 'MONTH_YEAR' && (
          <div className="pt-3 border-t border-[#F5E6EA] flex flex-wrap items-center gap-4 bg-[#FFF9FA] p-3.5 rounded-xl">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-[#4A3E42]">Bulan:</span>
              <select
                value={selectedMonth}
                onChange={(e) => {
                  setSelectedMonth(e.target.value);
                  setCurrentPage(1);
                }}
                className="px-3 py-2 rounded-xl border border-[#E8D9DC] text-xs bg-white focus:outline-none focus:border-[#B83253] font-medium"
              >
                <option value="ALL">Semua Bulan</option>
                {MONTH_NAMES.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-[#4A3E42]">Tahun:</span>
              <select
                value={selectedYear}
                onChange={(e) => {
                  setSelectedYear(e.target.value);
                  setCurrentPage(1);
                }}
                className="px-3 py-2 rounded-xl border border-[#E8D9DC] text-xs bg-white focus:outline-none focus:border-[#B83253] font-medium"
              >
                <option value="ALL">Semua Tahun</option>
                {availableYears.map((y) => (
                  <option key={y} value={String(y)}>
                    {y}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={resetDateFilters}
              className="text-xs text-[#B83253] font-semibold hover:underline ml-auto"
            >
              Reset ke Semua Waktu
            </button>
          </div>
        )}

        {dateFilterMode === 'RANGE' && (
          <div className="pt-3 border-t border-[#F5E6EA] flex flex-wrap items-center gap-4 bg-[#FFF9FA] p-3.5 rounded-xl">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-[#4A3E42]">Mulai Dari:</span>
              <input
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setCurrentPage(1);
                }}
                className="px-3 py-2 rounded-xl border border-[#E8D9DC] text-xs bg-white focus:outline-none focus:border-[#B83253]"
              />
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-[#4A3E42]">Sampai Dengan:</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setCurrentPage(1);
                }}
                className="px-3 py-2 rounded-xl border border-[#E8D9DC] text-xs bg-white focus:outline-none focus:border-[#B83253]"
              />
            </div>

            <button
              type="button"
              onClick={resetDateFilters}
              className="text-xs text-[#B83253] font-semibold hover:underline ml-auto"
            >
              Reset ke Semua Waktu
            </button>
          </div>
        )}
      </div>

      {/* Summary KPI cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {summaryCards.map((c) => {
          const Icon = c.icon;
          return (
            <div key={c.label} className="p-5 rounded-2xl bg-white border border-[#EFE4E7] shadow-sm">
              <div className="flex items-start justify-between gap-2">
                <span className="text-xs font-semibold text-[#7A6D72]">{c.label}</span>
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${c.tone}`}>
                  <Icon className="w-5 h-5" />
                </div>
              </div>
              <span
                className={`font-serif text-xl font-bold block mt-3 ${
                  c.value < 0 ? 'text-[#DC2626]' : 'text-[#2D2527]'
                }`}
              >
                {formatRupiah(c.value)}
              </span>
            </div>
          );
        })}
      </div>

      {/* 2-Column Section: Table (Left) & Enhanced Health Status (Right) */}
      <div className="grid grid-cols-1 xl:grid-cols-[1fr_360px] gap-6 items-start">
        {/* Table column */}
        <div className="space-y-4 min-w-0">
          <div className="bg-white rounded-2xl p-4 shadow-sm border border-[#EFE4E7] flex flex-wrap items-center gap-4">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-[#8A7E82] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Cari berdasarkan keterangan transaksi..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setCurrentPage(1);
                }}
                className={`${inputCls} pl-10`}
              />
            </div>
            <select
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value as 'ALL' | FinanceType);
                setCurrentPage(1);
              }}
              className="px-3.5 py-2.5 rounded-xl border border-[#E8D9DC] text-xs bg-white focus:outline-none focus:border-[#B83253]"
            >
              <option value="ALL">Semua Jenis Keuangan</option>
              <option value="SALES_INCOME">Omset Masuk</option>
              <option value="OTHER_INCOME">Uang Masuk</option>
              <option value="EXPENSE">Uang Keluar</option>
            </select>
          </div>

          <div className="bg-white rounded-2xl shadow-sm border border-[#EFE4E7] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-[#FAF6F8] border-b border-[#EFE4E7] text-[#6B5A60] font-bold uppercase tracking-wider text-[11px]">
                    <th className="py-3.5 px-4">Jenis Transaksi</th>
                    <th className="py-3.5 px-4">Waktu Transaksi</th>
                    <th className="py-3.5 px-4">Keterangan Transaksi</th>
                    <th className="py-3.5 px-4 text-right">Total Nilai</th>
                    <th className="py-3.5 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F5E6EA]">
                  {paginatedEntries.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="text-center py-12 text-[#8A7E82]">
                        Belum ada data keuangan yang sesuai dengan filter pencarian.
                      </td>
                    </tr>
                  ) : (
                    paginatedEntries.map((e) => (
                      <tr key={e.id} className="hover:bg-[#FFF8FA] transition-colors">
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border ${TYPE_BADGE[e.type]}`}
                          >
                            {e.type === 'EXPENSE' ? (
                              <ArrowDownRight className="w-3 h-3" />
                            ) : (
                              <ArrowUpRight className="w-3 h-3" />
                            )}
                            {FINANCE_TYPE_LABEL[e.type]}
                          </span>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap text-[#4A3E42]">{formatDate(e.entryDate)}</td>
                        <td className="py-3 px-4 text-[#2D2527]">
                          <span className="font-semibold block">{e.description}</span>
                          {e.type === 'SALES_INCOME' && (
                            <span className="block text-[10px] text-[#7A6D72] mt-0.5">
                              HPP &amp; BOP: {formatRupiah(e.cost)}
                            </span>
                          )}
                        </td>
                        <td
                          className={`py-3 px-4 text-right font-bold whitespace-nowrap ${
                            e.type === 'EXPENSE' ? 'text-[#DC2626]' : 'text-[#1E7E34]'
                          }`}
                        >
                          {e.type === 'EXPENSE' ? '-' : ''}
                          {formatRupiah(entryValue(e))}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditModal(e)}
                              className="p-1.5 rounded-lg border border-[#E8D9DC] text-[#4A3E42] hover:bg-[#FFF5F7] hover:text-[#B83253] transition-colors"
                              title="Edit Transaksi"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(e)}
                              disabled={deletingId === e.id}
                              className="p-1.5 rounded-lg border border-[#E8D9DC] text-[#EF4444] hover:bg-[#FEE2E2] disabled:opacity-50 transition-colors"
                              title="Hapus Transaksi"
                            >
                              {deletingId === e.id ? (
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
        </div>

        {/* Status Keuangan & Target Benchmark (Right Column) */}
        <div className="bg-white rounded-3xl p-6 shadow-sm border border-[#EFE4E7] space-y-5">
          <div className="flex items-center gap-2.5 pb-4 border-b border-[#F5E6EA]">
            <div className="w-9 h-9 rounded-xl bg-[#FAF3F5] text-[#B83253] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5 text-[#B83253]" />
            </div>
            <div>
              <h2 className="font-serif font-bold text-base text-[#2D2527]">Status Kesehatan Bisnis</h2>
              <span className="text-[11px] text-[#7A6D72] block">
                Evaluasi: <strong className="text-[#B83253] font-semibold">{getActiveFilterLabel()}</strong>
              </span>
            </div>
          </div>

          <div className="space-y-4">
            {statuses.map((s) => {
              const Icon = s.icon;
              const style = STATUS_STYLE[s.result.level];
              return (
                <div
                  key={s.key}
                  className={`p-4 rounded-2xl border transition-all ${style.bg} ${style.border}`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-7 h-7 rounded-lg bg-white/80 shadow-xs flex items-center justify-center shrink-0">
                        <Icon className="w-3.5 h-3.5 text-[#4A3E42]" />
                      </div>
                      <span className="text-[11px] font-bold text-[#4A3E42] tracking-wide uppercase truncate">
                        {s.title}
                      </span>
                    </div>

                    <span
                      className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold tracking-wide border shadow-2xs whitespace-nowrap shrink-0 ${style.badge}`}
                    >
                      {s.result.label}
                    </span>
                  </div>

                  {/* Current Metric Value */}
                  <div className="mt-2 flex items-baseline justify-between">
                    <span className="text-[11px] text-[#7A6D72]">Total Nilai:</span>
                    <span className="font-serif text-base font-bold text-[#2D2527]">
                      {formatRupiah(s.value)}
                    </span>
                  </div>

                  {/* Benchmark Guide */}
                  <div className="mt-2 pt-2 border-t border-black/5">
                    <span className="text-[10px] text-[#7A6D72] leading-relaxed block">
                      Target: {s.guide}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pt-2 text-center border-t border-[#F5E6EA]">
            <span className="text-[11px] text-[#8E6D14] font-medium">
              💡 Indikator otomatis menyesuaikan dengan rentang filter tanggal yang sedang aktif.
            </span>
          </div>
        </div>
      </div>

      {/* Modal Input & Edit Transaksi Keuangan */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border border-[#F0E4E7] my-8">
            <div className="flex items-center justify-between pb-4 border-b border-[#F5E6EA] mb-6">
              <div>
                <h2 className="font-serif text-xl font-bold text-[#2D2527]">
                  {editingId ? 'Edit Transaksi Keuangan' : 'Input Transaksi Keuangan'}
                </h2>
                <span className="text-xs text-[#7A6D72]">Pilih jenis transaksi lalu isi nominalnya.</span>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-2 rounded-xl text-[#7A6D72] hover:bg-[#FAF3F5]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {errorMsg && (
              <div className="mb-6 p-4 rounded-xl bg-[#FDEEEF] text-[#B83253] text-xs font-medium">{errorMsg}</div>
            )}

            <form onSubmit={handleSave} className="space-y-5 text-xs">
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    ['SALES_INCOME', 'Pemasukan Penjualan'],
                    ['OTHER_INCOME', 'Pemasukan Lainnya'],
                    ['EXPENSE', 'Pengeluaran'],
                  ] as [FinanceType, string][]
                ).map(([t, label]) => (
                  <button
                    key={t}
                    type="button"
                    disabled={!!editingId && formType !== t}
                    onClick={() => setFormType(t)}
                    className={`px-2 py-2.5 rounded-xl text-[11px] font-bold transition-all disabled:opacity-40 ${
                      formType === t
                        ? 'bg-[#B83253] text-white shadow-sm'
                        : 'bg-white border border-[#E8D9DC] text-[#4A3E42] hover:bg-[#FAF3F5]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {formType === 'SALES_INCOME' ? (
                <>
                  {nominalField('Nominal Omset', revenue, setRevenue)}
                  {nominalField('Nominal HPP & BOP', cost, setCost, false)}
                </>
              ) : (
                nominalField(
                  formType === 'OTHER_INCOME' ? 'Nominal Pemasukan' : 'Nominal Pengeluaran',
                  amount,
                  setAmount
                )
              )}

              <div>
                <label className="block font-semibold text-[#4A3E42] mb-1">
                  Keterangan <span className="text-[#B83253]">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={
                    formType === 'EXPENSE' ? 'Contoh: Beli kertas & pita' : 'Contoh: Orderan bunga standing'
                  }
                  className={inputCls}
                />
              </div>

              <div>
                <label className="block font-semibold text-[#4A3E42] mb-1">Tanggal</label>
                <input
                  type="date"
                  required
                  value={entryDate}
                  onChange={(e) => setEntryDate(e.target.value)}
                  className={inputCls}
                />
              </div>

              <div className="pt-4 border-t border-[#F5E6EA] flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-5 py-2.5 rounded-xl border border-[#E8D9DC] font-semibold text-[#6B5A60] hover:bg-[#FAF6F8]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-6 py-2.5 rounded-xl font-bold text-white bg-gradient-to-r from-[#B83253] to-[#DF4D73] hover:opacity-95 shadow-md shadow-[#B83253]/25 disabled:opacity-50 flex items-center gap-2"
                >
                  {isSaving && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{editingId ? 'Simpan Perubahan' : 'Simpan'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
