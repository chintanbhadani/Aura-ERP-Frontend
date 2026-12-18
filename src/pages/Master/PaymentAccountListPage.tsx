import React, { useEffect, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { ERPListPageLayout, type FilterRule, type QuickFilterField } from '../../components/ERPList';
import { type ColumnDef } from '../../components/CustomTable';
import {
  fetchPaymentAccounts,
  deletePaymentAccount,
  type PaymentAccount,
} from '../../services/api';
import { successToast, errorToast } from '../../helper/toast';
import { useCurrency } from '../../helper/currency';
import { Edit3, Landmark, Smartphone, Star, Trash2, Wallet } from 'lucide-react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
} from '@mui/material';

const QUICK_FILTER_FIELDS: QuickFilterField[] = [
  {
    key: 'accountName',
    placeholder: 'Account Name / Number',
    className:
      'w-56 bg-gray-100 focus:bg-white border border-transparent focus:border-gray-300 rounded-md px-3 py-1.5 text-sm outline-none',
  },
];

const FILTER_RULE_FIELDS = ['Account Name', 'Number', 'Type'];

export const PaymentAccountListPage: React.FC = () => {
  const navigate = useNavigate();
  const { format } = useCurrency();
  const [accounts, setAccounts] = useState<PaymentAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [globalSearch, setGlobalSearch] = useState('');
  const [sortField, setSortField] = useState('Account Name');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [viewType, setViewType] = useState('List View');
  const [quickFilters, setQuickFilters] = useState({ accountName: '' });
  const [filterRules, setFilterRules] = useState<FilterRule[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<PaymentAccount | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const data = await fetchPaymentAccounts();
      setAccounts(Array.isArray(data) ? data : []);
    } catch (err: any) {
      errorToast(err?.response?.data?.error || 'Failed to load payment accounts');
      setAccounts([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const filteredAccounts = useMemo(() => {
    let result = [...accounts];
    const q = (quickFilters.accountName || globalSearch || '').trim().toLowerCase();
    if (q) {
      result = result.filter(
        (a) =>
          a.accountName.toLowerCase().includes(q) ||
          a.accountNumber.toLowerCase().includes(q) ||
          (a.provider || '').toLowerCase().includes(q)
      );
    }
    if (filterRules.length > 0) {
      result = result.filter((a) =>
        filterRules.every((rule) => {
          const val = (rule.value || '').toLowerCase();
          if (!val) return true;
          const target =
            rule.field === 'Number'
              ? a.accountNumber.toLowerCase()
              : rule.field === 'Type'
              ? a.type.toLowerCase()
              : a.accountName.toLowerCase();
          return rule.operator === 'equals' ? target === val : target.includes(val);
        })
      );
    }
    result.sort((a, b) => {
      const av = sortField === 'Number' ? a.accountNumber : sortField === 'Type' ? a.type : a.accountName;
      const bv = sortField === 'Number' ? b.accountNumber : sortField === 'Type' ? b.type : b.accountName;
      return sortOrder === 'asc' ? av.localeCompare(bv) : bv.localeCompare(av);
    });
    return result;
  }, [accounts, quickFilters, globalSearch, filterRules, sortField, sortOrder]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deletePaymentAccount(deleteTarget.id);
      successToast('Account deleted');
      setDeleteTarget(null);
      loadData();
    } catch {
      errorToast('Cannot delete account (it may be linked to existing transactions)');
    } finally {
      setDeleting(false);
    }
  };

  const columns: ColumnDef<PaymentAccount>[] = [
    {
      key: 'accountName',
      title: 'Account Name',
      render: (_val, acc) => (
        <div className="flex items-center gap-2.5">
          <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
            acc.type === 'MOBILE_MONEY' ? 'bg-purple-50 text-purple-600' : 'bg-blue-50 text-blue-600'
          }`}>
            {acc.type === 'MOBILE_MONEY' ? <Smartphone className="w-4 h-4" /> : <Landmark className="w-4 h-4" />}
          </div>
          <div className="min-w-0">
            <div className="font-bold text-gray-900 flex items-center gap-1.5">
              <span className="truncate">{acc.accountName}</span>
              {acc.isDefault && (
                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-bold">
                  <Star className="w-2.5 h-2.5 fill-amber-500 text-amber-500" />
                  Default
                </span>
              )}
            </div>
            <div className="text-[11px] text-gray-500">{acc.provider || (acc.type === 'MOBILE_MONEY' ? 'Mobile Money' : 'Bank')}</div>
          </div>
        </div>
      ),
    },
    {
      key: 'type',
      title: 'Type',
      render: (_val, acc) => (
        <span className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
          acc.type === 'MOBILE_MONEY'
            ? 'bg-purple-50 text-purple-700 border border-purple-200'
            : 'bg-blue-50 text-blue-700 border border-blue-200'
        }`}>
          {acc.type === 'MOBILE_MONEY' ? 'Mobile Money' : 'Bank Account'}
        </span>
      ),
    },
    {
      key: 'accountNumber',
      title: 'Number / Phone',
      render: (_val, acc) => <span className="font-mono font-semibold text-gray-800">{acc.accountNumber}</span>,
    },
    {
      key: 'openingBalance',
      title: 'Opening Balance',
      align: 'right',
      render: (_val, acc) => <span className="font-mono font-bold text-gray-900">{format(acc.openingBalance || 0)}</span>,
    },
    {
      key: 'disabled',
      title: 'Status',
      render: (_val, acc) => (
        <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
          acc.disabled ? 'bg-gray-100 text-gray-500' : 'bg-emerald-50 text-emerald-700'
        }`}>
          {acc.disabled ? 'Disabled' : 'Active'}
        </span>
      ),
    },
    {
      key: 'actions',
      title: '',
      align: 'right',
      render: (_val, acc) => (
        <div className="inline-flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          <button
            onClick={() => navigate(`/master/payment-accounts/${acc.id}`)}
            className="p-1.5 text-gray-400 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg cursor-pointer"
            title="Edit"
          >
            <Edit3 className="w-4 h-4" />
          </button>
          <button
            onClick={() => setDeleteTarget(acc)}
            className="p-1.5 text-gray-400 hover:text-rose-700 hover:bg-rose-50 rounded-lg cursor-pointer"
            title="Delete"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <>
      <ERPListPageLayout
        title="Bank & Mobile Money"
        addNewLabel="Add Account"
        onAddNew={() => navigate('/master/payment-accounts/new')}
        data={filteredAccounts}
        columns={columns}
        loading={loading}
        onRowClick={(acc) => navigate(`/master/payment-accounts/${acc.id}`)}
        onRefresh={loadData}
        globalSearch={globalSearch}
        setGlobalSearch={setGlobalSearch}
        quickFilterFields={QUICK_FILTER_FIELDS}
        quickFilters={quickFilters}
        onQuickFilterChange={(k, v) => setQuickFilters((p) => ({ ...p, [k]: v }))}
        filterRuleFields={FILTER_RULE_FIELDS}
        filterRules={filterRules}
        setFilterRules={setFilterRules}
        hasActiveFilters={Boolean(globalSearch || quickFilters.accountName || filterRules.length > 0)}
        onClearAllFilters={() => {
          setGlobalSearch('');
          setQuickFilters({ accountName: '' });
          setFilterRules([]);
        }}
        sortField={sortField}
        setSortField={setSortField}
        sortOrder={sortOrder}
        setSortOrder={setSortOrder}
        sortOptions={['Account Name', 'Number', 'Type']}
        viewType={viewType}
        setViewType={setViewType}
      />

      <Dialog open={Boolean(deleteTarget)} onClose={() => !deleting && setDeleteTarget(null)}>
        <DialogTitle className="text-base font-bold">Delete Account</DialogTitle>
        <DialogContent className="text-sm text-gray-600">
          Are you sure you want to delete <strong>{deleteTarget?.accountName}</strong>?
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteTarget(null)} disabled={deleting}>Cancel</Button>
          <Button color="error" variant="contained" onClick={handleConfirmDelete} disabled={deleting}>
            {deleting ? 'Deleting...' : 'Delete'}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};
