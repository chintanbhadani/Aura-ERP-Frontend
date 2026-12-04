import React, { useState, useEffect, useMemo } from 'react';
import { 
  Wallet, 
  Search, 
  Download, 
  Plus, 
  ExternalLink, 
  CheckCircle2, 
  TrendingUp,
  Receipt,
  Scale,
  Sparkles,
  ArrowDownLeft,
  ArrowUpRight
} from 'lucide-react';
import { formatCurrency } from '../../helper/currency';
import { errorToast } from '../../helper/toast';
import { ERPExportModal } from '../ERPList/ERPExportModal';
import { RecordPaymentModal } from './RecordPaymentModal';
import { CustomTable, type ColumnDef } from '../CustomTable';
import { PillTabs, type TabOption } from '../motion/PillTabs';
import { 
  fetchCustomerLedger, 
  fetchSupplierLedger, 
} from '../../services/api';
import { useNavigate } from 'react-router-dom';

interface PartyLedgerTabProps {
  partyId: string;
  partyType: 'CUSTOMER' | 'SUPPLIER';
  partyName: string;
}

export const PartyLedgerTab: React.FC<PartyLedgerTabProps> = ({
  partyId,
  partyType,
  partyName,
}) => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [ledgerData, setLedgerData] = useState<any>(null);

  // Search & Type Filter
  const [searchQuery, setSearchQuery] = useState('');
  const [txFilter, setTxFilter] = useState<'ALL' | 'INVOICE' | 'PAYMENT'>('ALL');

  // Export Modal State
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);

  // Payment Modal State
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);

  const isCustomer = partyType === 'CUSTOMER';

  const txFilterTabs: TabOption[] = useMemo(() => [
    { id: 'ALL', label: 'All', icon: Scale },
    { id: 'INVOICE', label: isCustomer ? 'Sales Invoices' : 'Purchase Invoices', icon: Receipt },
    { id: 'PAYMENT', label: 'Advances & Payments', icon: Wallet },
  ], [isCustomer]);

  const loadLedger = async () => {
    if (!partyId || partyId === 'new') {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const data = isCustomer 
        ? await fetchCustomerLedger(partyId)
        : await fetchSupplierLedger(partyId);

      setLedgerData(data);
    } catch (err: any) {
      console.error('Failed to load ledger:', err);
      errorToast(err?.response?.data?.error || 'Failed to load ledger data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLedger();
  }, [partyId, partyType]);

  // Consolidate immediate cash/bank invoice settlements into their parent invoice row so each invoice appears once
  const consolidatedTransactions = useMemo(() => {
    const rawList: any[] = ledgerData?.transactions || [];
    if (!rawList.length) return [];

    const immediateByInvoiceId = new Map<string, any>();
    for (const tx of rawList) {
      const isImm =
        Boolean(tx.isImmediate) ||
        String(tx.id || '').startsWith('inv-pay-') ||
        tx.voucherType === 'Immediate Receipt' ||
        tx.voucherType === 'Immediate Payment';
      if (isImm && tx.invoiceId) {
        immediateByInvoiceId.set(tx.invoiceId, tx);
      }
    }

    const result: any[] = [];
    for (const tx of rawList) {
      const isImm =
        Boolean(tx.isImmediate) ||
        String(tx.id || '').startsWith('inv-pay-') ||
        tx.voucherType === 'Immediate Receipt' ||
        tx.voucherType === 'Immediate Payment';
      if (isImm && tx.invoiceId) continue;

      if (tx.type === 'INVOICE') {
        const imm = tx.invoiceId ? immediateByInvoiceId.get(tx.invoiceId) : null;
        const billedAmt = isCustomer ? Number(tx.debit || 0) : Number(tx.credit || 0);
        const immPaid = imm ? (isCustomer ? Number(imm.credit || 0) : Number(imm.debit || 0)) : 0;
        const totalPaidForInv = Number(tx.details?.paidAmount ?? immPaid);

        // Use the post-payment running balance when an immediate receipt/payment exists at the same timestamp
        const finalSigned = imm?.signedBalance !== undefined ? imm.signedBalance : tx.signedBalance;
        const finalRunning = imm?.runningBalance !== undefined ? imm.runningBalance : tx.runningBalance;
        const finalBalType = imm?.balanceType !== undefined ? imm.balanceType : tx.balanceType;

        const cleanParticulars = tx.details?.itemsCount
          ? `${tx.details.itemsCount} ${tx.details.itemsCount === 1 ? 'item' : 'items'}`
          : '';

        result.push({
          ...tx,
          voucherType: isCustomer ? 'Sales Invoice' : 'Purchase Invoice',
          billedAmount: billedAmt,
          settledAmount: immPaid,
          totalPaidForInv,
          cleanParticulars,
          signedBalance: finalSigned,
          runningBalance: finalRunning,
          balanceType: finalBalType,
        });
      } else {
        const isAdvance =
          Boolean(tx.isAdvance) ||
          (!tx.invoiceId && (tx.voucherType === 'Payment Received' || tx.voucherType === 'Payment Made' || tx.voucherType?.includes('Advance'))) ||
          String(tx.particulars || '').toLowerCase().includes('advance');

        let label = tx.voucherType || 'Payment';
        if (isCustomer) {
          if (tx.debit > 0) label = 'Customer Refund';
          else if (isAdvance) label = 'Advance Payment Received';
          else label = 'Invoice Payment Received';
        } else {
          if (tx.credit > 0) label = 'Supplier Refund';
          else if (isAdvance) label = 'Advance Paid to Supplier';
          else label = 'Bill Payment Paid';
        }

        const paidAmt = isCustomer ? Number(tx.credit || 0) : Number(tx.debit || 0);
        result.push({
          ...tx,
          voucherType: label,
          isAdvance,
          billedAmount: 0,
          settledAmount: paidAmt,
          cleanParticulars: tx.particulars || '',
        });
      }
    }
    return result;
  }, [ledgerData?.transactions, isCustomer]);

  // Filter transactions by type pill & search query
  const filteredTransactions = useMemo(() => {
    let list = consolidatedTransactions;
    if (txFilter !== 'ALL') {
      list = list.filter((tx: any) => tx.type === txFilter);
    }
    if (!searchQuery.trim()) return list;

    const q = searchQuery.toLowerCase();
    return list.filter((tx: any) =>
      (tx.refNo && tx.refNo.toLowerCase().includes(q)) ||
      (tx.particulars && tx.particulars.toLowerCase().includes(q)) ||
      (tx.voucherType && tx.voucherType.toLowerCase().includes(q)) ||
      (tx.paymentMethod && tx.paymentMethod.toLowerCase().includes(q))
    );
  }, [consolidatedTransactions, txFilter, searchQuery]);

  // Sort transactions in descending order (latest dates first)
  const sortedTransactions = useMemo(() => {
    return [...filteredTransactions]
      .map((tx: any, idx: number) => ({
        ...tx,
        id: tx.id || `tx-${tx.refNo || ''}-${tx.date}-${idx}`
      }))
      .sort((a: any, b: any) => {
        const dayA = new Date(a.date); dayA.setHours(0, 0, 0, 0);
        const dayB = new Date(b.date); dayB.setHours(0, 0, 0, 0);
        if (dayB.getTime() !== dayA.getTime()) return dayB.getTime() - dayA.getTime(); // Descending date
        const createdA = new Date(a.createdAt || a.date).getTime() || 0;
        const createdB = new Date(b.createdAt || b.date).getTime() || 0;
        if (createdB !== createdA) return createdB - createdA; // Latest exact time on top
        return String(b.id || '').localeCompare(String(a.id || ''));
      });
  }, [filteredTransactions]);

  // Clean 6-column Table Definition (no redundant values, fits screen without cut-off)
  const columns: ColumnDef<any>[] = useMemo(() => [
    {
      key: 'date',
      title: 'DATE & TIME',
      sortable: true,
      width: '120px',
      render: (_val, tx) => {
        const dateObj = new Date(tx.date);
        const timeObj = tx.createdAt ? new Date(tx.createdAt) : dateObj;
        const dateLabel = isNaN(dateObj.getTime())
          ? '-'
          : dateObj.toLocaleDateString('en-GB', {
              day: '2-digit',
              month: 'short',
              year: '2-digit',
            });
        const timeLabel = isNaN(timeObj.getTime())
          ? ''
          : timeObj.toLocaleTimeString('en-US', {
              hour: '2-digit',
              minute: '2-digit',
              hour12: true,
            });
        return (
          <div className="flex flex-col leading-tight whitespace-nowrap">
            <span className="text-gray-800 font-semibold text-xs">{dateLabel}</span>
            {timeLabel && (
              <span className="text-[10.5px] font-mono text-gray-500 mt-0.5">{timeLabel}</span>
            )}
          </div>
        );
      }
    },
    {
      key: 'voucherType',
      title: 'TRANSACTION TYPE',
      sortable: true,
      width: '220px',
      render: (_val, tx) => {
        const isInv = tx.type === 'INVOICE';
        const isAdv = Boolean(tx.isAdvance);
        const invStatus = tx.status;

        const badgeClasses = isInv
          ? (isCustomer ? 'bg-blue-50 text-blue-700 border-blue-200' : 'bg-amber-50 text-amber-800 border-amber-200')
          : isAdv
            ? (isCustomer ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-indigo-50 text-indigo-700 border-indigo-200')
            : 'bg-teal-50 text-teal-700 border-teal-200';

        return (
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold border ${badgeClasses}`}>
              {isInv ? (
                <Receipt className="w-3 h-3 shrink-0" />
              ) : isCustomer ? (
                <ArrowDownLeft className="w-3 h-3 shrink-0" />
              ) : (
                <ArrowUpRight className="w-3 h-3 shrink-0" />
              )}
              <span>{tx.voucherType}</span>
            </span>
            {isInv && invStatus && (
              <span
                className={`text-[9.5px] font-extrabold uppercase px-1.5 py-0.5 rounded border ${
                  invStatus === 'PAID'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : invStatus === 'PARTIAL'
                      ? 'bg-amber-50 text-amber-700 border-amber-200'
                      : 'bg-rose-50 text-rose-700 border-rose-200'
                }`}
              >
                {invStatus === 'PAID' ? 'Paid' : invStatus === 'PARTIAL' ? 'Partial' : 'Credit'}
              </span>
            )}
          </div>
        );
      }
    },
    {
      key: 'refNo',
      title: 'REFERENCE & DETAILS',
      sortable: true,
      width: '250px',
      render: (_val, tx) => (
        <div className="flex flex-col gap-0.5 min-w-0">
          <div className="flex items-center gap-1.5">
            {tx.invoiceId ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  const route = isCustomer
                    ? `/invoices/sales/new?id=${tx.invoiceId}`
                    : `/invoices/purchase/new?id=${tx.invoiceId}`;
                  navigate(route);
                }}
                className="font-mono font-bold text-primary-700 hover:text-primary-900 hover:underline inline-flex items-center gap-1 cursor-pointer text-xs"
                title="View / Edit Invoice"
              >
                <span>{tx.refNo}</span>
                <ExternalLink className="w-3 h-3 opacity-60 shrink-0" />
              </button>
            ) : (
              <span className="font-mono font-bold text-gray-800 text-xs">{tx.refNo}</span>
            )}
            <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-gray-100 text-gray-600 uppercase border border-gray-200 shrink-0">
              {tx.paymentMethod === 'MOBILE_MONEY' ? 'MoMo' : (tx.paymentMethod || 'CASH')}
            </span>
          </div>
          {tx.cleanParticulars && (
            <span className="text-[11px] text-gray-500 truncate" title={tx.particulars}>
              {tx.cleanParticulars}
            </span>
          )}
        </div>
      )
    },
    {
      key: 'billedAmount',
      title: isCustomer ? 'SALES BILLED' : 'PURCHASE BILLED',
      align: 'right',
      sortable: true,
      width: '135px',
      render: (_val, tx) => (
        <span className="font-mono font-bold whitespace-nowrap text-xs">
          {tx.billedAmount > 0 ? (
            <span className="text-gray-900">{formatCurrency(tx.billedAmount)}</span>
          ) : (
            <span className="text-gray-300">—</span>
          )}
        </span>
      )
    },
    {
      key: 'settledAmount',
      title: isCustomer ? 'RECEIVED' : 'PAID OUT',
      align: 'right',
      sortable: true,
      width: '135px',
      render: (_val, tx) => (
        <span className="font-mono font-bold whitespace-nowrap text-xs">
          {tx.settledAmount > 0 ? (
            <span className="text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
              {formatCurrency(tx.settledAmount)}
            </span>
          ) : (
            <span className="text-gray-300">—</span>
          )}
        </span>
      )
    },
    {
      key: 'runningBalance',
      title: 'BALANCE',
      align: 'right',
      sortable: true,
      width: '175px',
      render: (_val, tx) => {
        const signed = Number(tx.signedBalance ?? 0);
        if (Math.abs(signed) <= 0.001) {
          return (
            <span className="inline-block px-2 py-0.5 rounded bg-gray-50 text-gray-500 border border-gray-200 font-semibold text-[11px]">
              Settled
            </span>
          );
        }
        if (isCustomer) {
          return signed > 0 ? (
            <span className="inline-block px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 font-mono font-bold text-xs whitespace-nowrap">
              Due: {formatCurrency(signed)}
            </span>
          ) : (
            <span className="inline-block px-2 py-0.5 rounded bg-blue-50 text-blue-800 border border-blue-200 font-mono font-bold text-xs whitespace-nowrap">
              Adv: {formatCurrency(Math.abs(signed))}
            </span>
          );
        }
        // Supplier: positive signed = payable to supplier, negative signed = advance paid to supplier
        return signed > 0 ? (
          <span className="inline-block px-2 py-0.5 rounded bg-rose-50 text-rose-800 border border-rose-200 font-mono font-bold text-xs whitespace-nowrap">
            Pay: {formatCurrency(signed)}
          </span>
        ) : (
          <span className="inline-block px-2 py-0.5 rounded bg-indigo-50 text-indigo-800 border border-indigo-200 font-mono font-bold text-xs whitespace-nowrap">
            Adv: {formatCurrency(Math.abs(signed))}
          </span>
        );
      }
    }
  ], [isCustomer, navigate]);

  // Export to CSV
  const exportToCSV = () => {
    if (!sortedTransactions.length) {
      errorToast('No transactions to export');
      return;
    }

    const headers = ['Date', 'Voucher Type', 'Ref No', 'Particulars', 'Payment Mode', 'Debit (DR)', 'Credit (CR)', 'Balance', 'Type'];
    const rows = sortedTransactions.map((tx: any) => [
      new Date(tx.date).toLocaleDateString(),
      `"${tx.voucherType || ''}"`,
      `"${tx.refNo || ''}"`,
      `"${(tx.particulars || '').replace(/"/g, '""')}"`,
      tx.paymentMethod || '',
      tx.debit || 0,
      tx.credit || 0,
      tx.runningBalance || 0,
      tx.balanceType || ''
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((r: any) => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `${partyName.replace(/\s+/g, '_')}_Ledger_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (!partyId || partyId === 'new') {
    return (
      <div className="p-8 text-center bg-gray-50 rounded-2xl border border-gray-200 m-6">
        <Scale className="w-12 h-12 text-gray-400 mx-auto mb-3" />
        <h3 className="text-base font-bold text-gray-800">Ledger Not Available Yet</h3>
        <p className="text-xs text-gray-500 mt-1 max-w-sm mx-auto">
          Please save this {isCustomer ? 'customer' : 'supplier'} first to begin tracking their sales, purchases, and debit/credit ledger transactions.
        </p>
      </div>
    );
  }

  const summary = ledgerData?.summary || {
    totalSales: 0,
    totalPurchases: 0,
    totalPaid: 0,
    outstandingBalance: 0,
    advanceAmount: 0,
    netBalance: 0,
    status: 'SETTLED'
  };

  const netBalance = summary.netBalance || 0;
  const isNetDue = isCustomer ? netBalance > 0.001 : netBalance > 0.001;
  const isAdvance = isCustomer ? netBalance < -0.001 : netBalance < -0.001;
  const isSettled = !isNetDue && !isAdvance;

  return (
    <div className="p-4 sm:p-6 md:p-8 space-y-6">
      {/* 1. TOP SUMMARY KPI BANNER */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Net Status Card (Hero) */}
        <div className={`p-5 rounded-2xl border shadow-2xs flex flex-col justify-between transition-all ${
          isNetDue 
            ? 'bg-amber-50/70 border-amber-200 text-amber-950' 
            : isAdvance 
              ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950' 
              : 'bg-gray-50 border-gray-200 text-gray-800'
        }`}>
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider text-gray-500">
              {isCustomer ? 'Net Customer Balance' : 'Net Supplier Balance'}
            </span>
            <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full border ${
              isNetDue 
                ? 'bg-amber-100 text-amber-800 border-amber-300' 
                : isAdvance 
                  ? 'bg-emerald-100 text-emerald-800 border-emerald-300' 
                  : 'bg-gray-200 text-gray-700 border-gray-300'
            }`}>
              {isNetDue 
                ? (isCustomer ? 'Pending Due' : 'Credit Payable') 
                : isAdvance 
                  ? 'Advance Balance' 
                  : 'Settled'}
            </span>
          </div>

          <div className="my-2">
            <div className={`text-2xl sm:text-3xl font-black tracking-tight ${
              isNetDue ? 'text-amber-900' : isAdvance ? 'text-emerald-900' : 'text-gray-900'
            }`}>
              {formatCurrency(Math.abs(netBalance))}
            </div>
            <p className="text-xs font-semibold mt-0.5 opacity-80">
              {isNetDue && (isCustomer ? 'Customer owes this amount' : 'You owe this amount to supplier')}
              {isAdvance && (isCustomer ? 'Customer has overpaid / advance on file' : 'Advance paid to supplier')}
              {isSettled && 'All invoices and payments are fully cleared'}
            </p>
          </div>

          <div className="text-[11px] font-mono font-bold opacity-70">
            Accounting: {isCustomer ? (netBalance > 0 ? 'Debit (DR)' : netBalance < 0 ? 'Credit (CR)' : '0.00') : (netBalance > 0 ? 'Credit (CR)' : netBalance < 0 ? 'Debit (DR)' : '0.00')}
          </div>
        </div>

        {/* Total Billed / Invoiced */}
        <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-gray-500">
            <span className="text-[11px] font-black uppercase tracking-wider">
              {isCustomer ? 'Total Sales' : 'Total Purchases'}
            </span>
            <div className="p-2 rounded-xl bg-blue-50 text-blue-600">
              <Receipt className="w-4 h-4" />
            </div>
          </div>
          <div className="my-2">
            <div className="text-2xl font-black text-gray-900">
              {formatCurrency(isCustomer ? summary.totalSales : summary.totalPurchases)}
            </div>
            <p className="text-xs text-gray-500 mt-0.5">
              Across {summary.invoicesCount || 0} {isCustomer ? 'sales invoices' : 'purchase bills'}
            </p>
          </div>
          <div className="text-[11px] font-semibold text-blue-700 flex items-center gap-1">
            <TrendingUp className="w-3.5 h-3.5" />
            <span>Lifetime business volume</span>
          </div>
        </div>

        {/* Total Paid / Settled */}
        <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-gray-500">
            <span className="text-[11px] font-black uppercase tracking-wider">
              {isCustomer ? 'Total Collected' : 'Total Paid Out'}
            </span>
            <div className="p-2 rounded-xl bg-emerald-50 text-emerald-600">
              <Wallet className="w-4 h-4" />
            </div>
          </div>
          <div className="my-2">
            <div className="text-2xl font-black text-emerald-800">
              {formatCurrency(summary.totalPaid)}
            </div>
            <p className="text-xs text-gray-500 mt-0.5">
              Settled via Cash, Bank & Mobile Money
            </p>
          </div>
          <div className="text-[11px] font-semibold text-emerald-700 flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Cleared ledger receipts</span>
          </div>
        </div>

        {/* Credit & Advance Breakdown */}
        <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-gray-500">
            <span className="text-[11px] font-black uppercase tracking-wider">
              Credit vs Advance
            </span>
            <div className="p-2 rounded-xl bg-purple-50 text-purple-600">
              <Scale className="w-4 h-4" />
            </div>
          </div>
          <div className="my-2 space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-gray-500 font-medium">Pending Credit:</span>
              <strong className="text-amber-700 font-mono font-bold">
                {formatCurrency(summary.outstandingBalance)}
              </strong>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-gray-500 font-medium">Advance Amount:</span>
              <strong className="text-emerald-700 font-mono font-bold">
                {formatCurrency(summary.advanceAmount)}
              </strong>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsPaymentModalOpen(true)}
            className="w-full mt-1 py-1.5 bg-primary-600 hover:bg-primary-700 text-white text-xs font-bold rounded-lg transition-colors flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isCustomer ? 'Receive Payment' : 'Make Payment'}</span>
          </button>
        </div>
      </div>

      {/* 2. CONTROLS BAR: ANIMATED FILTER SWITCH, SEARCH & EXPORT */}
      <div className="bg-white/95 p-3 rounded-2xl border border-gray-200/80 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <PillTabs
            tabs={txFilterTabs}
            activeId={txFilter}
            onChange={(id) => setTxFilter(id as 'ALL' | 'INVOICE' | 'PAYMENT')}
            layoutId="party-detail-tx-filter-pill"
            variant="emerald"
            size="sm"
          />

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="Search ref #, notes, mode..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-gray-50 focus:bg-white border border-gray-200/80 rounded-full pl-8 pr-3 py-1.5 text-xs outline-none focus:border-emerald-500 font-medium transition-colors"
            />
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2 self-end lg:self-auto">
          <button
            type="button"
            onClick={() => setIsExportModalOpen(true)}
            title="Export Ledger Report (Excel / PDF / CSV)"
            className="p-2 px-3 bg-white hover:bg-gray-50 border border-gray-200 text-gray-700 rounded-xl transition-colors cursor-pointer shadow-2xs flex items-center gap-1.5 text-xs font-semibold"
          >
            <Download className="w-4 h-4 text-gray-500" />
            <span>Export</span>
          </button>
        </div>
      </div>

      {/* 3. TRANSACTIONS LEDGER TABLE */}
      <div className="space-y-3">
        {/* Advance Balance Notice when no invoices exist */}
        {isCustomer && (summary?.advanceAmount > 0) && (summary?.totalSales === 0) && (
          <div className="p-3 bg-emerald-50/90 border border-emerald-200 rounded-2xl flex items-center justify-between text-xs text-emerald-900">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                <strong>Customer Advance Recorded ({formatCurrency(summary.advanceAmount)}):</strong> Recorded under <strong>Credit (Received)</strong> as advance funds. Once a sales invoice is billed for this customer, this advance balance will automatically settle against it.
              </span>
            </div>
          </div>
        )}

        <CustomTable
          columns={columns}
          data={sortedTransactions}
          loading={loading}
          defaultSortKey="date"
          defaultSortDirection="desc"
          defaultRowsPerPage={20}
          emptyText="No ledger transactions found"
          toolbar={
            <div className="px-5 py-3.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-black uppercase tracking-wider text-gray-700">
                  Transaction Ledger ({sortedTransactions.length})
                </h3>
                <p className="text-[11px] text-gray-500 mt-0.5">
                  Showing latest transactions first (descending). Chronological statement with running balance.
                </p>
              </div>
              <span className="text-xs font-mono text-gray-500 font-bold bg-gray-50 px-2.5 py-1 rounded-lg border border-gray-200/80">
                Currency: {ledgerData?.party?.currency || 'USh / UGX'}
              </span>
            </div>
          }
        />

        {/* Totals Summary Footer Card */}
        {sortedTransactions.length > 0 && (
          <div className="p-4 bg-gray-50/90 border border-gray-200/90 rounded-2xl flex flex-wrap items-center justify-end gap-6 text-xs shadow-2xs font-sans">
            <span className="text-[11px] font-black uppercase tracking-wider text-gray-500 mr-auto">
              Total Summary:
            </span>
            <div className="flex items-center gap-2">
              <span className="text-gray-500 font-medium uppercase text-[10px]">{isCustomer ? 'Total Billed:' : 'Total Purchased:'}</span>
              <span className="font-mono font-black text-amber-800 text-xs">
                {formatCurrency(filteredTransactions.reduce((acc: number, t: any) => acc + (t.billedAmount || 0), 0))}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-gray-500 font-medium uppercase text-[10px]">{isCustomer ? 'Total Received:' : 'Total Paid:'}</span>
              <span className="font-mono font-black text-emerald-800 text-xs">
                {formatCurrency(filteredTransactions.reduce((acc: number, t: any) => acc + (t.settledAmount || 0), 0))}
              </span>
            </div>
            <div className="flex items-center gap-2 pl-3 border-l border-gray-300">
              <span className="text-gray-500 font-medium uppercase text-[10px]">Net Balance:</span>
              <span className={`font-mono font-black text-xs ${netBalance > 0 ? 'text-amber-800' : netBalance < 0 ? 'text-blue-800' : 'text-gray-900'}`}>
                {Math.abs(summary.netBalance) <= 0.001
                  ? 'Settled'
                  : isCustomer
                    ? `${summary.netBalance > 0 ? 'To Receive: ' : 'Cust Advance: '}${formatCurrency(Math.abs(summary.netBalance))}`
                    : `${summary.netBalance > 0 ? 'To Pay: ' : 'Supp Advance: '}${formatCurrency(Math.abs(summary.netBalance))}`}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* 4. RECORD PAYMENT MODAL (WITH MULTI-SELECT & AUTO-ALLOCATE) */}
      <RecordPaymentModal
        isOpen={isPaymentModalOpen}
        onClose={() => setIsPaymentModalOpen(false)}
        initialPartyType={partyType}
        initialPartyId={partyId}
        initialPartyName={partyName}
        onSuccess={loadLedger}
      />

      {/* 5. ERP EXPORT MODAL (EXCEL / PDF / CSV) */}
      <ERPExportModal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        title={`${partyName} — Statement Ledger`}
        fileNamePrefix={`${partyName.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_ledger`}
        columns={[
          {
            key: 'date',
            title: 'Date',
            render: (tx: any) => new Date(tx.date).toLocaleDateString('en-GB')
          },
          {
            key: 'voucherType',
            title: 'Voucher Type',
            render: (tx: any) => tx.voucherType || ''
          },
          {
            key: 'refNo',
            title: 'Ref / Invoice #',
            render: (tx: any) => tx.refNo || ''
          },
          {
            key: 'particulars',
            title: 'Particulars',
            render: (tx: any) => tx.particulars || ''
          },
          {
            key: 'paymentMethod',
            title: 'Mode',
            render: (tx: any) => tx.paymentMethod || 'CASH'
          },
          {
            key: 'debit',
            title: 'Debit (DR)',
            render: (tx: any) => tx.debit > 0 ? formatCurrency(tx.debit) : '-'
          },
          {
            key: 'credit',
            title: 'Credit (CR)',
            render: (tx: any) => tx.credit > 0 ? formatCurrency(tx.credit) : '-'
          },
          {
            key: 'runningBalance',
            title: 'Running Balance',
            render: (tx: any) => `${formatCurrency(tx.runningBalance || 0)} ${tx.balanceType || ''}`
          }
        ]}
        data={filteredTransactions}
        onFetchAllRecords={async () => {
          const res = isCustomer 
            ? await fetchCustomerLedger(partyId) 
            : await fetchSupplierLedger(partyId);
          return res?.transactions || filteredTransactions;
        }}
      />
    </div>
  );
};
export default PartyLedgerTab;

