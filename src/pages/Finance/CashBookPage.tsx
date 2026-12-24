import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Layers } from 'lucide-react';
import { 
  useNavigate } from 'react-router-dom';
import { 
  motion, AnimatePresence } from 'framer-motion';
import Skeleton from '@mui/material/Skeleton';
import { 
  Dialog, DialogTitle, DialogContent, DialogActions, Button } from '@mui/material';
import { 
  Landmark, 
  Wallet, 
  TrendingUp, 
  DollarSign, 
  Calendar, 
  Search, 
  Download, 
  RefreshCw, 
  PlusCircle, 
  Settings, 
  ChevronRight, 
  ChevronDown, 
  ChevronLeft,
  ChevronsLeft,
  ChevronsRight,
  ArrowUpRight, 
  ArrowDownLeft, 
  CreditCard, 
  Building2, 
  Smartphone, 
  FileSpreadsheet, 
  AlertCircle, 
  X, 
  CheckCircle2, 
  SlidersHorizontal,
  Receipt,
  ExternalLink,
  Package,
  Boxes,
  Coins,
  Trash2,
  Loader2,
  RotateCcw,
  Ban
} from 'lucide-react';
import { 
  
  fetchCashBookReport, 
  fetchCashBookConfig, 
  updateCashBookConfig, 
  createCashQuickEntry, 
  deleteCashMovementEntry,
  restoreCashMovementEntry,
  fetchCompanies,
  fetchCustomers,
  fetchSuppliers,
  type CashBookDay, 
  type CashBookSummary,
  type CashBookConfig,
  type Company,
  type Customer,
  type Supplier,
  fetchPaymentAccountBalances,
  type PaymentAccountBalance,
} from '../../services/api';
import { 
  successToast, errorToast } from '../../helper/toast';
import WithAuth from '../../components/WithAuth';
import { 
  ModuleName, Permission } from '../../helper/constants';
import { 
  DashboardLayout } from '../../layouts/DashboardLayout';
import { 
  StatSparkCard } from '../../components/motion/StatSparkCard';
import { 
  PillTabs, type TabOption } from '../../components/motion/PillTabs';
import { 
  useCurrency } from '../../helper/currency';
import { 
  StandaloneAutocomplete } from '../../components/input/index';

const DATE_PRESET_TABS: TabOption[] = [
  { id: 'all', label: 'All History' },
  { id: 'today', label: 'Today' },
  { id: 'this_month', label: 'This Month' },
  { id: 'last_month', label: 'Last Month' },
];

interface MovementConfig {
  value: string;
  title: string;
  subtitle: string;
  badge: string;
  icon: React.ComponentType<{ className?: string }>;
  iconBg: string;
  iconColor: string;
  badgeStyle: string;
}

const MOVEMENT_CONFIGS: MovementConfig[] = [
  {
    value: 'BANK_DEPOSIT',
    title: 'Deposit Store Cash into Bank',
    subtitle: 'Move cash from store counter into bank account',
    badge: 'Cash ➔ Bank',
    icon: Building2,
    iconBg: 'bg-indigo-50 border-indigo-200/80',
    iconColor: 'text-indigo-600',
    badgeStyle: 'bg-indigo-100 text-indigo-800 border-indigo-200',
  },
  {
    value: 'BANK_WITHDRAWAL',
    title: 'Withdraw Cash from Bank',
    subtitle: 'Withdraw cash from bank into store counter',
    badge: 'Bank ➔ Cash',
    icon: Wallet,
    iconBg: 'bg-cyan-50 border-cyan-200/80',
    iconColor: 'text-cyan-600',
    badgeStyle: 'bg-cyan-100 text-cyan-800 border-cyan-200',
  },
  {
    value: 'OPENING_BALANCE',
    title: 'Capital Inflow / Opening Cash',
    subtitle: 'Inject funds directly into physical store cash',
    badge: 'Capital IN',
    icon: Coins,
    iconBg: 'bg-emerald-50 border-emerald-200/80',
    iconColor: 'text-emerald-600',
    badgeStyle: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  },
  {
    value: 'EXPENSE',
    title: 'Store Operating Expense',
    subtitle: 'Pay daily factory/store operating expenses',
    badge: 'Expense OUT',
    icon: Receipt,
    iconBg: 'bg-rose-50 border-rose-200/80',
    iconColor: 'text-rose-600',
    badgeStyle: 'bg-rose-100 text-rose-800 border-rose-200',
  },
  {
    value: 'CREDIT_COLLECTION',
    title: 'Received Customer Payment',
    subtitle: 'Collect cash/bank from customer for credit sale',
    badge: 'Customer Receipt',
    icon: ArrowDownLeft,
    iconBg: 'bg-teal-50 border-teal-200/80',
    iconColor: 'text-teal-600',
    badgeStyle: 'bg-teal-100 text-teal-800 border-teal-200',
  },
  {
    value: 'CREDIT_PAYMENT',
    title: 'Cash Payment for Purchase',
    subtitle: 'Payout to supplier for purchase / raw material invoice',
    badge: 'Supplier Payout',
    icon: ArrowUpRight,
    iconBg: 'bg-amber-50 border-amber-200/80',
    iconColor: 'text-amber-600',
    badgeStyle: 'bg-amber-100 text-amber-800 border-amber-200',
  }
];

const CashBookPageBase: React.FC = () => {
  const navigate = useNavigate();

  const handleOpenInvoice = (inv: any, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (!inv?.id) return;
    const path = inv.type === 'PURCHASE'
      ? `/invoices/purchase/new?id=${inv.id}`
      : `/invoices/sales/new?id=${inv.id}`;
    navigate(path);
  };

  const handleOpenProduct = (productId?: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (!productId) return;
    navigate(`/products/new?id=${productId}`);
  };

  const handleOpenExpenses = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    navigate('/expenses');
  };

  const [data, setData] = useState<{ summary: CashBookSummary | null; days: CashBookDay[] }>({
    summary: null,
    days: []
  });
  const [loading, setLoading] = useState(true);
  const [selectedCompany, setSelectedCompany] = useState<string>('ALL');
  const [companies, setCompanies] = useState<Company[]>([]);
  const [activePreset, setActivePreset] = useState<'all' | 'today' | 'this_month' | 'last_month'>('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [search, setSearch] = useState('');
  const [onlyActiveDays, setOnlyActiveDays] = useState(true);
  const [expandedDay, setExpandedDay] = useState<string | null>(null);

  // Pagination state (default 20 records)
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  // Modals
  const [isConfigModalOpen, setIsConfigModalOpen] = useState(false);
  const [configForm, setConfigForm] = useState({
    initialOpeningCash: 0,
    initialOpeningBank: 0,
    initialOpeningAirtel: 0,
    notes: ''
  });

  const [isEntryModalOpen, setIsEntryModalOpen] = useState(false);
  const [entryForm, setEntryForm] = useState({
    type: 'BANK_DEPOSIT',
    amount: '',
    transactionCharge: '',
    date: new Date().toISOString().split('T')[0],
    description: '',
    paymentType: 'CASH',
    customerId: '',
    supplierId: ''
  });
  const [entrySubmitting, setEntrySubmitting] = useState(false);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);

  // Delete movement modal state
  const [deleteModalMovement, setDeleteModalMovement] = useState<any | null>(null);
  const [isDeletingMovement, setIsDeletingMovement] = useState(false);

  // Custom Movement Type Dropdown State
  const [isMovementDropdownOpen, setIsMovementDropdownOpen] = useState(false);
  const movementDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (movementDropdownRef.current && !movementDropdownRef.current.contains(event.target as Node)) {
        setIsMovementDropdownOpen(false);
      }
    };
    if (isMovementDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isMovementDropdownOpen]);

  useEffect(() => {
    if (isEntryModalOpen) {
      if (customers.length === 0) fetchCustomers().then(c => setCustomers(Array.isArray(c) ? c : [])).catch(() => {});
      if (suppliers.length === 0) fetchSuppliers().then(s => setSuppliers(Array.isArray(s) ? s : [])).catch(() => {});
    }
  }, [isEntryModalOpen]);

  // Load report data
  const loadReport = async () => {
    setLoading(true);
    try {
      const res = await fetchCashBookReport({
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        search: search || undefined,
        companyId: selectedCompany !== 'ALL' ? selectedCompany : undefined
      });
      setData(res);
    } catch (err: any) {
      console.error('Failed to load cash book report:', err);
      errorToast(err.response?.data?.error || 'Failed to load Cash Book & Balance Sheet');
    } finally {
      setLoading(false);
    }
  };

  // Load initial configuration
  const loadConfig = async () => {
    try {
      const cfg = await fetchCashBookConfig();
      if (cfg) {
        setConfigForm({
          initialOpeningCash: Number(cfg.initialOpeningCash || 0),
          initialOpeningBank: Number(cfg.initialOpeningBank || 0),
          initialOpeningAirtel: Number(cfg.initialOpeningAirtel || 0),
          notes: cfg.notes || ''
        });
      }
    } catch (err) {
      console.error('Failed to load cash book config:', err);
    }
  };

  useEffect(() => {
    fetchCompanies().then(comps => setCompanies(Array.isArray(comps) ? comps : [])).catch(() => {});
  }, []);

  useEffect(() => {
    loadReport();
    loadConfig();
  }, [startDate, endDate, selectedCompany]);

  // Handle Preset selection
  const handleSelectPreset = (preset: 'all' | 'today' | 'this_month' | 'last_month') => {
    setActivePreset(preset);
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    const toStr = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

    if (preset === 'all') {
      setStartDate('');
      setEndDate('');
    } else if (preset === 'today') {
      const todayStr = toStr(now);
      setStartDate(todayStr);
      setEndDate(todayStr);
    } else if (preset === 'this_month') {
      const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
      const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);
      setStartDate(toStr(firstDay));
      setEndDate(toStr(lastDay));
    } else if (preset === 'last_month') {
      const firstDay = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const lastDay = new Date(now.getFullYear(), now.getMonth(), 0);
      setStartDate(toStr(firstDay));
      setEndDate(toStr(lastDay));
    }
  };

  // Save config
  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await updateCashBookConfig({
        initialOpeningCash: Number(configForm.initialOpeningCash),
        initialOpeningBank: Number(configForm.initialOpeningBank),
        initialOpeningAirtel: Number(configForm.initialOpeningAirtel),
        notes: configForm.notes
      });
      successToast('Opening balances saved successfully');
      setIsConfigModalOpen(false);
      loadReport();
    } catch (err: any) {
      errorToast('Failed to save opening balance configuration');
    }
  };

  // Save Quick Entry
  const handleSaveQuickEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!entryForm.amount || Number(entryForm.amount) <= 0) {
      errorToast('Please enter a valid amount');
      return;
    }

    if (entryForm.type === 'CREDIT_COLLECTION' && !entryForm.customerId) {
      errorToast('Please select a customer for credit collection');
      return;
    }
    if (entryForm.type === 'CREDIT_PAYMENT' && !entryForm.supplierId) {
      errorToast('Please select a supplier for payment');
      return;
    }

    const supportsFee =
      entryForm.type === 'BANK_DEPOSIT' ||
      entryForm.type === 'BANK_WITHDRAWAL' ||
      ((entryForm.type === 'CREDIT_COLLECTION' || entryForm.type === 'CREDIT_PAYMENT') &&
        (entryForm.paymentType === 'BANK' || entryForm.paymentType === 'MOBILE_MONEY'));
    const numTxCharge = supportsFee ? Math.max(0, Number(entryForm.transactionCharge || 0)) : 0;

    setEntrySubmitting(true);
    try {
      await createCashQuickEntry({
        type: entryForm.type,
        amount: Number(entryForm.amount),
        date: entryForm.date,
        description: entryForm.description,
        paymentType: entryForm.paymentType,
        customerId: entryForm.customerId || undefined,
        supplierId: entryForm.supplierId || undefined,
        companyId: selectedCompany !== 'ALL' ? selectedCompany : undefined,
        transactionCharge: numTxCharge > 0 ? numTxCharge : undefined,
      });
      successToast('Cash movement recorded successfully');
      setIsEntryModalOpen(false);
      setEntryForm({
        type: 'BANK_DEPOSIT',
        amount: '',
        transactionCharge: '',
        date: new Date().toISOString().split('T')[0],
        description: '',
        paymentType: 'CASH',
        customerId: '',
        supplierId: ''
      });
      loadReport();
    } catch (err: any) {
      errorToast(err.response?.data?.error || 'Failed to save cash entry');
    } finally {
      setEntrySubmitting(false);
    }
  };

  const handleDeleteMovement = async () => {
    if (!deleteModalMovement) return;
    try {
      setIsDeletingMovement(true);
      await deleteCashMovementEntry(deleteModalMovement.id);
      successToast('Entry marked as CANCELLED');
      setDeleteModalMovement(null);
      loadReport();
    } catch (err: any) {
      console.error('Failed to cancel movement:', err);
      errorToast(err.response?.data?.error || err.message || 'Failed to cancel entry');
    } finally {
      setIsDeletingMovement(false);
    }
  };

  const handleRestoreMovement = async (id: string) => {
    try {
      setIsDeletingMovement(true);
      await restoreCashMovementEntry(id);
      successToast('Entry restored successfully');
      loadReport();
    } catch (err: any) {
      console.error('Failed to restore movement:', err);
      errorToast(err.response?.data?.error || err.message || 'Failed to restore entry');
    } finally {
      setIsDeletingMovement(false);
    }
  };

  const { symbol } = useCurrency();

  // Format currency
  const formatCur = (num: number) => {
    return `${symbol ? `${symbol} ` : 'USh '}${Number(num || 0).toLocaleString('en-US')}`;
  };

  const formatNum = (num: number) => {
    if (!num && num !== 0) return '—';
    if (num === 0) return '0';
    return Number(num).toLocaleString('en-US');
  };

  // Filtered rows
  const displayedDays = useMemo(() => {
    let list = data.days;
    if (onlyActiveDays) {
      list = list.filter(d => d.hasActivity);
    }
    if (search.trim()) {
      const q = search.toLowerCase().trim();
      list = list.filter(d => d.date.includes(q));
    }
    // Latest days on top
    return [...list].reverse();
  }, [data.days, onlyActiveDays, search]);

  // Reset pagination when search or filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [search, startDate, endDate, onlyActiveDays, activePreset, pageSize]);

  // Pagination calculations (Default 20 records per page)
  const totalItems = displayedDays.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const validCurrentPage = Math.min(Math.max(1, currentPage), totalPages);

  const paginatedDays = useMemo(() => {
    const startIndex = (validCurrentPage - 1) * pageSize;
    return displayedDays.slice(startIndex, startIndex + pageSize);
  }, [displayedDays, validCurrentPage, pageSize]);

  // Visible page numbers generator
  const pageNumbers = useMemo(() => {
    const pages: (number | string)[] = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      if (validCurrentPage <= 4) {
        for (let i = 1; i <= 5; i++) pages.push(i);
        pages.push('...');
        pages.push(totalPages);
      } else if (validCurrentPage >= totalPages - 3) {
        pages.push(1);
        pages.push('...');
        for (let i = totalPages - 4; i <= totalPages; i++) pages.push(i);
      } else {
        pages.push(1);
        pages.push('...');
        pages.push(validCurrentPage - 1);
        pages.push(validCurrentPage);
        pages.push(validCurrentPage + 1);
        pages.push('...');
        pages.push(totalPages);
      }
    }
    return pages;
  }, [validCurrentPage, totalPages]);

  // Period totals for summary footer
  const periodTotals = useMemo(() => {
    return displayedDays.reduce(
      (acc, d) => ({
        totalSale: acc.totalSale + (d.totalSale || 0),
        creditSale: acc.creditSale + (d.creditSale || 0),
        bankSale: acc.bankSale + (d.bankSale || 0),
        mobileMoneySale: acc.mobileMoneySale + (d.mobileMoneySale || 0),
        cashSale: acc.cashSale + (d.cashSale || 0),
        receivedCreditSale: acc.receivedCreditSale + (d.receivedCreditSale || 0),
        cashPurchase: acc.cashPurchase + (d.cashPurchase || 0),
        bankPurchase: (acc.bankPurchase || 0) + (d.bankPurchase || 0),
        mobileMoneyPurchase: (acc.mobileMoneyPurchase || 0) + (d.mobileMoneyPurchase || 0),
        cashExpense: acc.cashExpense + (d.cashExpense || 0),
        bankExpense: (acc.bankExpense || 0) + (d.bankExpense || 0),
        mobileMoneyExpense: (acc.mobileMoneyExpense || 0) + (d.mobileMoneyExpense || 0),
        cashPaymentForPurchase: acc.cashPaymentForPurchase + (d.cashPaymentForPurchase || 0),
        mobileMoneyPaymentForPurchase: (acc.mobileMoneyPaymentForPurchase || 0) + (d.mobileMoneyPaymentForPurchase || 0),
        cashInBank: acc.cashInBank + (d.cashInBank || 0),
        cashOutFromBank: acc.cashOutFromBank + (d.cashOutFromBank || 0),
      }),
      {
        totalSale: 0,
        creditSale: 0,
        bankSale: 0,
        mobileMoneySale: 0,
        cashSale: 0,
        receivedCreditSale: 0,
        cashPurchase: 0,
        bankPurchase: 0,
        mobileMoneyPurchase: 0,
        cashExpense: 0,
        bankExpense: 0,
        mobileMoneyExpense: 0,
        cashPaymentForPurchase: 0,
        mobileMoneyPaymentForPurchase: 0,
        cashInBank: 0,
        cashOutFromBank: 0,
      }
    );
  }, [displayedDays]);

  // Sparklines computed from chronological transaction series
  const sparklines = useMemo(() => {
    const list = [...data.days];
    if (list.length === 0) {
      return {
        storeCash: [180000, 185000, 190000, 184700, 204300, data.summary?.currentStoreCash || 204300],
        bank: [0, 0, 0, 0, 0, data.summary?.currentBankBalance || 0],
        airtel: [0, 0, 0, 0, 0, data.summary?.currentAirtelBalance || 0],
        receivable: [0, 0, 0, 0, 0, data.summary?.totalCreditReceivable || 0],
        payable: [0, 0, 0, 0, 0, data.summary?.totalCreditPayable || 0],
      };
    }
    const last7 = list.slice(-7);
    return {
      storeCash: last7.map(d => d.closingBalance),
      bank: last7.map(d => d.cashInBank - d.cashOutFromBank),
      airtel: last7.map(d =>
        (d.mobileMoneySale || 0) +
        (d.mobileMoneyCustomerIn || 0) -
        (d.mobileMoneyPurchase || 0) -
        (d.mobileMoneyExpense || 0) -
        (d.mobileMoneyPaymentForPurchase || 0)
      ),
      receivable: last7.map(d => d.creditSale),
      payable: last7.map(d => d.cashPurchase),
    };
  }, [data.days, data.summary]);

  // Export CSV
  const handleExportCSV = () => {
    if (data.days.length === 0) {
      errorToast('No data available to export');
      return;
    }

    const headers = [
      'DATE',
      'OPENING BALANCE',
      'TOTAL SALE',
      'CREDIT SALE',
      'BANK SALE',
      'MOBILE MONEY SALE',
      'CASH SALE',
      'RECEIVED FOR CREDIT SALE',
      'CASH PURCHASE',
      'CASH EXPENSE',
      'CASH PAYMENT FOR PURCHASE',
      'MOMO PAYMENT PO',
      'CASH IN BANK',
      'CASH OUT FROM BANK',
      'CLOSING BALANCE'
    ];

    const rows = data.days.map(d => [
      d.date,
      d.openingBalance,
      d.totalSale,
      d.creditSale,
      d.bankSale,
      d.mobileMoneySale,
      d.cashSale,
      d.receivedCreditSale,
      d.cashPurchase,
      d.cashExpense,
      d.cashPaymentForPurchase,
      d.mobileMoneyPaymentForPurchase || 0,
      d.cashInBank,
      d.cashOutFromBank,
      d.closingBalance
    ]);

    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `cash_book_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    successToast('Exported Cash Book to CSV');
  };

  const summary = data.summary;

  const [accountModalType, setAccountModalType] = useState<'BANK' | 'MOBILE_MONEY' | null>(null);
  const [accountBalances, setAccountBalances] = useState<{ accounts: PaymentAccountBalance[]; legacy: { BANK: number; MOBILE_MONEY: number } } | null>(null);
  const [loadingAccounts, setLoadingAccounts] = useState(false);

  const openAccountBreakdown = async (type: 'BANK' | 'MOBILE_MONEY') => {
    setAccountModalType(type);
    setLoadingAccounts(true);
    try {
      const data = await fetchPaymentAccountBalances();
      setAccountBalances(data);
    } catch {
      setAccountBalances(null);
    } finally {
      setLoadingAccounts(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="p-4 sm:p-6 lg:p-8 font-sans space-y-6">
      {/* HEADER SECTION */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white/80 backdrop-blur-md p-6 rounded-3xl border border-gray-100 shadow-xs">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-500 flex items-center justify-center text-white shadow-md shadow-emerald-600/20">
              <Landmark className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl md:text-2xl font-black text-gray-900 tracking-tight">
                Cash Book & Balance Sheet
              </h1>
              <p className="text-xs text-gray-500 font-medium">
                Live cash at store, bank liquidity, mobile money, and credit ledger auto-calculated from invoices
              </p>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setIsEntryModalOpen(true)}
            className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 active:scale-98 text-white px-4 py-2 rounded-full text-xs font-bold shadow-md shadow-emerald-600/25 transition-all cursor-pointer"
          >
            <PlusCircle className="w-4 h-4" />
            <span>+ Quick Cash Movement</span>
          </button>

          <button
            onClick={() => setIsConfigModalOpen(true)}
            className="inline-flex items-center gap-1.5 bg-white border border-gray-200 hover:border-gray-300 text-gray-700 px-3.5 py-2 rounded-full text-xs font-semibold shadow-2xs transition-all cursor-pointer"
            title="Setup Starting Opening Balances"
          >
            <Settings className="w-3.5 h-3.5 text-gray-500" />
            <span>Opening Balances</span>
          </button>

          <button
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 px-3.5 py-2 rounded-full text-xs font-semibold transition-all cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
            <span>Export CSV</span>
          </button>

          <button
            onClick={loadReport}
            disabled={loading}
            className="inline-flex items-center gap-1.5 bg-white border border-gray-200 hover:border-gray-300 text-gray-700 px-3.5 py-2 rounded-full text-xs font-semibold shadow-2xs transition-all cursor-pointer disabled:opacity-50"
            title="Reload live telemetry"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* BALANCE SHEET KPI CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {/* 1. Cash at Store */}
        <div className="relative">
          <button
            type="button"
            onClick={() => navigate('/finance/account-history?type=CASH&accountId=store')}
            title="Cash at Store History"
            className="absolute top-3 right-3 z-10 p-1.5 rounded-lg text-gray-400 hover:text-emerald-700 hover:bg-emerald-50 transition-colors cursor-pointer"
          >
            <Layers className="w-4 h-4" />
          </button>
          <StatSparkCard
            loading={loading}
            title="Cash at Store"
            value={summary?.currentStoreCash || 0}
            prefix={symbol ? `${symbol} ` : 'USh '}
            decimals={0}
            subtitle="Physical counter cash vault"
            sparklineData={sparklines.storeCash}
            icon={Wallet}
          />
        </div>

        {/* 2. Bank Balance */}
        <div className="relative">
          <button
            type="button"
            onClick={() => openAccountBreakdown('BANK')}
            title="All Accounts"
            className="absolute top-3 right-3 z-10 p-1.5 rounded-lg text-gray-400 hover:text-emerald-700 hover:bg-emerald-50 transition-colors cursor-pointer"
          >
            <Layers className="w-4 h-4" />
          </button>
          <StatSparkCard
            loading={loading}
            title="Bank Balance"
            value={summary?.currentBankBalance || 0}
            prefix={symbol ? `${symbol} ` : 'USh '}
            decimals={0}
            subtitle="Bank transfers & cheques"
            sparklineData={sparklines.bank}
            icon={Building2}
          />
        </div>

        {/* 3. Airtel / Mobile Money */}
        <div className="relative">
          <button
            type="button"
            onClick={() => openAccountBreakdown('MOBILE_MONEY')}
            title="All Accounts"
            className="absolute top-3 right-3 z-10 p-1.5 rounded-lg text-gray-400 hover:text-emerald-700 hover:bg-emerald-50 transition-colors cursor-pointer"
          >
            <Layers className="w-4 h-4" />
          </button>
          <StatSparkCard
            loading={loading}
            title="Airtel / Mobile Money"
            value={summary?.currentAirtelBalance || 0}
            prefix={symbol ? `${symbol} ` : 'USh '}
            decimals={0}
            subtitle="Digital mobile float"
            sparklineData={sparklines.airtel}
            icon={Smartphone}
          />
        </div>

        {/* 4. Customer Credit Outstanding */}
        <StatSparkCard
          loading={loading}
          title="Customer Credit"
          value={summary?.totalCreditReceivable || 0}
          prefix={symbol ? `${symbol} ` : 'USh '}
          decimals={0}
          subtitle="Uncollected sales invoices"
          sparklineData={sparklines.receivable}
          icon={CreditCard}
        />

        {/* 5. Supplier Credit (Payable) */}
        <StatSparkCard
          loading={loading}
          title="Supplier Payables"
          value={summary?.totalCreditPayable || 0}
          prefix={symbol ? `${symbol} ` : 'USh '}
          decimals={0}
          subtitle="Outstanding PO balances"
          sparklineData={sparklines.payable}
          icon={DollarSign}
        />

        {/* 6. Stock Valuation (Inventory Asset in Finance) */}
        <div 
          onClick={() => navigate('/bin-report')} 
          className="cursor-pointer transition-transform hover:scale-[1.02]"
          title="Click to view live Bin Report & Stock Valuation"
        >
          <StatSparkCard
            loading={loading}
            title="Stock Valuation"
            value={summary?.stockValuation || 0}
            prefix={symbol ? `${symbol} ` : 'USh '}
            decimals={0}
            subtitle={`${Number(summary?.totalStockQuantity || 0).toLocaleString('en-US', { maximumFractionDigits: 1 })} units on hand`}
            sparklineData={sparklines.storeCash}
            icon={Boxes}
          />
        </div>
      </div>

      {/* FILTER TOOLBAR */}
      <div className="bg-white p-5 rounded-3xl border border-gray-100 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Preset PillTabs */}
          <div className="flex items-center gap-2">
            <PillTabs
              tabs={DATE_PRESET_TABS}
              activeId={activePreset}
              onChange={(id) => handleSelectPreset(id as any)}
              layoutId="cash-book-preset-pill"
              variant="subtle"
              size="sm"
            />
          </div>

          {/* Date Picker & Search */}
          <div className="flex flex-wrap items-center gap-3">
            {/* Company Selector */}
            <div className="flex items-center gap-1.5 bg-gray-50 border border-gray-200 rounded-2xl px-3 py-1.5 text-xs">
              <Building2 className="w-3.5 h-3.5 text-emerald-600" />
              <select
                value={selectedCompany}
                onChange={e => setSelectedCompany(e.target.value)}
                className="bg-transparent outline-none text-gray-700 text-xs font-semibold cursor-pointer"
              >
                <option value="ALL">🏢 All Companies</option>
                {companies.map(c => (
                  <option key={c.id} value={c.id}>
                    {c.code ? `[${c.code}] ` : ''}{c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2 bg-gray-50 border border-gray-200 rounded-2xl px-3 py-1.5 text-xs">
              <Calendar className="w-3.5 h-3.5 text-gray-400" />
              <input
                type="date"
                value={startDate}
                onChange={e => {
                  setStartDate(e.target.value);
                  setActivePreset('all');
                }}
                className="bg-transparent outline-none text-gray-700 text-xs"
              />
              <span className="text-gray-400 font-bold">to</span>
              <input
                type="date"
                value={endDate}
                onChange={e => {
                  setEndDate(e.target.value);
                  setActivePreset('all');
                }}
                className="bg-transparent outline-none text-gray-700 text-xs"
              />
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search date (YYYY-MM-DD)..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="pl-8 pr-3 py-1.5 bg-gray-50 border border-gray-200 rounded-2xl text-xs outline-none focus:border-emerald-500 w-48 text-gray-800"
              />
            </div>

            <label className="flex items-center gap-2 text-xs font-semibold text-gray-600 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={onlyActiveDays}
                onChange={e => setOnlyActiveDays(e.target.checked)}
                className="rounded text-emerald-600 focus:ring-emerald-500"
              />
              <span>Only Days with Activity</span>
            </label>
          </div>
        </div>
      </div>

      {/* CASH BOOK SPREADSHEET TABLE */}
      <div className="bg-white rounded-3xl border border-gray-100 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              {/* Category Super Header (Distinct Section Backgrounds) */}
              <tr className="text-gray-600 font-bold text-[11px] border-b border-gray-200/80">
                <th colSpan={3} className="py-2.5 px-3 text-left bg-emerald-50/80 border-r border-emerald-200/60">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-100/80 text-emerald-800 font-extrabold text-[10px] uppercase tracking-wider border border-emerald-200">
                    <Wallet className="w-3 h-3" />
                    Cash Book
                  </span>
                </th>
                <th colSpan={5} className="py-2.5 px-3 text-left bg-blue-50/80 border-r border-blue-200/60">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-100/80 text-blue-800 font-extrabold text-[10px] uppercase tracking-wider border border-blue-200">
                    <TrendingUp className="w-3 h-3" />
                    Sales Breakdown
                  </span>
                </th>
                <th colSpan={1} className="py-2.5 px-3 text-center bg-teal-50/90 border-r border-teal-200/60">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-teal-100/80 text-teal-900 font-extrabold text-[10px] uppercase tracking-wider border border-teal-300">
                    <CheckCircle2 className="w-3 h-3 text-teal-700" />
                    Receipts (IN)
                  </span>
                </th>
                <th colSpan={4} className="py-2.5 px-3 text-left bg-rose-50/80 border-r border-rose-200/60">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-rose-100/80 text-rose-800 font-extrabold text-[10px] uppercase tracking-wider border border-rose-200">
                    <DollarSign className="w-3 h-3" />
                    Store Outflows & Purchases
                  </span>
                </th>
                <th colSpan={2} className="py-2.5 px-3 text-left bg-indigo-50/80 border-r border-indigo-200/60">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-indigo-100/80 text-indigo-800 font-extrabold text-[10px] uppercase tracking-wider border border-indigo-200">
                    <Building2 className="w-3 h-3" />
                    Bank Transfers
                  </span>
                </th>
                <th className="py-2.5 px-3 text-right bg-emerald-100/60">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-200/80 text-emerald-900 font-extrabold text-[10px] uppercase tracking-wider border border-emerald-300">
                    Closing
                  </span>
                </th>
              </tr>

              {/* Exact Column Headers with Section Background Differentiation */}
              <tr className="font-bold border-b border-gray-200 text-[11px]">
                {/* Cash Book Columns */}
                <th className="py-3.5 px-2 w-8 text-center text-gray-400 bg-emerald-50/40">#</th>
                <th className="py-3.5 px-3 whitespace-nowrap text-gray-700 bg-emerald-50/40">Date</th>
                <th className="py-3.5 px-3 text-right whitespace-nowrap bg-emerald-100/60 text-emerald-950 font-black border-r border-emerald-200/60">
                  Opening Balance
                </th>

                {/* Sales Breakdown Columns */}
                <th className="py-3.5 px-3 text-right whitespace-nowrap font-black bg-blue-100/60 text-blue-950">
                  Total Sale
                </th>
                <th className="py-3.5 px-3 text-right whitespace-nowrap text-amber-800 bg-blue-50/40 font-semibold">
                  Credit Sale
                </th>
                <th className="py-3.5 px-3 text-right whitespace-nowrap text-blue-800 bg-blue-50/40 font-semibold">
                  Bank Sale
                </th>
                <th className="py-3.5 px-3 text-right whitespace-nowrap text-purple-800 bg-blue-50/40 font-semibold">
                  Mobile Money Sale
                </th>
                <th className="py-3.5 px-3 text-right whitespace-nowrap font-extrabold text-emerald-800 bg-blue-100/50 border-r border-blue-200/60">
                  Cash Sale
                </th>

                {/* Customer Receipts Column */}
                <th className="py-3.5 px-3 text-right whitespace-nowrap text-teal-900 bg-teal-50/60 font-black border-r border-teal-200/60" title="Customer Receipts & Credit Settlements (Cash IN)">
                  Received Payment
                </th>
                <th className="py-3.5 px-3 text-right whitespace-nowrap text-rose-800 bg-rose-100/50 font-bold">
                  Cash Purchase
                </th>
                <th className="py-3.5 px-3 text-right whitespace-nowrap text-rose-800 bg-rose-100/50 font-bold">
                  Cash Expense
                </th>
                <th className="py-3.5 px-3 text-right whitespace-nowrap text-amber-900 bg-rose-50/40 font-semibold">
                  Cash Payment PO
                </th>
                <th className="py-3.5 px-3 text-right whitespace-nowrap text-purple-900 bg-rose-100/50 font-bold border-r border-rose-200/60">
                  MoMo Payment PO
                </th>

                {/* Bank Transfers Columns */}
                <th className="py-3.5 px-3 text-right whitespace-nowrap text-indigo-800 bg-indigo-50/40 font-semibold">
                  Cash in Bank
                </th>
                <th className="py-3.5 px-3 text-right whitespace-nowrap text-indigo-800 bg-indigo-50/40 font-semibold border-r border-indigo-200/60">
                  Cash Out Bank
                </th>

                {/* Closing Column */}
                <th className="py-3.5 px-3 text-right whitespace-nowrap font-black bg-emerald-200/70 text-emerald-950">
                  Closing Balance
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-100 font-mono text-xs">
              {loading ? (
                Array.from({ length: 8 }).map((_, skIdx) => (
                  <tr key={`cb-skeleton-${skIdx}`} className="border-b border-gray-100">
                    {Array.from({ length: 16 }).map((__, colIdx) => (
                      <td key={colIdx} className="py-3.5 px-3">
                        <Skeleton
                          variant="text"
                          width={colIdx === 0 ? 18 : colIdx === 1 ? 68 : '70%'}
                          height={20}
                          animation="wave"
                          sx={colIdx >= 2 ? { ml: 'auto' } : undefined}
                        />
                      </td>
                    ))}
                  </tr>
                ))
              ) : displayedDays.length === 0 ? (
                <tr>
                  <td colSpan={16} className="py-16 text-center text-gray-500 font-sans">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <AlertCircle className="w-9 h-9 text-gray-400" />
                      <span className="text-sm font-bold text-gray-700">No transactions found</span>
                      <span className="text-xs text-gray-400">Try adjusting your date range or clear search</span>
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedDays.map((row, idx) => {
                  const isExpanded = expandedDay === row.date;
                  const rowNumber = (validCurrentPage - 1) * pageSize + idx + 1;

                  return (
                    <React.Fragment key={row.date}>
                      <motion.tr 
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: Math.min(idx * 0.02, 0.3), duration: 0.2 }}
                        onClick={() => setExpandedDay(isExpanded ? null : row.date)}
                        className={`transition-colors cursor-pointer select-none ${
                          isExpanded 
                            ? 'bg-emerald-50/50' 
                            : row.hasActivity 
                              ? 'hover:bg-emerald-50/20 bg-white' 
                              : 'hover:bg-gray-50/80 bg-gray-50/20 text-gray-400'
                        }`}
                      >
                        {/* Expand Icon / Index */}
                        <td className="py-3 px-2 text-center text-gray-400 font-sans">
                          {row.hasActivity ? (
                            <button
                              type="button"
                              className="text-gray-400 hover:text-emerald-700 transition-colors"
                              title="Toggle day transaction breakdown"
                            >
                              {isExpanded ? (
                                <ChevronDown className="w-3.5 h-3.5 text-emerald-600" />
                              ) : (
                                <ChevronRight className="w-3.5 h-3.5" />
                              )}
                            </button>
                          ) : (
                            <span className="text-[10px] text-gray-300">{rowNumber}</span>
                          )}
                        </td>

                        {/* Date */}
                        <td className="py-3 px-3 font-sans font-bold text-gray-900 whitespace-nowrap">
                          {new Date(row.date).toLocaleDateString('en-GB', {
                            day: '2-digit',
                            month: '2-digit',
                            year: '2-digit'
                          })}
                        </td>

                        {/* Opening Balance */}
                        <td className="py-3 px-3 text-right bg-emerald-50/50 font-bold text-emerald-950 border-r border-emerald-200/50">
                          {formatNum(row.openingBalance)}
                        </td>

                        {/* Total Sale */}
                        <td className="py-3 px-3 text-right font-black text-gray-900 bg-blue-100/35">
                          {formatNum(row.totalSale)}
                        </td>

                        {/* Credit Sale */}
                        <td className={`py-3 px-3 text-right bg-blue-50/20 ${row.creditSale > 0 ? 'text-amber-800 font-bold' : 'text-gray-300'}`}>
                          {formatNum(row.creditSale)}
                        </td>

                        {/* Bank Sale */}
                        <td className={`py-3 px-3 text-right bg-blue-50/20 ${row.bankSale > 0 ? 'text-blue-800 font-bold' : 'text-gray-300'}`}>
                          {formatNum(row.bankSale)}
                        </td>

                        {/* Mobile Money Sale */}
                        <td className={`py-3 px-3 text-right bg-blue-50/20 ${row.mobileMoneySale > 0 ? 'text-purple-800 font-bold' : 'text-gray-300'}`}>
                          {formatNum(row.mobileMoneySale)}
                        </td>

                        {/* Cash Sale */}
                        <td className={`py-3 px-3 text-right bg-blue-100/40 border-r border-blue-200/50 ${row.cashSale > 0 ? 'text-emerald-800 font-black' : 'text-gray-300'}`}>
                          {formatNum(row.cashSale)}
                        </td>

                        {/* Received for Credit Sale */}
                        <td className={`py-3 px-3 text-right bg-rose-50/20 ${row.receivedCreditSale > 0 || (row.mobileMoneyCustomerIn && row.mobileMoneyCustomerIn > 0) || (row.bankCustomerIn && row.bankCustomerIn > 0) ? 'text-teal-800 font-bold' : 'text-gray-300'}`}>
                          <div>{formatNum(row.receivedCreditSale)}</div>
                          {row.mobileMoneyCustomerIn && row.mobileMoneyCustomerIn > 0 ? (
                            <div className="text-[10px] font-bold text-purple-700">+{formatNum(row.mobileMoneyCustomerIn)} MoMo</div>
                          ) : null}
                          {row.bankCustomerIn && row.bankCustomerIn > 0 ? (
                            <div className="text-[10px] font-bold text-blue-700">+{formatNum(row.bankCustomerIn)} Bank</div>
                          ) : null}
                        </td>

                        {/* Cash Purchase */}
                        <td className={`py-3 px-3 text-right bg-rose-50/30 ${row.cashPurchase > 0 ? 'text-rose-700 font-bold' : 'text-gray-300'}`}>
                          {formatNum(row.cashPurchase)}
                        </td>

                        {/* Cash Expense */}
                        <td className={`py-3 px-3 text-right bg-rose-50/30 ${row.cashExpense > 0 || (row.mobileMoneyExpense && row.mobileMoneyExpense > 0) || (row.bankExpense && row.bankExpense > 0) ? 'text-rose-700 font-bold' : 'text-gray-300'}`}>
                          <div>{formatNum(row.cashExpense)}</div>
                          {row.mobileMoneyExpense && row.mobileMoneyExpense > 0 ? (
                            <div className="text-[10px] font-bold text-purple-700">-{formatNum(row.mobileMoneyExpense)} Airtel</div>
                          ) : null}
                          {row.bankExpense && row.bankExpense > 0 ? (
                            <div className="text-[10px] font-bold text-blue-700">-{formatNum(row.bankExpense)} Bank</div>
                          ) : null}
                        </td>

                        {/* Cash Payment For Purchase */}
                        <td className={`py-3 px-3 text-right bg-rose-50/20 ${row.cashPaymentForPurchase > 0 ? 'text-amber-900 font-bold' : 'text-gray-300'}`}>
                          {formatNum(row.cashPaymentForPurchase)}
                        </td>

                        {/* Mobile Money Payment For Purchase */}
                        <td className={`py-3 px-3 text-right bg-rose-100/30 border-r border-rose-200/50 ${row.mobileMoneyPaymentForPurchase && row.mobileMoneyPaymentForPurchase > 0 ? 'text-purple-900 font-bold' : 'text-gray-300'}`}>
                          {formatNum(row.mobileMoneyPaymentForPurchase || 0)}
                        </td>

                        {/* Cash in Bank */}
                        <td className={`py-3 px-3 text-right bg-indigo-50/20 ${row.cashInBank > 0 ? 'text-indigo-800 font-bold' : 'text-gray-300'}`}>
                          {formatNum(row.cashInBank)}
                        </td>

                        {/* Cash Out Bank */}
                        <td className={`py-3 px-3 text-right bg-indigo-50/20 border-r border-indigo-200/50 ${row.cashOutFromBank > 0 ? 'text-indigo-800 font-bold' : 'text-gray-300'}`}>
                          {formatNum(row.cashOutFromBank)}
                        </td>

                        {/* Closing Balance */}
                        <td className="py-3 px-3 text-right font-black bg-emerald-100/50 text-emerald-950">
                          {formatNum(row.closingBalance)}
                        </td>
                      </motion.tr>

                      {/* Expandable Transaction Details Drawer */}
                      {isExpanded && (
                        <tr>
                          <td colSpan={16} className="bg-slate-50/80 p-4 font-sans border-b border-emerald-100">
                            <div className="bg-white rounded-2xl p-4 border border-gray-200/80 shadow-xs space-y-4">
                              <div className="flex items-center justify-between border-b border-gray-100 pb-2">
                                <h4 className="text-xs font-bold uppercase tracking-wider text-gray-700 flex items-center gap-2">
                                  <Receipt className="w-4 h-4 text-emerald-600" />
                                  <span>Transactions Audit for {row.date}</span>
                                </h4>
                                <span className="text-[11px] font-bold text-gray-500">
                                  Closing Cash at Store: <span className="text-emerald-700 font-mono">{formatCur(row.closingBalance)}</span>
                                </span>
                              </div>

                              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
                                {/* Sales Invoices */}
                                <div className="space-y-2">
                                  <span className="text-[11px] font-bold text-gray-600 uppercase flex items-center gap-1">
                                    <TrendingUp className="w-3.5 h-3.5 text-blue-500" />
                                    <span>Sales Invoices ({row.details?.sales?.length || 0})</span>
                                  </span>
                                  {row.details?.sales && row.details.sales.length > 0 ? (
                                    <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                                      {row.details.sales.map((s: any) => (
                                        <div
                                          key={s.id}
                                          onClick={() => handleOpenInvoice(s)}
                                          className="p-2.5 rounded-xl bg-gray-50/90 hover:bg-blue-50/70 border border-gray-200/80 hover:border-blue-300 transition-all cursor-pointer group shadow-2xs"
                                          title="Click to open invoice"
                                        >
                                          <div className="flex justify-between items-center font-bold text-gray-900">
                                            <span className="flex items-center gap-1.5 group-hover:text-blue-700 transition-colors">
                                              <Receipt className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                                              <span className="underline decoration-blue-300 underline-offset-2">{s.invoiceNumber}</span>
                                              <ExternalLink className="w-3 h-3 text-gray-400 group-hover:text-blue-600 opacity-60 group-hover:opacity-100 transition-opacity" />
                                            </span>
                                            <span className="text-gray-900 font-mono font-bold">{formatCur(s.totalAmount)}</span>
                                          </div>
                                          <div className="text-gray-500 flex justify-between items-center mt-1 text-[10px]">
                                            <span className="font-medium text-gray-700">{s.customer?.name || 'Walk-in Customer'}</span>
                                            <span className="uppercase text-[9px] font-extrabold px-1.5 py-0.5 bg-gray-200/80 text-gray-700 rounded">
                                              {s.paymentType}
                                            </span>
                                          </div>

                                          {/* Connected Items List */}
                                          {s.items && s.items.length > 0 && (
                                            <div className="mt-2 pt-1.5 border-t border-gray-200/60 space-y-1">
                                              <span className="text-[10px] font-bold text-gray-500 uppercase flex items-center gap-1">
                                                <Package className="w-3 h-3 text-blue-500" />
                                                <span>Connected Items ({s.items.length})</span>
                                              </span>
                                              <div className="space-y-1">
                                                {s.items.map((item: any, idx: number) => {
                                                  const prodId = item.productId || item.product?.id;
                                                  return (
                                                    <div
                                                      key={item.id || idx}
                                                      onClick={(e) => handleOpenProduct(prodId, e)}
                                                      className="flex items-center justify-between p-1.5 rounded-lg bg-white hover:bg-blue-100/70 border border-gray-100 hover:border-blue-200 text-[10.5px] transition-all cursor-pointer group/item"
                                                      title="Click to open item in master"
                                                    >
                                                      <div className="min-w-0 flex items-center gap-1.5">
                                                        <span className="w-1.5 h-1.5 rounded-full bg-blue-500 shrink-0" />
                                                        <span className="font-semibold text-gray-800 truncate group-hover/item:text-blue-700">
                                                          {item.product?.name || item.product?.sku || 'Item'}
                                                        </span>
                                                        {item.product?.sku && item.product?.sku !== item.product?.name && (
                                                          <span className="text-[9px] font-mono text-gray-400">({item.product.sku})</span>
                                                        )}
                                                      </div>
                                                      <div className="flex items-center gap-1.5 shrink-0 font-mono text-[10px] text-gray-600">
                                                        <span>{item.quantity} qty</span>
                                                        <span className="text-gray-300">•</span>
                                                        <span className="font-bold text-gray-800">{formatCur(item.totalPrice || item.quantity * item.unitPrice)}</span>
                                                        <ExternalLink className="w-2.5 h-2.5 text-gray-400 group-hover/item:text-blue-600 opacity-60 group-hover/item:opacity-100 transition-opacity" />
                                                      </div>
                                                    </div>
                                                  );
                                                })}
                                              </div>
                                            </div>
                                          )}
                                        </div>
                                      ))}
                                    </div>
                                  ) : (
                                    <p className="text-[11px] text-gray-400 italic">No sales recorded</p>
                                  )}
                                </div>

                                {/* Purchase Invoices */}
                                <div className="space-y-2">
                                  <span className="text-[11px] font-bold text-gray-600 uppercase flex items-center gap-1">
                                    <Building2 className="w-3.5 h-3.5 text-rose-500" />
                                    <span>Purchases ({row.details?.purchases?.length || 0})</span>
                                  </span>
                                  {row.details?.purchases && row.details.purchases.length > 0 ? (
                                    <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                                      {row.details.purchases.map((p: any) => (
                                        <div
                                          key={p.id}
                                          onClick={() => handleOpenInvoice(p)}
                                          className="p-2.5 rounded-xl bg-gray-50/90 hover:bg-rose-50/70 border border-gray-200/80 hover:border-rose-300 transition-all cursor-pointer group shadow-2xs"
                                          title="Click to open invoice"
                                        >
                                          <div className="flex justify-between items-center font-bold text-gray-900">
                                            <span className="flex items-center gap-1.5 group-hover:text-rose-700 transition-colors">
                                              <Receipt className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                                              <span className="underline decoration-rose-300 underline-offset-2">{p.invoiceNumber}</span>
                                              <ExternalLink className="w-3 h-3 text-gray-400 group-hover:text-rose-600 opacity-60 group-hover:opacity-100 transition-opacity" />
                                            </span>
                                            <span className="text-gray-900 font-mono font-bold">{formatCur(p.totalAmount)}</span>
                                          </div>
                                          <div className="text-gray-500 flex justify-between items-center mt-1 text-[10px]">
                                            <span className="font-medium text-gray-700">{p.supplier?.name || 'Vendor'}</span>
                                            <span className="uppercase text-[9px] font-extrabold px-1.5 py-0.5 bg-gray-200/80 text-gray-700 rounded">
                                              {p.paymentType}
                                            </span>
                                          </div>

                                          {/* Connected Items List */}
                                          {p.items && p.items.length > 0 && (
                                            <div className="mt-2 pt-1.5 border-t border-gray-200/60 space-y-1">
                                              <span className="text-[10px] font-bold text-gray-500 uppercase flex items-center gap-1">
                                                <Package className="w-3 h-3 text-rose-500" />
                                                <span>Connected Items ({p.items.length})</span>
                                              </span>
                                              <div className="space-y-1">
                                                {p.items.map((item: any, idx: number) => {
                                                  const prodId = item.productId || item.product?.id;
                                                  return (
                                                    <div
                                                      key={item.id || idx}
                                                      onClick={(e) => handleOpenProduct(prodId, e)}
                                                      className="flex items-center justify-between p-1.5 rounded-lg bg-white hover:bg-rose-100/70 border border-gray-100 hover:border-rose-200 text-[10.5px] transition-all cursor-pointer group/item"
                                                      title="Click to open item in master"
                                                    >
                                                      <div className="min-w-0 flex items-center gap-1.5">
                                                        <span className="w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0" />
                                                        <span className="font-semibold text-gray-800 truncate group-hover/item:text-rose-700">
                                                          {item.product?.name || item.product?.sku || 'Item'}
                                                        </span>
                                                        {item.product?.sku && item.product?.sku !== item.product?.name && (
                                                          <span className="text-[9px] font-mono text-gray-400">({item.product.sku})</span>
                                                        )}
                                                      </div>
                                                      <div className="flex items-center gap-1.5 shrink-0 font-mono text-[10px] text-gray-600">
                                                        <span>{item.quantity} qty</span>
                                                        <span className="text-gray-300">•</span>
                                                        <span className="font-bold text-gray-800">{formatCur(item.totalPrice || item.quantity * item.unitPrice)}</span>
                                                        <ExternalLink className="w-2.5 h-2.5 text-gray-400 group-hover/item:text-rose-600 opacity-60 group-hover/item:opacity-100 transition-opacity" />
                                                      </div>
                                                    </div>
                                                  );
                                                })}
                                              </div>
                                            </div>
                                          )}
                                        </div>
                                      ))}
                                    </div>
                                  ) : (
                                    <p className="text-[11px] text-gray-400 italic">No purchases recorded</p>
                                  )}
                                </div>

                                {/* Expenses */}
                                <div className="space-y-2">
                                  <span className="text-[11px] font-bold text-gray-600 uppercase flex items-center gap-1">
                                    <Wallet className="w-3.5 h-3.5 text-rose-500" />
                                    <span>Expenses ({row.details?.expenses?.length || 0})</span>
                                  </span>
                                  {row.details?.expenses && row.details.expenses.length > 0 ? (
                                    <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
                                      {row.details.expenses.map((e: any) => {
                                        const isCancelled = Boolean(e.isCancelled || (e.description || '').includes('[CANCELLED]') || (e.notes || '').includes('[CANCELLED]'));
                                        const cleanDesc = (e.description || '').replace(/^\[CANCELLED\]\s*/i, '');
                                        const rawNotes = e.notes || '';
                                        const tagMatch = rawNotes.match(/\[INV_REF:([^\]]+)\]/);
                                        const invNo = tagMatch ? tagMatch[1] : (rawNotes.match(/INV-\d{4}-[SP]\d+/i)?.[0] || null);
                                        const isSales = invNo?.includes('-S') || rawNotes.toLowerCase().includes('sales invoice');
                                        const isPurchase = invNo?.includes('-P') || rawNotes.toLowerCase().includes('purchase invoice');
                                        const cleanNotes = rawNotes.replace(/\[INV_REF:[^\]]+\]\s*/g, '').trim();

                                        return (
                                          <div
                                            key={e.id}
                                            onClick={() => {
                                              if (invNo) {
                                                navigate(isSales ? `/invoices/sales?search=${invNo}` : `/invoices/purchase?search=${invNo}`);
                                              } else {
                                                handleOpenExpenses();
                                              }
                                            }}
                                            className={`p-2 rounded-xl text-[11px] transition-all cursor-pointer group ${
                                              isCancelled
                                                ? 'bg-rose-50/20 border border-dashed border-rose-200/80 text-gray-400 opacity-75'
                                                : 'bg-gray-50/90 hover:bg-rose-50/70 border border-gray-200/80 hover:border-rose-300 text-gray-900'
                                            }`}
                                            title={isCancelled ? 'Cancelled operating expense' : (invNo ? `Click to view ${isSales ? 'Sales' : 'Purchase'} Invoice ${invNo}` : 'Click to view in Expenses')}
                                          >
                                            <div className="flex justify-between font-bold">
                                              <span className={`truncate max-w-[120px] flex items-center gap-1 ${isCancelled ? 'line-through text-gray-400' : 'group-hover:text-rose-700 text-gray-900'}`}>
                                                <span>{cleanDesc}</span>
                                                <ExternalLink className="w-2.5 h-2.5 text-gray-400 group-hover:text-rose-600 opacity-60 group-hover:opacity-100 transition-opacity" />
                                              </span>
                                              <div className="flex items-center gap-1.5 flex-shrink-0">
                                                <span className={isCancelled ? 'line-through text-gray-400 font-mono text-xs' : 'font-mono text-xs text-gray-900'}>
                                                  {formatCur(e.amount)}
                                                </span>
                                                {isCancelled ? (
                                                  <button
                                                    type="button"
                                                    onClick={(ev) => {
                                                      ev.stopPropagation();
                                                      handleRestoreMovement(e.id);
                                                    }}
                                                    className="p-0.5 rounded text-emerald-600 hover:text-emerald-700 hover:bg-emerald-100/60 transition-colors"
                                                    title="Restore this expense"
                                                  >
                                                    <RotateCcw className="w-3.5 h-3.5" />
                                                  </button>
                                                ) : (
                                                  <button
                                                    type="button"
                                                    onClick={(ev) => {
                                                      ev.stopPropagation();
                                                      setDeleteModalMovement({
                                                        id: e.id,
                                                        amount: e.amount,
                                                        displayTitle: cleanDesc || 'Expense',
                                                        displaySubtitle: cleanNotes || 'Operating Expense',
                                                        displayBadge: e.paymentType || 'CASH',
                                                        displayNote: cleanNotes,
                                                      });
                                                    }}
                                                    className="p-0.5 rounded text-gray-400 hover:text-rose-600 hover:bg-rose-100/60 transition-colors"
                                                    title="Cancel this expense"
                                                  >
                                                    <Trash2 className="w-3.5 h-3.5" />
                                                  </button>
                                                )}
                                              </div>
                                            </div>

                                            {invNo && (
                                              <div 
                                                onClick={(ev) => {
                                                  ev.stopPropagation();
                                                  navigate(isSales ? `/invoices/sales?search=${invNo}` : `/invoices/purchase?search=${invNo}`);
                                                }}
                                                className="inline-flex items-center gap-1 mt-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 transition-colors cursor-pointer"
                                                title={`Click to view ${isSales ? 'Sales' : 'Purchase'} Invoice ${invNo}`}
                                              >
                                                <Receipt className="w-3 h-3 text-indigo-600" />
                                                <span className="font-mono">{invNo}</span>
                                                <span className="text-[9px] font-normal uppercase text-indigo-500">({isSales ? 'Sale' : 'Purchase'})</span>
                                                <ExternalLink className="w-2.5 h-2.5 text-indigo-400" />
                                              </div>
                                            )}

                                            <div className="text-gray-500 flex justify-between mt-1 items-center">
                                              <span className={isCancelled ? 'text-[10px] text-rose-500 font-medium' : 'text-[10px] text-gray-500 truncate max-w-[140px]'}>
                                                {isCancelled ? 'Cancelled & Reversed' : (cleanNotes || 'Operating Expense')}
                                              </span>
                                              <span className={`uppercase text-[9px] font-extrabold px-1.5 py-0.2 rounded ${
                                                isCancelled
                                                  ? 'bg-rose-100 text-rose-700 border border-rose-200'
                                                  : 'bg-gray-200 text-gray-800'
                                              }`}>
                                                {isCancelled ? 'CANCELLED' : e.paymentType}
                                              </span>
                                            </div>
                                          </div>
                                        );
                                      })}
                                    </div>
                                  ) : (
                                    <p className="text-[11px] text-gray-400 italic">No expenses recorded</p>
                                  )}
                                </div>

                                {/* Payments & Movements */}
                                <div className="space-y-2">
                                  <span className="text-[11px] font-bold text-gray-600 uppercase flex items-center gap-1">
                                    <CreditCard className="w-3.5 h-3.5 text-indigo-500" />
                                    <span>Movements ({row.details?.payments?.length || 0})</span>
                                  </span>
                                  {row.details?.payments && row.details.payments.length > 0 ? (
                                    <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                                      {row.details.payments.map((m: any) => {
                                        const descLower = (m.description || '').toLowerCase();
                                        const isDeposit = m.movementCategory === 'BANK_DEPOSIT' || 
                                          descLower.includes('[bank_deposit]') ||
                                          descLower.includes('deposit') || 
                                          descLower.includes('to bank') || 
                                          descLower.includes('cash in bank') || 
                                          descLower.includes('store to bank') || 
                                          descLower.includes('vadharo') ||
                                          (m.paymentType === 'CASH' && m.direction === 'OUT' && !m.supplierId && !m.customerId && !m.supplier && !m.customer);

                                        const isWithdraw = m.movementCategory === 'BANK_WITHDRAWAL' || 
                                          descLower.includes('[bank_withdrawal]') ||
                                          descLower.includes('withdraw') || 
                                          descLower.includes('from bank') || 
                                          descLower.includes('bank to store');

                                        const displayTitle = m.movementTitle || (
                                          isDeposit ? 'Deposit Store Cash into Bank' :
                                          isWithdraw ? 'Withdraw Cash from Bank into Store' :
                                          m.customer?.name ? `Customer Receipt: ${m.customer.name}` :
                                          m.supplier?.name ? `Supplier Payout: ${m.supplier.name}` :
                                          (m.description || (m.direction === 'IN' ? 'Cash IN' : 'Cash OUT'))
                                        );

                                        const displaySubtitle = m.movementSubtitle || (
                                          isDeposit ? 'Cash OUT from store ➔ Bank IN' :
                                          isWithdraw ? 'Bank OUT ➔ Cash IN to store' :
                                          m.customerId ? (m.paymentType === 'MOBILE_MONEY' ? 'Customer Receipt (MoMo IN)' : m.paymentType === 'BANK' ? 'Customer Receipt (Bank IN)' : 'Customer Receipt (Cash IN)') :
                                          m.supplierId ? (m.paymentType === 'MOBILE_MONEY' ? 'Supplier Payout (MoMo OUT)' : m.paymentType === 'BANK' ? 'Supplier Payout (Bank OUT)' : 'Supplier Payout (Cash OUT)') :
                                          (m.direction === 'IN' ? 'Cash IN' : 'Cash OUT')
                                        );

                                        const displayBadge = m.movementBadge || (
                                          isDeposit ? 'CASH → BANK' :
                                          isWithdraw ? 'BANK → CASH' :
                                          m.paymentType
                                        );

                                        const isCancelled = Boolean(m.isCancelled || m.movementBadge === 'CANCELLED' || (m.description || '').includes('[CANCELLED]'));

                                        // Note extraction
                                        const rawNote = m.cleanNote || (
                                          m.description && m.description.toLowerCase() !== displayTitle.toLowerCase() ? m.description : null
                                        );
                                        const displayNote = rawNote ? rawNote.replace(/^\[[A-Z_]+\]\s*(.*:\s*)?/, '') : null;

                                        return (
                                          <div
                                            key={m.id}
                                            className={`p-2.5 rounded-xl text-[11px] shadow-2xs transition-colors ${
                                              isCancelled
                                                ? 'bg-rose-50/20 border border-dashed border-rose-200/80 text-gray-400 opacity-80'
                                                : 'bg-gray-50/90 border border-gray-200/80 hover:border-gray-300'
                                            }`}
                                          >
                                            <div className="flex justify-between items-start gap-2 font-bold text-gray-900">
                                              <div className="flex flex-col min-w-0 pr-2">
                                                <span
                                                  className={`font-black text-xs truncate ${isCancelled ? 'line-through text-gray-400' : 'text-gray-900'}`}
                                                  title={displayTitle}
                                                >
                                                  {displayTitle}
                                                </span>
                                                {displayNote && (
                                                  <span className={`text-[10px] font-semibold truncate mt-0.5 ${isCancelled ? 'text-gray-400 line-through' : 'text-emerald-700'}`} title={displayNote}>
                                                    Note: {displayNote}
                                                  </span>
                                                )}
                                              </div>
                                              <div className="flex items-center gap-1.5 flex-shrink-0">
                                                <span className={`font-mono font-black whitespace-nowrap text-xs ${isCancelled ? 'line-through text-gray-400' : 'text-gray-900'}`}>
                                                  {formatCur(m.amount)}
                                                </span>
                                                {isCancelled ? (
                                                  <button
                                                    type="button"
                                                    onClick={(ev) => {
                                                      ev.stopPropagation();
                                                      handleRestoreMovement(m.id);
                                                    }}
                                                    className="p-1 rounded-lg text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 transition-colors flex items-center gap-0.5"
                                                    title="Restore this movement"
                                                  >
                                                    <RotateCcw className="w-3.5 h-3.5" />
                                                    <span className="text-[10px] font-bold">Restore</span>
                                                  </button>
                                                ) : (
                                                  <button
                                                    type="button"
                                                    onClick={(ev) => {
                                                      ev.stopPropagation();
                                                      setDeleteModalMovement({
                                                        ...m,
                                                        displayTitle,
                                                        displaySubtitle,
                                                        displayBadge,
                                                        displayNote,
                                                      });
                                                    }}
                                                    className="p-1 rounded-lg text-gray-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                                                    title="Cancel this cash movement"
                                                  >
                                                    <Trash2 className="w-3.5 h-3.5" />
                                                  </button>
                                                )}
                                              </div>
                                            </div>
                                            <div className="text-gray-500 flex justify-between items-center mt-1.5 pt-1 border-t border-gray-200/50">
                                              <span className="truncate text-[10px] font-medium flex items-center gap-1">
                                                {isCancelled ? (
                                                  <span className="text-rose-500 font-semibold flex items-center gap-1">
                                                    <Ban className="w-3 h-3 text-rose-500" /> Cancelled & Reversed
                                                  </span>
                                                ) : (
                                                  <span className="text-gray-600">{displaySubtitle}</span>
                                                )}
                                              </span>
                                              <span className={`uppercase text-[9px] font-black px-1.5 py-0.5 rounded tracking-wide ${
                                                isCancelled
                                                  ? 'bg-rose-100 text-rose-700 border border-rose-200'
                                                  : displayBadge === 'CASH → BANK' ? 'bg-indigo-100 text-indigo-800 border border-indigo-200' :
                                                  displayBadge === 'BANK → CASH' ? 'bg-cyan-100 text-cyan-800 border border-cyan-200' :
                                                  displayBadge === 'MOBILE_MONEY' || displayBadge === 'MOMO' ? 'bg-purple-100 text-purple-800 border border-purple-200' :
                                                  displayBadge === 'BANK' ? 'bg-blue-100 text-blue-800 border border-blue-200' :
                                                  'bg-emerald-100 text-emerald-800 border border-emerald-200'
                                              }`}>
                                                {isCancelled ? 'CANCELLED' : displayBadge}
                                              </span>
                                            </div>
                                          </div>
                                        );
                                      })}
                                    </div>
                                  ) : (
                                    <p className="text-[11px] text-gray-400 italic">No cash movements recorded</p>
                                  )}
                                </div>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>

            {/* Summary Totals Footer */}
            {displayedDays.length > 0 && (
              <tfoot className="font-mono text-xs border-t-2 border-gray-300 font-bold">
                <tr className="text-gray-800">
                  <td colSpan={2} className="py-3.5 px-3 text-left font-sans font-extrabold text-emerald-950 uppercase tracking-wider text-[11px] bg-emerald-50/60">
                    Period Totals ({displayedDays.length} Days)
                  </td>
                  <td className="py-3.5 px-3 text-right text-gray-400 font-sans text-[11px] bg-emerald-50/60 border-r border-emerald-200/60">—</td>
                  <td className="py-3.5 px-3 text-right font-black text-blue-950 bg-blue-100/60">
                    {formatNum(periodTotals.totalSale)}
                  </td>
                  <td className="py-3.5 px-3 text-right text-amber-800 bg-blue-50/50">
                    {formatNum(periodTotals.creditSale)}
                  </td>
                  <td className="py-3.5 px-3 text-right text-blue-800 bg-blue-50/50">
                    {formatNum(periodTotals.bankSale)}
                  </td>
                  <td className="py-3.5 px-3 text-right text-purple-800 bg-blue-50/50">
                    {formatNum(periodTotals.mobileMoneySale)}
                  </td>
                  <td className="py-3.5 px-3 text-right font-black text-emerald-800 bg-blue-100/60 border-r border-blue-200/60">
                    {formatNum(periodTotals.cashSale)}
                  </td>
                  <td className="py-3.5 px-3 text-right text-teal-800 bg-rose-50/50">
                    {formatNum(periodTotals.receivedCreditSale)}
                  </td>
                  <td className="py-3.5 px-3 text-right text-rose-800 bg-rose-100/60 font-bold">
                    {formatNum(periodTotals.cashPurchase)}
                  </td>
                  <td className="py-3.5 px-3 text-right text-rose-800 bg-rose-100/60 font-bold">
                    {formatNum(periodTotals.cashExpense)}
                  </td>
                  <td className="py-3.5 px-3 text-right text-amber-900 bg-rose-50/50">
                    {formatNum(periodTotals.cashPaymentForPurchase)}
                  </td>
                  <td className="py-3.5 px-3 text-right text-purple-900 bg-rose-100/60 font-bold border-r border-rose-200/60">
                    {formatNum(periodTotals.mobileMoneyPaymentForPurchase || 0)}
                  </td>
                  <td className="py-3.5 px-3 text-right text-indigo-800 bg-indigo-50/50">
                    {formatNum(periodTotals.cashInBank)}
                  </td>
                  <td className="py-3.5 px-3 text-right text-indigo-800 bg-indigo-50/50 border-r border-indigo-200/60">
                    {formatNum(periodTotals.cashOutFromBank)}
                  </td>
                  <td className="py-3.5 px-3 text-right font-black bg-emerald-200/80 text-emerald-950 font-sans">
                    {formatCur(summary?.currentStoreCash || 0)}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>

        {/* PAGINATION FOOTER */}
        {totalItems > 0 && (
          <div className="px-5 py-3.5 border-t border-gray-100 bg-gray-50/60 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-gray-600 select-none">
            {/* Left: Rows Per Page & Counter */}
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <span className="text-gray-500 font-medium">Rows per page:</span>
                <select
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setCurrentPage(1);
                  }}
                  className="bg-white border border-gray-200 hover:border-emerald-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20 rounded-lg px-2.5 py-1 text-xs text-gray-700 outline-none cursor-pointer font-semibold transition-all shadow-2xs"
                >
                  {[10, 20, 50, 100].map(opt => (
                    <option key={opt} value={opt}>{opt}</option>
                  ))}
                </select>
              </div>

              <span className="text-gray-500 font-medium">
                Showing <span className="font-bold text-gray-900">{(validCurrentPage - 1) * pageSize + 1}</span> to{' '}
                <span className="font-bold text-gray-900">{Math.min(validCurrentPage * pageSize, totalItems)}</span> of{' '}
                <span className="font-bold text-gray-900">{totalItems}</span> records
              </span>
            </div>

            {/* Right: Page Navigation Buttons */}
            <div className="flex items-center gap-1">
              <button
                onClick={() => setCurrentPage(1)}
                disabled={validCurrentPage === 1}
                className="p-1.5 rounded-lg hover:bg-emerald-100/70 hover:text-emerald-700 disabled:opacity-30 disabled:hover:bg-transparent text-gray-600 transition-all cursor-pointer"
                title="First Page"
              >
                <ChevronsLeft className="w-4 h-4" />
              </button>

              <button
                onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                disabled={validCurrentPage === 1}
                className="p-1.5 rounded-lg hover:bg-emerald-100/70 hover:text-emerald-700 disabled:opacity-30 disabled:hover:bg-transparent text-gray-600 transition-all cursor-pointer"
                title="Previous Page"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-1 mx-1">
                {pageNumbers.map((p, i) => {
                  if (typeof p === 'string') {
                    return (
                      <span key={`ellipsis-${i}`} className="px-1.5 text-gray-400">
                        {p}
                      </span>
                    );
                  }
                  return (
                    <button
                      key={p}
                      onClick={() => setCurrentPage(p)}
                      className={`min-w-7 h-7 px-2 text-xs rounded-lg font-bold transition-all cursor-pointer ${
                        validCurrentPage === p
                          ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/30'
                          : 'text-gray-600 hover:bg-gray-100'
                      }`}
                    >
                      {p}
                    </button>
                  );
                })}
              </div>

              <button
                onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                disabled={validCurrentPage === totalPages}
                className="p-1.5 rounded-lg hover:bg-emerald-100/70 hover:text-emerald-700 disabled:opacity-30 disabled:hover:bg-transparent text-gray-600 transition-all cursor-pointer"
                title="Next Page"
              >
                <ChevronRight className="w-4 h-4" />
              </button>

              <button
                onClick={() => setCurrentPage(totalPages)}
                disabled={validCurrentPage === totalPages}
                className="p-1.5 rounded-lg hover:bg-emerald-100/70 hover:text-emerald-700 disabled:opacity-30 disabled:hover:bg-transparent text-gray-600 transition-all cursor-pointer"
                title="Last Page"
              >
                <ChevronsRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* MODAL: SETUP OPENING BALANCES */}
      <AnimatePresence>
        {isConfigModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl border border-gray-100 space-y-4"
            >
              <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                <div className="flex items-center gap-2">
                  <Settings className="w-5 h-5 text-emerald-600" />
                  <h3 className="font-black text-gray-900 text-lg">Setup Starting Opening Balances</h3>
                </div>
                <button
                  onClick={() => setIsConfigModalOpen(false)}
                  className="p-1 rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSaveConfig} className="space-y-4 text-xs">
                <div>
                  <label className="block text-gray-700 font-bold mb-1">
                    Initial Cash at Store Opening Balance ({symbol}) *
                  </label>
                  <input
                    type="number"
                    required
                    value={configForm.initialOpeningCash}
                    onChange={e => setConfigForm({ ...configForm, initialOpeningCash: Number(e.target.value) })}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-sm text-gray-900 outline-none focus:border-emerald-500 font-mono font-bold"
                  />
                  <span className="text-[11px] text-gray-400 mt-0.5 block">
                    Starting cash balance before earliest transaction (defaults to 0 unless configured).
                  </span>
                </div>

                <div>
                  <label className="block text-gray-700 font-bold mb-1">
                    Initial Bank Account Balance ({symbol})
                  </label>
                  <input
                    type="number"
                    value={configForm.initialOpeningBank}
                    onChange={e => setConfigForm({ ...configForm, initialOpeningBank: Number(e.target.value) })}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-sm text-gray-900 outline-none focus:border-emerald-500 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-gray-700 font-bold mb-1">
                    Initial Airtel / Mobile Money Balance ({symbol})
                  </label>
                  <input
                    type="number"
                    value={configForm.initialOpeningAirtel}
                    onChange={e => setConfigForm({ ...configForm, initialOpeningAirtel: Number(e.target.value) })}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-sm text-gray-900 outline-none focus:border-emerald-500 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-gray-700 font-bold mb-1">
                    Audit Notes / Reference
                  </label>
                  <input
                    type="text"
                    value={configForm.notes}
                    onChange={e => setConfigForm({ ...configForm, notes: e.target.value })}
                    placeholder="e.g. Audited cash balance on Day 1"
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs text-gray-800 outline-none focus:border-emerald-500"
                  />
                </div>

                <div className="pt-2 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsConfigModalOpen(false)}
                    className="px-4 py-2 rounded-xl text-gray-600 hover:bg-gray-100 font-bold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold shadow-md shadow-emerald-600/30"
                  >
                    Save & Recalculate
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL: QUICK CASH MOVEMENT ENTRY */}
      <AnimatePresence>
        {isEntryModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-3xl p-6 max-w-lg w-full shadow-2xl border border-gray-100 space-y-4"
            >
              <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                <div className="flex items-center gap-2">
                  <PlusCircle className="w-5 h-5 text-emerald-600" />
                  <h3 className="font-black text-gray-900 text-lg">Record Cash Movement</h3>
                </div>
                <button
                  onClick={() => setIsEntryModalOpen(false)}
                  className="p-1 rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSaveQuickEntry} className="space-y-4 text-xs">
                {/* Custom Elegant Movement Type Selector */}
                <div className="relative pt-1" ref={movementDropdownRef}>
                  <label className="block text-gray-700 font-bold mb-1.5 text-xs">
                    Movement Type *
                  </label>
                  
                  {(() => {
                    const currentConfig = MOVEMENT_CONFIGS.find(opt => opt.value === entryForm.type) || MOVEMENT_CONFIGS[0];
                    const CurrentIcon = currentConfig.icon;
                    return (
                      <>
                        <button
                          type="button"
                          onClick={() => setIsMovementDropdownOpen(!isMovementDropdownOpen)}
                          className={`w-full p-2.5 rounded-2xl border text-left flex items-center justify-between transition-all bg-white cursor-pointer ${
                            isMovementDropdownOpen 
                              ? 'border-emerald-500 ring-4 ring-emerald-500/10 shadow-sm' 
                              : 'border-gray-200 hover:border-emerald-400 hover:bg-gray-50/40 shadow-2xs'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className={`w-9 h-9 rounded-xl flex items-center justify-center border shrink-0 ${currentConfig.iconBg}`}>
                              <CurrentIcon className={`w-4 h-4 ${currentConfig.iconColor}`} />
                            </div>
                            <div className="min-w-0 pr-1">
                              <div className="flex items-center gap-2">
                                <span className="font-black text-gray-900 text-xs truncate">
                                  {currentConfig.title}
                                </span>
                                <span className={`text-[9px] font-black px-1.5 py-0.5 rounded border uppercase tracking-wide shrink-0 ${currentConfig.badgeStyle}`}>
                                  {currentConfig.badge}
                                </span>
                              </div>
                              <p className="text-[10.5px] text-gray-500 truncate mt-0.5 font-medium">
                                {currentConfig.subtitle}
                              </p>
                            </div>
                          </div>
                          <div className="pl-2 flex items-center text-gray-400 shrink-0">
                            <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${isMovementDropdownOpen ? 'rotate-180 text-emerald-600' : ''}`} />
                          </div>
                        </button>

                        {/* Dropdown Menu Floating Card */}
                        <AnimatePresence>
                          {isMovementDropdownOpen && (
                            <motion.div
                              initial={{ opacity: 0, y: -6, scale: 0.98 }}
                              animate={{ opacity: 1, y: 0, scale: 1 }}
                              exit={{ opacity: 0, y: -6, scale: 0.98 }}
                              transition={{ duration: 0.15 }}
                              className="absolute left-0 right-0 top-full mt-2 z-50 bg-white rounded-2xl shadow-2xl border border-gray-100 p-1.5 max-h-80 overflow-y-auto space-y-1"
                            >
                              {MOVEMENT_CONFIGS.map((opt) => {
                                const ItemIcon = opt.icon;
                                const isSelected = opt.value === entryForm.type;
                                return (
                                  <button
                                    key={opt.value}
                                    type="button"
                                    onClick={() => {
                                      setEntryForm(prev => ({ ...prev, type: opt.value }));
                                      setIsMovementDropdownOpen(false);
                                    }}
                                    className={`w-full p-2.5 rounded-xl flex items-center justify-between text-left transition-all cursor-pointer ${
                                      isSelected 
                                        ? 'bg-emerald-50/90 border border-emerald-300 shadow-2xs' 
                                        : 'hover:bg-gray-50/90 border border-transparent'
                                    }`}
                                  >
                                    <div className="flex items-center gap-2.5 min-w-0">
                                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center border shrink-0 ${opt.iconBg}`}>
                                        <ItemIcon className={`w-4 h-4 ${opt.iconColor}`} />
                                      </div>
                                      <div className="min-w-0 pr-1">
                                        <div className="flex items-center gap-2">
                                          <span className={`text-xs truncate ${isSelected ? 'text-emerald-950 font-black' : 'text-gray-900 font-bold'}`}>
                                            {opt.title}
                                          </span>
                                          <span className={`text-[8.5px] font-black px-1.5 py-0.5 rounded border uppercase shrink-0 ${opt.badgeStyle}`}>
                                            {opt.badge}
                                          </span>
                                        </div>
                                        <p className="text-[10px] text-gray-500 truncate mt-0.5">
                                          {opt.subtitle}
                                        </p>
                                      </div>
                                    </div>

                                    {isSelected && (
                                      <div className="w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0 ml-2 shadow-xs">
                                        <CheckCircle2 className="w-3.5 h-3.5" />
                                      </div>
                                    )}
                                  </button>
                                );
                              })}
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </>
                    );
                  })()}
                </div>

                {/* Contextual Movement Explanatory Banner */}
                {entryForm.type === 'BANK_DEPOSIT' && (
                  <div className="p-3 bg-indigo-50/80 border border-indigo-200/70 rounded-2xl flex items-start gap-2.5 text-[11px] text-indigo-900 leading-relaxed">
                    <Building2 className="w-4 h-4 text-indigo-600 mt-0.5 shrink-0" />
                    <div>
                      <span className="font-black text-indigo-950">Store Cash ➔ Bank Account</span>
                      <p className="text-indigo-700/90 text-[10px] mt-0.5 font-medium">
                        Physical cash is removed from store counter and deposited into bank account. Decreases <strong>Cash at Store</strong> and increases <strong>Bank Balance</strong>.
                      </p>
                    </div>
                  </div>
                )}
                {entryForm.type === 'BANK_WITHDRAWAL' && (
                  <div className="p-3 bg-cyan-50/80 border border-cyan-200/70 rounded-2xl flex items-start gap-2.5 text-[11px] text-cyan-900 leading-relaxed">
                    <Wallet className="w-4 h-4 text-cyan-600 mt-0.5 shrink-0" />
                    <div>
                      <span className="font-black text-cyan-950">Bank Account ➔ Store Cash</span>
                      <p className="text-cyan-700/90 text-[10px] mt-0.5 font-medium">
                        Cash is withdrawn from bank and placed into store counter. Decreases <strong>Bank Balance</strong> and increases <strong>Cash at Store</strong>.
                      </p>
                    </div>
                  </div>
                )}
                {entryForm.type === 'OPENING_BALANCE' && (
                  <div className="p-3 bg-emerald-50/80 border border-emerald-200/70 rounded-2xl flex items-start gap-2.5 text-[11px] text-emerald-900 leading-relaxed">
                    <Coins className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
                    <div>
                      <span className="font-black text-emerald-950">Capital Inflow / Starting Cash</span>
                      <p className="text-emerald-700/90 text-[10px] mt-0.5 font-medium">
                        Inject capital directly into Store Cash without affecting customer credit or supplier payables.
                      </p>
                    </div>
                  </div>
                )}
                {entryForm.type === 'EXPENSE' && (
                  <div className="p-3 bg-rose-50/80 border border-rose-200/70 rounded-2xl flex items-start gap-2.5 text-[11px] text-rose-900 leading-relaxed">
                    <Receipt className="w-4 h-4 text-rose-600 mt-0.5 shrink-0" />
                    <div>
                      <span className="font-black text-rose-950">Store Operating Expense</span>
                      <p className="text-rose-700/90 text-[10px] mt-0.5 font-medium">
                        Record shop, factory, or office expenses (fuel, food, repairs, utilities, etc.).
                      </p>
                    </div>
                  </div>
                )}
                {entryForm.type === 'CREDIT_COLLECTION' && (
                  <div className="p-3 bg-teal-50/80 border border-teal-200/70 rounded-2xl flex items-start gap-2.5 text-[11px] text-teal-900 leading-relaxed">
                    <ArrowDownLeft className="w-4 h-4 text-teal-600 mt-0.5 shrink-0" />
                    <div>
                      <span className="font-black text-teal-950">Customer Credit Settlement</span>
                      <p className="text-teal-700/90 text-[10px] mt-0.5 font-medium">
                        Receive payment from a customer for outstanding credit invoices. Reduces customer debt.
                      </p>
                    </div>
                  </div>
                )}
                {entryForm.type === 'CREDIT_PAYMENT' && (
                  <div className="p-3 bg-amber-50/80 border border-amber-200/70 rounded-2xl flex items-start gap-2.5 text-[11px] text-amber-900 leading-relaxed">
                    <ArrowUpRight className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
                    <div>
                      <span className="font-black text-amber-950">Supplier Credit Payout</span>
                      <p className="text-amber-700/90 text-[10px] mt-0.5 font-medium">
                        Pay an outstanding bill to a supplier. Reduces supplier payables.
                      </p>
                    </div>
                  </div>
                )}

                {/* Customer Picker for Credit Collection */}
                {entryForm.type === 'CREDIT_COLLECTION' && (
                  <div className="w-full">
                    <StandaloneAutocomplete<Customer>
                      label="Customer *"
                      placeholder="Search customer..."
                      value={customers.find(c => String(c.id) === String(entryForm.customerId)) || null}
                      onChange={(c) => setEntryForm(prev => ({ ...prev, customerId: c?.id ? String(c.id) : '' }))}
                      options={customers}
                      getOptionLabel={(c) => `${c.name}${c.contact ? ` (${c.contact})` : ''}`}
                    />
                  </div>
                )}

                {/* Supplier Picker for Credit Payment */}
                {entryForm.type === 'CREDIT_PAYMENT' && (
                  <div className="w-full">
                    <StandaloneAutocomplete<Supplier>
                      label="Supplier *"
                      placeholder="Search supplier..."
                      value={suppliers.find(s => String(s.id) === String(entryForm.supplierId)) || null}
                      onChange={(s) => setEntryForm(prev => ({ ...prev, supplierId: s?.id ? String(s.id) : '' }))}
                      options={suppliers}
                      getOptionLabel={(s) => `${s.name}${s.contact ? ` (${s.contact})` : ''}`}
                    />
                  </div>
                )}

                {/* Payment Method Selector (for Collections, Supplier Payments & Expenses) */}
                {(entryForm.type === 'CREDIT_COLLECTION' || entryForm.type === 'CREDIT_PAYMENT' || entryForm.type === 'EXPENSE') && (
                  <div>
                    <label className="block text-gray-700 font-bold mb-1.5">
                      Payment Account / Method *
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { id: 'CASH', label: 'Cash (Store)', icon: Wallet, color: 'text-emerald-700 bg-emerald-50 border-emerald-300' },
                        { id: 'BANK', label: 'Bank Transfer', icon: Building2, color: 'text-blue-700 bg-blue-50 border-blue-300' },
                        { id: 'MOBILE_MONEY', label: 'Airtel / MoMo', icon: Smartphone, color: 'text-purple-700 bg-purple-50 border-purple-300' }
                      ].map(m => {
                        const Icon = m.icon;
                        const isSelected = entryForm.paymentType === m.id;
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => setEntryForm(prev => ({ ...prev, paymentType: m.id }))}
                            className={`flex flex-col items-center justify-center p-2 rounded-xl border text-center transition-all cursor-pointer ${
                              isSelected 
                                ? `${m.color} ring-2 ring-emerald-500/20 font-black shadow-xs` 
                                : 'border-gray-200 bg-gray-50/60 text-gray-600 hover:bg-gray-100 font-medium'
                            }`}
                          >
                            <Icon className="w-4 h-4 mb-1" />
                            <span className="text-[10px] leading-tight">{m.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-gray-700 font-bold mb-1">
                      Date *
                    </label>
                    <input
                      type="date"
                      required
                      value={entryForm.date}
                      onChange={e => setEntryForm({ ...entryForm, date: e.target.value })}
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs text-gray-900 outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block text-gray-700 font-bold mb-1">
                      Amount ({symbol}) *
                    </label>
                    <input
                      type="number"
                      required
                      placeholder="0.00"
                      value={entryForm.amount}
                      onChange={e => setEntryForm({ ...entryForm, amount: e.target.value })}
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-sm text-gray-900 font-mono font-bold outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                {(entryForm.type === 'BANK_DEPOSIT' ||
                  entryForm.type === 'BANK_WITHDRAWAL' ||
                  ((entryForm.type === 'CREDIT_COLLECTION' || entryForm.type === 'CREDIT_PAYMENT') &&
                    (entryForm.paymentType === 'BANK' || entryForm.paymentType === 'MOBILE_MONEY'))) && (
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-2xl space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label className="block text-gray-800 font-bold text-[11px]">
                        {(entryForm.type === 'CREDIT_COLLECTION' || entryForm.type === 'CREDIT_PAYMENT') && entryForm.paymentType === 'MOBILE_MONEY'
                          ? 'Mobile Money Charge / Fee (Optional)'
                          : 'Bank Transfer Charge / Fee (Optional)'} ({symbol})
                      </label>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
                        Auto Expense
                      </span>
                    </div>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      placeholder="e.g. 2000 (leave blank if 0)"
                      value={entryForm.transactionCharge}
                      onChange={e => setEntryForm({ ...entryForm, transactionCharge: e.target.value })}
                      className="w-full bg-white border border-gray-200 rounded-xl px-3 py-1.5 text-xs text-gray-900 font-mono font-bold outline-none focus:border-emerald-500"
                    />
                    <p className="text-[10px] text-gray-500">
                      Automatically recorded in Expenses &amp; deducted from {(entryForm.type === 'CREDIT_COLLECTION' || entryForm.type === 'CREDIT_PAYMENT') && entryForm.paymentType === 'MOBILE_MONEY' ? 'Mobile Money' : 'Bank'} balance.
                    </p>
                  </div>
                )}

                <div>
                  <label className="block text-gray-700 font-bold mb-1">
                    Description / Narration
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Bank slip #1042 / Excess cash transfer"
                    value={entryForm.description}
                    onChange={e => setEntryForm({ ...entryForm, description: e.target.value })}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs text-gray-900 outline-none focus:border-emerald-500"
                  />
                </div>

                <div className="pt-2 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsEntryModalOpen(false)}
                    className="px-4 py-2 rounded-xl text-gray-600 hover:bg-gray-100 font-bold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={entrySubmitting}
                    className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold shadow-md shadow-emerald-600/30 disabled:opacity-50"
                  >
                    {entrySubmitting ? 'Recording...' : 'Record Transaction'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL: DELETE CASH MOVEMENT CONFIRMATION */}
      <AnimatePresence>
        {deleteModalMovement && (
          <div 
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-150"
            onClick={() => !isDeletingMovement && setDeleteModalMovement(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl border border-gray-100 space-y-4"
            >
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600 flex-shrink-0">
                    <Ban className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-black text-gray-900 text-base">Cancel Cash Movement?</h3>
                    <p className="text-xs text-gray-500 mt-0.5">
                      This entry will be marked as <strong>CANCELLED</strong> and its balance effect will be reversed immediately.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={isDeletingMovement}
                  onClick={() => setDeleteModalMovement(null)}
                  className="p-1 rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors disabled:opacity-50"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Movement Summary Card */}
              <div className="p-3.5 bg-gray-50/90 rounded-2xl border border-gray-200/80 space-y-2 text-xs">
                <div className="flex justify-between items-start gap-2">
                  <div className="font-bold text-gray-900">
                    <div className="text-xs font-black text-gray-900">
                      {deleteModalMovement.displayTitle || deleteModalMovement.movementTitle || 'Cash Movement'}
                    </div>
                    {deleteModalMovement.displayNote && (
                      <div className="text-[11px] font-semibold text-emerald-700 mt-0.5">
                        Note: {deleteModalMovement.displayNote}
                      </div>
                    )}
                  </div>
                  <span className="font-mono font-black text-rose-600 text-sm whitespace-nowrap">
                    {formatCur(deleteModalMovement.amount)}
                  </span>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-gray-200 text-[11px] text-gray-500">
                  <span>{deleteModalMovement.displaySubtitle || deleteModalMovement.movementSubtitle || 'Movement Entry'}</span>
                  <span className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase bg-gray-200 text-gray-700">
                    {deleteModalMovement.displayBadge || deleteModalMovement.movementBadge || deleteModalMovement.paymentType}
                  </span>
                </div>
              </div>

              <div className="p-3 bg-amber-50 rounded-2xl border border-amber-200 text-amber-800 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
                <span>
                  The deducted amount will be immediately returned to Cash at Store, while preserving this transaction visibly as CANCELLED for your audit trail.
                </span>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={isDeletingMovement}
                  onClick={() => setDeleteModalMovement(null)}
                  className="px-4 py-2 rounded-xl text-gray-600 hover:bg-gray-100 font-bold text-xs disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isDeletingMovement}
                  onClick={handleDeleteMovement}
                  className="px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-bold text-xs shadow-md shadow-rose-600/30 flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                >
                  {isDeletingMovement ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Cancelling...</span>
                    </>
                  ) : (
                    <>
                      <Ban className="w-3.5 h-3.5" />
                      <span>Mark as CANCELLED</span>
                    </>
                  )}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Per-Account Balance Breakdown Modal */}
      <Dialog
        open={Boolean(accountModalType)}
        onClose={() => setAccountModalType(null)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle className="text-base font-bold flex items-center justify-between">
          <span>
            {accountModalType === 'MOBILE_MONEY' ? 'Mobile Money Account Balances' : 'Bank Account Balances'}
          </span>
        </DialogTitle>
        <DialogContent dividers>
          {loadingAccounts ? (
            <div className="py-8 text-center text-xs text-gray-400">Loading account balances...</div>
          ) : (
            <div className="space-y-2.5">
              {(accountBalances?.accounts || [])
                .filter((a) => a.type === accountModalType)
                .map((acc) => (
                  <div
                    key={acc.id}
                    className="flex items-center justify-between p-3 rounded-xl border border-gray-200 bg-gray-50/60"
                  >
                    <div>
                      <div className="text-sm font-bold text-gray-900">{acc.accountName}</div>
                      <div className="text-xs font-mono text-gray-500">
                        {acc.accountNumber}{acc.provider ? ` • ${acc.provider}` : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <div className="text-sm font-bold font-mono text-emerald-700">
                          {symbol || 'USh'} {Number(acc.currentBalance || 0).toLocaleString()}
                        </div>
                        <div className="text-[11px] text-gray-400">
                          Opening: {symbol || 'USh'} {Number(acc.openingBalance || 0).toLocaleString()}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setAccountModalType(null);
                          navigate(`/finance/account-history?type=${accountModalType}&accountId=${acc.id}`);
                        }}
                        className="px-2.5 py-1.5 rounded-lg border border-gray-200 bg-white hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-200 text-xs font-semibold text-gray-700 cursor-pointer"
                      >
                        History
                      </button>
                    </div>
                  </div>
                ))}

              {accountModalType && Number(accountBalances?.legacy?.[accountModalType] || 0) !== 0 && (
                <div className="flex items-center justify-between p-3 rounded-xl border border-amber-200 bg-amber-50/50">
                  <div>
                    <div className="text-sm font-bold text-amber-900">Legacy / Unassigned</div>
                    <div className="text-xs text-amber-700">Entries recorded before account selection</div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-sm font-bold font-mono text-amber-900">
                      {symbol || 'USh'} {Number(accountBalances?.legacy?.[accountModalType] || 0).toLocaleString()}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setAccountModalType(null);
                        navigate(`/finance/account-history?type=${accountModalType}&accountId=legacy`);
                      }}
                      className="px-2.5 py-1.5 rounded-lg border border-amber-300 bg-white hover:bg-amber-100 text-xs font-semibold text-amber-900 cursor-pointer"
                    >
                      History
                    </button>
                  </div>
                </div>
              )}

              {(accountBalances?.accounts || []).filter((a) => a.type === accountModalType).length === 0 &&
                Number(accountBalances?.legacy?.[accountModalType || 'BANK'] || 0) === 0 && (
                  <div className="py-6 text-center text-xs text-gray-500">
                    No accounts configured yet. Add one under Master Data → Bank &amp; Mobile Money.
                  </div>
                )}
            </div>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAccountModalType(null)}>Close</Button>
        </DialogActions>
      </Dialog>
      </div>
    </DashboardLayout>
  );
};

export const CashBookPage = WithAuth(CashBookPageBase, ModuleName.EXPENSES, Permission.LIST);
export default CashBookPage;
