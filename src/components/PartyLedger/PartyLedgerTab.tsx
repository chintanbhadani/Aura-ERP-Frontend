import React, { useState, useEffect, useMemo } from 'react';
import { 
  ArrowUpRight, 
  ArrowDownLeft, 
  CreditCard, 
  Wallet, 
  Calendar, 
  Search, 
  Download, 
  Printer, 
  Plus, 
  FileText, 
  ExternalLink, 
  Loader2, 
  AlertCircle, 
  CheckCircle2, 
  Clock, 
  DollarSign, 
  X,
  TrendingUp,
  Receipt,
  Scale,
  Sparkles
} from 'lucide-react';
import { formatCurrency } from '../../helper/currency';
import { successToast, errorToast } from '../../helper/toast';
import { ERPExportModal } from '../ERPList/ERPExportModal';
import { RecordPaymentModal } from './RecordPaymentModal';
import { CustomTable, type ColumnDef } from '../CustomTable';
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

  // Search Filter
  const [searchQuery, setSearchQuery] = useState('');

  // Export Modal State
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);

  // Payment Modal State
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);

  const isCustomer = partyType === 'CUSTOMER';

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

  // Filter transactions by search query
  const filteredTransactions = useMemo(() => {
    if (!ledgerData?.transactions) return [];
    if (!searchQuery.trim()) return ledgerData.transactions;

    const q = searchQuery.toLowerCase();
    return ledgerData.transactions.filter((tx: any) => 
      (tx.refNo && tx.refNo.toLowerCase().includes(q)) ||
      (tx.particulars && tx.particulars.toLowerCase().includes(q)) ||
      (tx.voucherType && tx.voucherType.toLowerCase().includes(q)) ||
      (tx.paymentMethod && tx.paymentMethod.toLowerCase().includes(q))
    );
  }, [ledgerData?.transactions, searchQuery]);

  // Sort transactions in descending order (latest dates first)
  const sortedTransactions = useMemo(() => {
    return [...filteredTransactions]
      .map((tx: any, idx: number) => ({
        ...tx,
        id: tx.id || `tx-${tx.refNo || ''}-${tx.date}-${idx}`
      }))
      .sort((a: any, b: any) => {
        const timeA = new Date(a.date).getTime() || 0;
        const timeB = new Date(b.date).getTime() || 0;
        if (timeB !== timeA) return timeB - timeA; // Descending: latest date on top
        return String(b.id || '').localeCompare(String(a.id || ''));
      });
  }, [filteredTransactions]);

  // Table Columns Definition for Reusable CustomTable
  const columns: ColumnDef<any>[] = useMemo(() => [
    {
      key: 'date',
      title: 'DATE',
      sortable: true,
      width: '110px',
      render: (_val, tx) => (
        <span className="text-gray-600 font-medium whitespace-nowrap text-[11px]">
          {new Date(tx.date).toLocaleDateString('en-GB', {
            day: '2-digit',
            month: 'short',
            year: '2-digit'
          })}
        </span>
      )
    },
    {
      key: 'voucherType',
      title: 'VOUCHER TYPE',
      sortable: true,
      width: '160px',
      render: (_val, tx) => {
        const isInv = tx.type === 'INVOICE';
        const hasCredit = tx.credit > 0;
        const hasDebit = tx.debit > 0;
        return (
          <div className="flex flex-col gap-0.5 items-start">
            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10.5px] font-bold border ${
              isInv 
                ? 'bg-blue-50 text-blue-700 border-blue-200' 
                : 'bg-emerald-50 text-emerald-700 border-emerald-200'
            }`}>
              {isInv ? (
                <Receipt className="w-3 h-3 text-blue-500 shrink-0" />
              ) : (
                <Wallet className="w-3 h-3 text-emerald-500 shrink-0" />
              )}
              <span className="truncate max-w-[120px]">{tx.voucherType || (isInv ? 'Invoice' : 'Payment')}</span>
            </span>
            {hasCredit ? (
              <span className="text-[10px] font-mono font-black text-emerald-700">
                +{formatCurrency(tx.credit)}
              </span>
            ) : hasDebit ? (
              <span className="text-[10px] font-mono font-black text-amber-700">
                -{formatCurrency(tx.debit)}
              </span>
            ) : null}
          </div>
        );
      }
    },
    {
      key: 'refNo',
      title: 'REF NO',
      sortable: true,
      width: '130px',
      render: (_val, tx) => (
        <span className="font-mono font-bold whitespace-nowrap text-xs">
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
              className="text-primary-700 hover:text-primary-900 underline flex items-center gap-1 cursor-pointer"
              title="View / Edit Invoice"
            >
              <span className="truncate max-w-[95px]">{tx.refNo}</span>
              <ExternalLink className="w-3 h-3 opacity-60 shrink-0" />
            </button>
          ) : (
            <span className="text-gray-800 truncate max-w-[95px] block">{tx.refNo}</span>
          )}
        </span>
      )
    },
    {
      key: 'particulars',
      title: 'PARTICULARS',
      sortable: true,
      render: (_val, tx) => (
        <span className="text-gray-800 font-medium max-w-[220px] truncate block" title={tx.particulars}>
          {tx.particulars}
        </span>
      )
    },
    {
      key: 'paymentMethod',
      title: 'MODE',
      align: 'center',
      sortable: true,
      width: '80px',
      render: (_val, tx) => (
        <span className="px-1.5 py-0.5 rounded text-[9.5px] font-extrabold bg-gray-100 text-gray-700 uppercase border border-gray-200">
          {tx.paymentMethod || 'CASH'}
        </span>
      )
    },
    {
      key: 'debit',
      title: isCustomer ? 'DEBIT (BILLED)' : 'DEBIT (PAID)',
      align: 'right',
      sortable: true,
      width: '140px',
      render: (_val, tx) => (
        <span className="font-mono font-bold whitespace-nowrap">
          {tx.debit > 0 ? (
            <span className={isCustomer ? 'text-amber-800' : 'text-emerald-800'}>
              {formatCurrency(tx.debit)}
            </span>
          ) : (
            <span className="text-gray-300">—</span>
          )}
        </span>
      )
    },
    {
      key: 'credit',
      title: isCustomer ? 'CREDIT (RECEIVED)' : 'CREDIT (BILLED)',
      align: 'right',
      sortable: true,
      width: '140px',
      render: (_val, tx) => (
        <span className="font-mono font-black whitespace-nowrap">
          {tx.credit > 0 ? (
            <span className="text-emerald-800 bg-emerald-100/60 px-1.5 py-0.5 rounded border border-emerald-300/60">
              {formatCurrency(tx.credit)}
            </span>
          ) : (
            <span className="text-gray-300">—</span>
          )}
        </span>
      )
    },
    {
      key: 'runningBalance',
      title: 'RUNNING BAL',
      align: 'right',
      sortable: true,
      width: '150px',
      render: (_val, tx) => (
        <div className="flex items-center justify-end gap-1 font-mono whitespace-nowrap">
          <span className="font-extrabold text-gray-900">
            {formatCurrency(tx.runningBalance || 0)}
          </span>
          <span className={`text-[9px] font-black px-1.5 py-0.5 rounded ${
            tx.balanceType === 'DR'
              ? (isCustomer ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800')
              : tx.balanceType === 'CR'
                ? (isCustomer ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800')
                : 'bg-gray-100 text-gray-600'
          }`}>
            {tx.balanceType}
          </span>
        </div>
      )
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

      {/* 2. CONTROLS BAR: SEARCH & ACTIONS */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-1">
        {/* Search */}
        <div className="relative flex-1 sm:max-w-md">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Search ref #, particulars, mode..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-white border border-gray-200 rounded-xl pl-8 pr-3 py-2 text-xs outline-none focus:border-primary-500 shadow-2xs font-medium"
          />
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2 self-end sm:self-auto">
          <button
            type="button"
            onClick={() => setIsExportModalOpen(true)}
            title="Export Ledger Report (Excel / PDF / CSV)"
            className="p-2 px-3 bg-white hover:bg-gray-50 border border-gray-200 text-gray-700 rounded-xl transition-colors cursor-pointer shadow-2xs flex items-center gap-1.5 text-xs font-semibold"
          >
            <Download className="w-4 h-4 text-gray-500" />
            <span>Export</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            title="Print Ledger Statement"
            className="p-2 px-3 bg-white hover:bg-gray-50 border border-gray-200 text-gray-700 rounded-xl transition-colors cursor-pointer shadow-2xs flex items-center gap-1.5 text-xs font-semibold"
          >
            <Printer className="w-4 h-4 text-gray-500" />
            <span>Print</span>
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
              <span className="text-gray-500 font-medium uppercase text-[10px]">{isCustomer ? 'Total Billed:' : 'Total Paid:'}</span>
              <span className="font-mono font-black text-amber-800 text-xs">
                {formatCurrency(filteredTransactions.reduce((acc: number, t: any) => acc + (t.debit || 0), 0))}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-gray-500 font-medium uppercase text-[10px]">{isCustomer ? 'Total Received:' : 'Total Billed:'}</span>
              <span className="font-mono font-black text-emerald-800 text-xs">
                +{formatCurrency(filteredTransactions.reduce((acc: number, t: any) => acc + (t.credit || 0), 0))}
              </span>
            </div>
            <div className="flex items-center gap-2 pl-3 border-l border-gray-300">
              <span className="text-gray-500 font-medium uppercase text-[10px]">Net Balance:</span>
              <span className={`font-mono font-black text-xs ${netBalance > 0 ? 'text-amber-800' : netBalance < 0 ? 'text-emerald-800' : 'text-gray-900'}`}>
                {formatCurrency(Math.abs(summary.netBalance))} {isCustomer ? (summary.netBalance > 0 ? 'DR (Due)' : summary.netBalance < 0 ? 'CR (Advance)' : 'Settled') : (summary.netBalance > 0 ? 'CR (Payable)' : summary.netBalance < 0 ? 'DR (Advance)' : 'Settled')}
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

