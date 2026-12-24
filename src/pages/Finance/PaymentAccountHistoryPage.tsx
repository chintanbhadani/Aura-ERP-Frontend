import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { type ColumnDef } from '../../components/CustomTable';
import { fetchPaymentAccountHistory, type PaymentAccountDayHistory } from '../../services/api';
import { useCurrency } from '../../helper/currency';
import { errorToast } from '../../helper/toast';
import { ArrowLeft, Landmark, Smartphone, Wallet, RefreshCw, ChevronRight, ChevronDown, ExternalLink } from 'lucide-react';

export const PaymentAccountHistoryPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { format } = useCurrency();

  const rawType = searchParams.get('type');
  const type: 'CASH' | 'BANK' | 'MOBILE_MONEY' =
    rawType === 'MOBILE_MONEY' ? 'MOBILE_MONEY' : rawType === 'CASH' ? 'CASH' : 'BANK';
  const accountId = searchParams.get('accountId') || 'legacy';

  const [loading, setLoading] = useState(true);
  const [account, setAccount] = useState<any>(null);
  const [currentBalance, setCurrentBalance] = useState(0);
  const [days, setDays] = useState<PaymentAccountDayHistory[]>([]);
  const [selectedDay, setSelectedDay] = useState<PaymentAccountDayHistory | null>(null);

  const loadHistory = async () => {
    setLoading(true);
    try {
      const res = await fetchPaymentAccountHistory({ type, accountId });
      setAccount(res.account);
      setCurrentBalance(res.currentBalance || 0);
      setDays(res.days || []);
    } catch {
      errorToast('Failed to load account history');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHistory();
  }, [type, accountId]);

  const columns: ColumnDef<PaymentAccountDayHistory>[] = [
    {
      key: 'date',
      title: 'Date',
      render: (_v, row) => {
        const isOpen = selectedDay?.date === row.date;
        return (
          <div className="flex items-center gap-2 font-mono font-semibold text-gray-800">
            {isOpen ? <ChevronDown className="w-4 h-4 text-emerald-600" /> : <ChevronRight className="w-4 h-4 text-gray-400" />}
            <span>{new Date(row.date).toLocaleDateString('en-GB')}</span>
          </div>
        );
      },
    },
    {
      key: 'openingBalance',
      title: 'Opening Balance',
      align: 'right',
      render: (_v, row) => <span className="font-mono text-gray-700">{format(row.openingBalance)}</span>,
    },
    {
      key: 'inflows',
      title: 'Inflows (In)',
      align: 'right',
      render: (_v, row) => (
        <span className="font-mono font-semibold text-emerald-700">
          {row.inflows > 0 ? `+ ${format(row.inflows)}` : '—'}
        </span>
      ),
    },
    {
      key: 'outflows',
      title: 'Outflows (Out)',
      align: 'right',
      render: (_v, row) => (
        <span className="font-mono font-semibold text-rose-600">
          {row.outflows > 0 ? `- ${format(row.outflows)}` : '—'}
        </span>
      ),
    },
    {
      key: 'closingBalance',
      title: 'Closing Balance',
      align: 'right',
      render: (_v, row) => (
        <span className="font-mono font-bold text-gray-900">{format(row.closingBalance)}</span>
      ),
    },
    {
      key: 'transactionCount',
      title: 'Txns',
      align: 'center',
      render: (_v, row) => (
        <span className="px-2 py-0.5 rounded-full bg-gray-100 text-gray-700 text-[11px] font-bold">
          {row.transactionCount}
        </span>
      ),
    },
  ];

  return (
    <DashboardLayout>
      <div className="p-4 sm:p-6 max-w-6xl mx-auto space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/finance/cash-book')}
              className="p-2 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 cursor-pointer"
              title="Back to Cash Book"
            >
              <ArrowLeft className="w-4 h-4 text-gray-600" />
            </button>
            <div className="flex items-center gap-2.5">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                type === 'CASH'
                  ? 'bg-emerald-50 text-emerald-600'
                  : type === 'MOBILE_MONEY'
                  ? 'bg-purple-50 text-purple-600'
                  : 'bg-blue-50 text-blue-600'
              }`}>
                {type === 'CASH' ? <Wallet className="w-5 h-5" /> : type === 'MOBILE_MONEY' ? <Smartphone className="w-5 h-5" /> : <Landmark className="w-5 h-5" />}
              </div>
              <div>
                <h1 className="text-lg font-bold text-gray-900">
                  {account?.accountName || 'Account History'}
                </h1>
                <p className="text-xs text-gray-500 font-mono">
                  {account?.accountNumber || ''}
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="bg-white border border-gray-200 rounded-xl px-4 py-2 text-right">
              <div className="text-[10px] font-bold uppercase text-gray-400">Current Balance</div>
              <div className="text-sm font-bold font-mono text-emerald-700">{format(currentBalance)}</div>
            </div>
            <button
              type="button"
              onClick={loadHistory}
              className="p-2.5 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-gray-600 cursor-pointer"
              title="Refresh"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-gray-50/80 text-gray-500 uppercase tracking-wider font-bold border-b border-gray-200 text-[11px]">
                <tr>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4 text-right">Opening Balance</th>
                  <th className="py-3 px-4 text-right">Inflows (In)</th>
                  <th className="py-3 px-4 text-right">Outflows (Out)</th>
                  <th className="py-3 px-4 text-right">Closing Balance</th>
                  <th className="py-3 px-4 text-center">Txns</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-gray-400">Loading history...</td>
                  </tr>
                ) : days.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-gray-400">No transactions found for this account.</td>
                  </tr>
                ) : (
                  days.map((row) => {
                    const isOpen = selectedDay?.date === row.date;
                    return (
                      <React.Fragment key={row.date}>
                        <tr
                          onClick={() => setSelectedDay(isOpen ? null : row)}
                          className={`hover:bg-emerald-50/40 cursor-pointer transition-colors ${isOpen ? 'bg-emerald-50/30' : ''}`}
                        >
                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-2 font-mono font-semibold text-gray-800">
                              {isOpen ? <ChevronDown className="w-4 h-4 text-emerald-600" /> : <ChevronRight className="w-4 h-4 text-gray-400" />}
                              <span>{new Date(row.date).toLocaleDateString('en-GB')}</span>
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono text-gray-700">{format(row.openingBalance)}</td>
                          <td className="py-3.5 px-4 text-right font-mono font-semibold text-emerald-700">
                            {row.inflows > 0 ? `+ ${format(row.inflows)}` : '—'}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono font-semibold text-rose-600">
                            {row.outflows > 0 ? `- ${format(row.outflows)}` : '—'}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono font-bold text-gray-900">{format(row.closingBalance)}</td>
                          <td className="py-3.5 px-4 text-center">
                            <span className="px-2 py-0.5 rounded-full bg-gray-100 text-gray-700 text-[11px] font-bold">
                              {row.transactionCount}
                            </span>
                          </td>
                        </tr>
                        {isOpen && (
                          <tr className="bg-gray-50/70">
                            <td colSpan={6} className="p-4 border-t border-gray-200">
                              <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-2xs">
                                <div className="flex items-center justify-between mb-3">
                                <h2 className="text-xs font-bold uppercase tracking-wider text-gray-700">
                                  Transactions Audit for {row.date}
                                </h2>
                                <button
                                  type="button"
                                  onClick={() => setSelectedDay(null)}
                                  className="text-xs font-semibold text-gray-500 hover:text-gray-800 cursor-pointer"
                                >
                                  Close
                                </button>
                              </div>
                              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                                {[
                                  { label: 'Sales Invoices', kinds: ['SALE'] },
                                  { label: 'Purchases', kinds: ['PURCHASE'] },
                                  { label: 'Expenses', kinds: ['EXPENSE'] },
                                  { label: 'Payments', kinds: ['PAYMENT_IN', 'PAYMENT_OUT'] },
                                ].map((group) => {
                                  const list = (row.transactions || []).filter((t) => group.kinds.includes(t.kind));
                                  return (
                                    <div key={group.label} className="space-y-2">
                                      <div className="text-[11px] font-bold uppercase text-gray-500">
                                        {group.label} ({list.length})
                                      </div>
                                      {list.length === 0 ? (
                                        <div className="p-3 rounded-xl border border-dashed border-gray-200 bg-white text-[11px] text-gray-400">
                                          No {group.label.toLowerCase()}
                                        </div>
                                      ) : (
                                        list.map((tx, idx) => (
                                          <div
                                            key={`${tx.id}-${idx}`}
                                            onClick={() => {
                                              if (tx.kind === 'SALE') navigate(`/invoices/sales/new?id=${tx.id}`);
                                              else if (tx.kind === 'PURCHASE') navigate(`/invoices/purchase/new?id=${tx.id}`);
                                              else if (tx.kind === 'EXPENSE') navigate(`/expenses/${tx.id}`);
                                            }}
                                            className="p-3 rounded-xl border border-gray-200 bg-white hover:border-emerald-300 cursor-pointer space-y-1 shadow-2xs"
                                          >
                                            <div className="flex items-center justify-between gap-2">
                                              <span
                                                title={tx.reference}
                                                className="text-xs font-bold text-blue-700 flex items-center gap-1 truncate"
                                              >
                                                {tx.reference}
                                                <ExternalLink className="w-3 h-3 shrink-0" />
                                              </span>
                                              <span className={`text-xs font-bold font-mono shrink-0 ${tx.direction === 'IN' ? 'text-emerald-700' : 'text-rose-600'}`}>
                                                {format(tx.amount)}
                                              </span>
                                            </div>
                                            {tx.party && (
                                              <div title={tx.party} className="text-[11px] text-gray-500 truncate">
                                                {tx.party}
                                              </div>
                                            )}
                                          </div>
                                        ))
                                      )}
                                    </div>
                                  );
                                })}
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
            </table>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
};
