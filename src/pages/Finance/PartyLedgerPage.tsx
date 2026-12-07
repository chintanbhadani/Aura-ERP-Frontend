import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import WithAuth from '../../components/WithAuth';
import { ModuleName, Permission } from '../../helper/constants';
import { 
  Users, 
  Truck, 
  Search, 
  Download, 
  RefreshCw, 
  ExternalLink, 
  Scale, 
  Plus,
  Building2
} from 'lucide-react';
import { formatCurrency } from '../../helper/currency';
import { fetchPartyLedgerReport, fetchCompanies, type Company } from '../../services/api';
import { errorToast } from '../../helper/toast';
import { ERPExportModal } from '../../components/ERPList/ERPExportModal';
import { RecordPaymentModal } from '../../components/PartyLedger/RecordPaymentModal';
import { CustomTable, type ColumnDef } from '../../components/CustomTable';
import { PillTabs, type TabOption } from '../../components/motion/PillTabs';
import { motion, AnimatePresence } from 'framer-motion';
import Skeleton from '@mui/material/Skeleton';
import { AnimatedNumber } from '../../components/motion/AnimatedNumber';

export const PartyLedgerPageBase: React.FC = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<{ rows: any[]; summary: any }>({
    rows: [],
    summary: {
      totalCreditPurchase: 0,
      totalPaymentForPurchase: 0,
      totalSale: 0,
      totalCredit: 0,
      totalCash: 0,
      netPending: 0,
      totalCreditDue: 0,
      totalAdvance: 0,
    }
  });

  const [activeTab, setActiveTab] = useState<'ALL' | 'CUSTOMER' | 'SUPPLIER'>('ALL');
  const [selectedCompany, setSelectedCompany] = useState<string>('ALL');

  const partyFilterTabs: TabOption[] = useMemo(() => [
    { id: 'ALL', label: 'All Parties', icon: Scale },
    { id: 'CUSTOMER', label: 'Customers', icon: Users },
    { id: 'SUPPLIER', label: 'Suppliers', icon: Truck },
  ], []);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [isRecordPaymentOpen, setIsRecordPaymentOpen] = useState(false);
  const [paymentModalParty, setPaymentModalParty] = useState<{ id: string; name: string; type: 'CUSTOMER' | 'SUPPLIER' } | null>(null);

  useEffect(() => {
    fetchCompanies().then(comps => setCompanies(Array.isArray(comps) ? comps : [])).catch(() => {});
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await fetchPartyLedgerReport({
        type: activeTab,
        search: searchQuery || undefined,
        companyId: selectedCompany !== 'ALL' ? selectedCompany : undefined
      });
      setData(res || { rows: [], summary: {} });
    } catch (err: any) {
      console.error('Failed to load party ledger report:', err);
      errorToast('Failed to load Party Ledger report');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [activeTab, selectedCompany]);

  const filteredRows = useMemo(() => {
    if (!data?.rows) return [];
    const rows = !searchQuery.trim()
      ? data.rows
      : data.rows.filter((r) => {
          const q = searchQuery.toLowerCase();
          return (
            r.partyName.toLowerCase().includes(q) ||
            (r.contact && r.contact.toLowerCase().includes(q))
          );
        });
    return rows.map((r, idx) => ({
      ...r,
      id: `${r.partyType}-${r.partyId || idx}`,
      rowNo: idx + 1,
    }));
  }, [data?.rows, searchQuery]);

  const exportToCSV = () => {
    if (!filteredRows.length) return;
    const headers = [
      'NO',
      'PARTY NAME',
      'TYPE',
      'CREDIT PURCHASE',
      'PAYMENT FOR PURCHASE',
      'SALE',
      'CREDIT',
      'CASH',
      'PENDING',
      'CLOSING MONTH END',
      'DATE'
    ];

    const rows = filteredRows.map((r, i) => [
      i + 1,
      `"${r.partyName.replace(/"/g, '""')}"`,
      r.partyType,
      r.creditPurchase || 0,
      r.paymentForPurchase || 0,
      r.sale || 0,
      r.credit || 0,
      r.cash || 0,
      r.pending || 0,
      r.closingMonthEnd || 0,
      `"${r.date || ''}"`
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `PARTY_LEDGER_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const summary = data?.summary || {
    totalCreditPurchase: 0,
    totalPaymentForPurchase: 0,
    totalSale: 0,
    totalCredit: 0,
    totalCash: 0,
    netPending: 0,
    totalCreditDue: 0,
    totalAdvance: 0,
  };

  const scenarioTotals = useMemo(() => {
    const rowsList = data?.rows || [];
    const fallbackCustomerCreditDue = rowsList
      .filter((r) => r.partyType === 'CUSTOMER' && Number(r.pending || 0) > 0.001)
      .reduce((acc, r) => acc + Number(r.pending || 0), 0);
    const fallbackCustomerAdvance = rowsList
      .filter((r) => r.partyType === 'CUSTOMER' && Number(r.pending || 0) < -0.001)
      .reduce((acc, r) => acc + Math.abs(Number(r.pending || 0)), 0);
    const fallbackSupplierCreditPayable = rowsList
      .filter((r) => r.partyType === 'SUPPLIER' && Number(r.pending || 0) > 0.001)
      .reduce((acc, r) => acc + Number(r.pending || 0), 0);
    const fallbackSupplierAdvance = rowsList
      .filter((r) => r.partyType === 'SUPPLIER' && Number(r.pending || 0) < -0.001)
      .reduce((acc, r) => acc + Math.abs(Number(r.pending || 0)), 0);

    return {
      customerCreditDue: summary.customerCreditDue ?? fallbackCustomerCreditDue,
      customerAdvance: summary.customerAdvance ?? fallbackCustomerAdvance,
      supplierCreditPayable: summary.supplierCreditPayable ?? fallbackSupplierCreditPayable,
      supplierAdvance: summary.supplierAdvance ?? fallbackSupplierAdvance,
    };
  }, [summary, data?.rows]);

  const columns: ColumnDef<any>[] = useMemo(() => [
    {
      key: 'rowNo',
      title: 'No',
      width: '64px',
      align: 'center',
      sortable: true,
      render: (val: number) => (
        <span className="font-semibold text-gray-500 text-xs">{val}</span>
      ),
    },
    {
      key: 'partyName',
      title: 'Party Name',
      width: '200px',
      sortable: true,
      render: (_, row: any) => {
        const isCust = row.partyType === 'CUSTOMER';
        return (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              navigate(`/finance/party-ledger/${row.partyId}?type=${isCust ? 'customer' : 'supplier'}`);
            }}
            className="font-bold text-gray-900 hover:text-primary-700 hover:underline inline-flex items-center gap-1.5 text-left cursor-pointer text-xs"
          >
            <span className="truncate">{row.partyName}</span>
            <ExternalLink className="w-3 h-3 text-gray-400 shrink-0" />
          </button>
        );
      },
    },
    {
      key: 'partyType',
      title: 'Type',
      width: '130px',
      sortable: true,
      render: (_, row: any) => {
        const isCust = row.partyType === 'CUSTOMER';
        return (
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-extrabold uppercase border ${
              isCust
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-indigo-50 text-indigo-700 border-indigo-200'
            }`}
          >
            {isCust ? <Users className="w-3 h-3" /> : <Truck className="w-3 h-3" />}
            <span>{isCust ? 'Customer' : 'Supplier'}</span>
          </span>
        );
      },
    },
    {
      key: 'creditPurchase',
      title: 'Credit Purchase',
      width: '145px',
      align: 'right',
      sortable: true,
      render: (val: number) => (
        <span className="font-mono font-medium text-gray-700 text-xs">
          {Number(val) > 0 ? formatCurrency(val) : '-'}
        </span>
      ),
    },
    {
      key: 'paymentForPurchase',
      title: 'Payment for Purchase',
      width: '175px',
      align: 'right',
      sortable: true,
      render: (val: number) => (
        <span className="font-mono font-medium text-gray-700 text-xs">
          {Number(val) > 0 ? formatCurrency(val) : '-'}
        </span>
      ),
    },
    {
      key: 'sale',
      title: 'Sale',
      width: '130px',
      align: 'right',
      sortable: true,
      render: (val: number) => (
        <span className="font-mono font-medium text-gray-700 text-xs">
          {Number(val) > 0 ? formatCurrency(val) : '-'}
        </span>
      ),
    },
    {
      key: 'credit',
      title: 'Credit',
      width: '120px',
      align: 'right',
      sortable: true,
      render: (val: number) => (
        <span className="font-mono font-medium text-gray-700 text-xs">
          {Number(val) > 0 ? formatCurrency(val) : '-'}
        </span>
      ),
    },
    {
      key: 'cash',
      title: 'Cash Received / Paid',
      width: '170px',
      align: 'right',
      sortable: true,
      render: (val: number, row: any) => {
        const isCust = row.partyType === 'CUSTOMER';
        return Number(val) > 0 ? (
          <span className={`font-mono font-bold text-xs ${isCust ? 'text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200' : 'text-gray-800'}`}>
            {formatCurrency(val)}
          </span>
        ) : (
          <span className="font-mono text-gray-300 text-xs">-</span>
        );
      },
    },
    {
      key: 'pending',
      title: 'Balance / Status',
      width: '220px',
      align: 'right',
      sortable: true,
      render: (val: number, row: any) => {
        const pendingVal = Number(val || 0);
        const isCust = row.partyType === 'CUSTOMER';
        if (pendingVal > 0.001) {
          return (
            <span
              className={`inline-block px-2 py-0.5 rounded border font-mono font-bold text-xs ${
                isCust
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : 'bg-rose-50 text-rose-800 border-rose-200'
              }`}
            >
              {isCust ? 'To Receive: ' : 'To Pay: '}
              {formatCurrency(pendingVal)}
            </span>
          );
        }
        if (pendingVal < -0.001) {
          return (
            <span
              className={`inline-block px-2 py-0.5 rounded border font-mono font-bold text-xs ${
                isCust
                  ? 'bg-blue-50 text-blue-800 border-blue-200'
                  : 'bg-indigo-50 text-indigo-800 border-indigo-200'
              }`}
            >
              {isCust ? 'Cust Adv: ' : 'Supp Adv: '}
              {formatCurrency(Math.abs(pendingVal))}
            </span>
          );
        }
        return (
          <span className="inline-block px-2 py-0.5 rounded bg-gray-50 text-gray-500 border border-gray-200 font-semibold text-[11px]">
            Settled
          </span>
        );
      },
    },
    {
      key: 'closingMonthEnd',
      title: 'Month End',
      width: '110px',
      align: 'center',
      sortable: true,
      render: (val: number) => (
        <span className="text-gray-500 font-mono text-xs">{val || 0}</span>
      ),
    },
    {
      key: 'date',
      title: 'Date',
      width: '120px',
      sortable: true,
      render: (val: string) => (
        <span className="text-gray-600 font-mono text-[11px]">{val || '-'}</span>
      ),
    },
    {
      key: 'actions',
      title: 'Action',
      width: '190px',
      align: 'center',
      render: (_, row: any) => {
        const isCust = row.partyType === 'CUSTOMER';
        return (
          <div className="flex items-center justify-center gap-1.5" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => {
                setPaymentModalParty({
                  id: row.partyId,
                  name: row.partyName,
                  type: isCust ? 'CUSTOMER' : 'SUPPLIER',
                });
                setIsRecordPaymentOpen(true);
              }}
              className="px-2.5 py-1 text-[11px] font-bold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 rounded-lg border border-emerald-300 transition-colors cursor-pointer"
              title={`Record ${isCust ? 'Receipt from' : 'Payment to'} ${row.partyName}`}
            >
              {isCust ? 'Receive' : 'Pay'}
            </button>
            <button
              type="button"
              onClick={() => {
                navigate(`/finance/party-ledger/${row.partyId}?type=${isCust ? 'customer' : 'supplier'}`);
              }}
              className="px-2.5 py-1 text-[11px] font-bold text-primary-700 bg-primary-50 hover:bg-primary-100 rounded-lg border border-primary-200 transition-colors cursor-pointer"
            >
              Open Ledger
            </button>
          </div>
        );
      },
    },
  ], [navigate]);

  return (
    <DashboardLayout>
      <div className="p-4 sm:p-6 md:p-8 space-y-6 max-w-7xl mx-auto">
        {/* HEADER BAR */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="p-2 rounded-xl bg-primary-100 text-primary-700">
                <Scale className="w-5 h-5" />
              </span>
              <h1 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight">
                Party Ledger (Master Statement)
              </h1>
            </div>
            <p className="text-xs text-gray-500 mt-1">
              Consolidated view of all customer sales, supplier purchases, credit extensions, payments, and net pending balances.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setPaymentModalParty(null);
                setIsRecordPaymentOpen(true);
              }}
              className="px-3.5 py-2 bg-[#059669] hover:bg-[#047857] text-white text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 shadow-sm hover:shadow-md cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Receive Payment</span>
            </button>
            <button
              type="button"
              onClick={() => setIsExportModalOpen(true)}
              className="px-3.5 py-2 bg-[#059669] hover:bg-[#047857] text-white text-xs font-semibold rounded-xl transition-all flex items-center gap-1.5 shadow-sm hover:shadow-md cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Export</span>
            </button>
            <button
              type="button"
              onClick={loadData}
              className="p-2 bg-white hover:bg-gray-50 border border-gray-200 text-gray-700 rounded-xl transition-colors shadow-2xs cursor-pointer"
              title="Refresh"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* TOP 4 SCENARIO KPI CARDS */}
        <AnimatePresence mode="wait">
          {loading ? (
            <motion.div
              key="party-kpi-skeleton"
              initial={{ opacity: 0.4 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 select-none"
            >
              {[
                'bg-emerald-50/40 border-emerald-200/60',
                'bg-blue-50/40 border-blue-200/60',
                'bg-rose-50/40 border-rose-200/60',
                'bg-indigo-50/40 border-indigo-200/60',
              ].map((cardStyle, i) => (
                <div key={i} className={`${cardStyle} border rounded-2xl p-4 shadow-2xs flex flex-col justify-between min-h-[108px]`}>
                  <div className="flex items-center justify-between">
                    <Skeleton variant="text" width="46%" height={16} animation="wave" />
                    <Skeleton variant="rounded" width={58} height={18} animation="wave" sx={{ borderRadius: '9999px' }} />
                  </div>
                  <div className="mt-2.5 space-y-1.5">
                    <Skeleton variant="rounded" width="72%" height={30} animation="wave" sx={{ borderRadius: '6px' }} />
                    <Skeleton variant="text" width="58%" height={14} animation="wave" />
                  </div>
                </div>
              ))}
            </motion.div>
          ) : (
            <motion.div
              key="party-kpi-loaded"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.2 }}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 select-none"
            >
              {/* 1. Customer Credit (To Receive) */}
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.24, delay: 0 }}
                whileHover={{ y: -2, transition: { duration: 0.15 } }}
                className="bg-emerald-50/60 border border-emerald-200/80 rounded-2xl p-4 shadow-2xs hover:shadow-sm transition-shadow flex flex-col justify-between"
              >
                <div className="flex items-center justify-between text-emerald-800 text-xs font-bold uppercase tracking-wider">
                  <span>Customer Credit</span>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-black">TO RECEIVE</span>
                </div>
                <div className="mt-2.5">
                  <p className="text-xl sm:text-2xl font-black font-mono text-emerald-950 tracking-tight">
                    <AnimatedNumber value={scenarioTotals.customerCreditDue} formatFn={(v) => formatCurrency(v)} duration={0.75} className="font-black" />
                  </p>
                  <p className="text-[11px] text-emerald-700 mt-0.5 font-medium">
                    Pending collection from customers
                  </p>
                </div>
              </motion.div>

              {/* 2. Customer Advance (Held) */}
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.24, delay: 0.05 }}
                whileHover={{ y: -2, transition: { duration: 0.15 } }}
                className="bg-blue-50/60 border border-blue-200/80 rounded-2xl p-4 shadow-2xs hover:shadow-sm transition-shadow flex flex-col justify-between"
              >
                <div className="flex items-center justify-between text-blue-800 text-xs font-bold uppercase tracking-wider">
                  <span>Customer Advance</span>
                  <span className="px-2 py-0.5 rounded-full bg-blue-600 text-white text-[10px] font-black">HELD</span>
                </div>
                <div className="mt-2.5">
                  <p className="text-xl sm:text-2xl font-black font-mono text-blue-950 tracking-tight">
                    <AnimatedNumber value={scenarioTotals.customerAdvance} formatFn={(v) => formatCurrency(v)} duration={0.75} className="font-black" />
                  </p>
                  <p className="text-[11px] text-blue-700 mt-0.5 font-medium">
                    Advance received from customers
                  </p>
                </div>
              </motion.div>

              {/* 3. Supplier Credit (To Pay) */}
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.24, delay: 0.1 }}
                whileHover={{ y: -2, transition: { duration: 0.15 } }}
                className="bg-rose-50/60 border border-rose-200/80 rounded-2xl p-4 shadow-2xs hover:shadow-sm transition-shadow flex flex-col justify-between"
              >
                <div className="flex items-center justify-between text-rose-800 text-xs font-bold uppercase tracking-wider">
                  <span>Supplier Credit</span>
                  <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-black">TO PAY</span>
                </div>
                <div className="mt-2.5">
                  <p className="text-xl sm:text-2xl font-black font-mono text-rose-950 tracking-tight">
                    <AnimatedNumber value={scenarioTotals.supplierCreditPayable} formatFn={(v) => formatCurrency(v)} duration={0.75} className="font-black" />
                  </p>
                  <p className="text-[11px] text-rose-700 mt-0.5 font-medium">
                    Pending payment to suppliers
                  </p>
                </div>
              </motion.div>

              {/* 4. Supplier Advance (Prepaid) */}
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.24, delay: 0.15 }}
                whileHover={{ y: -2, transition: { duration: 0.15 } }}
                className="bg-indigo-50/60 border border-indigo-200/80 rounded-2xl p-4 shadow-2xs hover:shadow-sm transition-shadow flex flex-col justify-between"
              >
                <div className="flex items-center justify-between text-indigo-800 text-xs font-bold uppercase tracking-wider">
                  <span>Supplier Advance</span>
                  <span className="px-2 py-0.5 rounded-full bg-indigo-600 text-white text-[10px] font-black">PREPAID</span>
                </div>
                <div className="mt-2.5">
                  <p className="text-xl sm:text-2xl font-black font-mono text-indigo-950 tracking-tight">
                    <AnimatedNumber value={scenarioTotals.supplierAdvance} formatFn={(v) => formatCurrency(v)} duration={0.75} className="font-black" />
                  </p>
                  <p className="text-[11px] text-indigo-700 mt-0.5 font-medium">
                    Advance paid to suppliers
                  </p>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* CONTROLS: ANIMATED FILTER SWITCH, COMPANY & SEARCH */}
        <div className="bg-white/95 p-3 sm:p-3.5 rounded-2xl border border-gray-200/80 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <PillTabs
              tabs={partyFilterTabs}
              activeId={activeTab}
              onChange={(id) => setActiveTab(id as 'ALL' | 'CUSTOMER' | 'SUPPLIER')}
              layoutId="party-ledger-filter-pill"
              variant="emerald"
              size="sm"
            />

            {/* Company Filter Dropdown */}
            <div className="flex items-center gap-1.5 bg-gray-50 hover:bg-gray-100/80 border border-gray-200/80 rounded-full px-3.5 py-1.5 text-xs transition-colors">
              <Building2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <select
                value={selectedCompany}
                onChange={(e) => setSelectedCompany(e.target.value)}
                className="bg-transparent outline-none text-gray-700 text-xs font-semibold cursor-pointer pr-1"
              >
                <option value="ALL">All Companies</option>
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code ? `[${c.code}] ` : ''}{c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Search */}
          <div className="relative w-full lg:w-72">
            <Search className="w-3.5 h-3.5 absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="Search by party name..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-gray-50 focus:bg-white border border-gray-200/80 rounded-full pl-9 pr-4 py-1.5 text-xs outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15 font-medium transition-all"
            />
          </div>
        </div>

        {/* PARTY LEDGER REUSABLE TABLE */}
        <CustomTable
          columns={columns}
          data={filteredRows}
          loading={loading}
          idField="id"
          emptyText="No party ledger records found"
          onRowClick={(row: any) => {
            const isCust = row.partyType === 'CUSTOMER';
            navigate(`/finance/party-ledger/${row.partyId}?type=${isCust ? 'customer' : 'supplier'}`);
          }}
          footerContent={
            <tr className="bg-gray-50 border-t-2 border-gray-200 font-bold text-gray-900 text-xs">
              <td colSpan={3} className="py-3.5 px-4 text-right uppercase text-[11px] text-gray-600 font-black">
                Total:
              </td>
              <td className="py-3.5 px-4 text-right font-mono font-extrabold text-gray-900">
                {formatCurrency(summary.totalCreditPurchase)}
              </td>
              <td className="py-3.5 px-4 text-right font-mono font-extrabold text-gray-900">
                {formatCurrency(summary.totalPaymentForPurchase)}
              </td>
              <td className="py-3.5 px-4 text-right font-mono font-extrabold text-emerald-800">
                {formatCurrency(summary.totalSale)}
              </td>
              <td className="py-3.5 px-4 text-right font-mono font-extrabold text-gray-900">
                {formatCurrency(summary.totalCredit)}
              </td>
              <td className="py-3.5 px-4 text-right font-mono font-extrabold text-gray-900">
                {formatCurrency(summary.totalCash)}
              </td>
              <td className="py-3.5 px-4 text-right font-mono font-bold text-xs whitespace-nowrap">
                <div className="flex flex-col items-end gap-0.5">
                  {Number(summary.totalCreditDue || 0) > 0.001 && (
                    <span className="text-emerald-800">
                      Due: {formatCurrency(summary.totalCreditDue)}
                    </span>
                  )}
                  {Number(summary.totalAdvance || 0) > 0.001 && (
                    <span className="text-blue-700">
                      Adv: {formatCurrency(summary.totalAdvance)}
                    </span>
                  )}
                  {Number(summary.totalCreditDue || 0) <= 0.001 && Number(summary.totalAdvance || 0) <= 0.001 && (
                    <span className="text-gray-500">Settled</span>
                  )}
                </div>
              </td>
              <td colSpan={3}></td>
            </tr>
          }
        />

        {/* ERP EXPORT MODAL */}
        <ERPExportModal
          isOpen={isExportModalOpen}
          onClose={() => setIsExportModalOpen(false)}
          title="Party Ledger Master Statement"
          fileNamePrefix="party_ledger_master"
          columns={[
            {
              key: 'partyName',
              title: 'Party Name',
              render: (r: any) => r.partyName || ''
            },
            {
              key: 'partyType',
              title: 'Type',
              render: (r: any) => r.partyType || ''
            },
            {
              key: 'creditPurchase',
              title: 'Credit Purchase (USh)',
              render: (r: any) => r.creditPurchase || 0
            },
            {
              key: 'paymentForPurchase',
              title: 'Payment for Purchase (USh)',
              render: (r: any) => r.paymentForPurchase || 0
            },
            {
              key: 'sale',
              title: 'Sale (USh)',
              render: (r: any) => r.sale || 0
            },
            {
              key: 'credit',
              title: 'Credit (USh)',
              render: (r: any) => r.credit || 0
            },
            {
              key: 'cash',
              title: 'Cash (USh)',
              render: (r: any) => r.cash || 0
            },
            {
              key: 'pending',
              title: 'Net Pending (USh)',
              render: (r: any) => r.pending || 0
            },
            {
              key: 'closingMonthEnd',
              title: 'Closing Month End',
              render: (r: any) => r.closingMonthEnd || 0
            },
            {
              key: 'date',
              title: 'Date',
              render: (r: any) => r.date || ''
            }
          ]}
          data={filteredRows}
          onFetchAllRecords={async () => {
            const res = await fetchPartyLedgerReport({ type: activeTab });
            return res?.rows || filteredRows;
          }}
        />

        {/* RECORD PAYMENT MODAL (WITH MULTI-SELECT & AUTO-ALLOCATE) */}
        <RecordPaymentModal
          isOpen={isRecordPaymentOpen}
          onClose={() => {
            setIsRecordPaymentOpen(false);
            setPaymentModalParty(null);
          }}
          initialPartyType={paymentModalParty?.type || (activeTab === 'SUPPLIER' ? 'SUPPLIER' : 'CUSTOMER')}
          initialPartyId={paymentModalParty?.id || ''}
          initialPartyName={paymentModalParty?.name || ''}
          onSuccess={loadData}
        />
      </div>
    </DashboardLayout>
  );
};

export const PartyLedgerPage = WithAuth(PartyLedgerPageBase, ModuleName.EXPENSES, Permission.LIST);
export default PartyLedgerPage;
