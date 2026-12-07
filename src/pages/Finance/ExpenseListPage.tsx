import React, { useEffect, useState, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ERPListPageLayout, type QuickFilterField, type FilterRule } from '../../components/ERPList';
import { type ColumnDef } from '../../components/CustomTable';
import { 
  fetchExpenses, 
  deleteExpense, 
  fetchCompanies,
  type Expense,
  type Company
} from '../../services/api';
import { useCurrency } from '../../helper/currency';
import { successToast, errorToast } from '../../helper/toast';
import { 
  Trash2, 
  Calendar,
  Wallet,
  TrendingUp,
  Receipt,
  Building2,
  ExternalLink,
  Truck,
  Users,
  Smartphone,
  CreditCard
} from 'lucide-react';
import { 
  Dialog, 
  DialogTitle, 
  DialogContent, 
  DialogActions, 
  Button,
  Skeleton
} from '@mui/material';
import { motion, AnimatePresence } from 'framer-motion';
import { AnimatedNumber } from '../../components/motion/AnimatedNumber';
import WithAuth from '../../components/WithAuth';
import { ModuleName, Permission } from '../../helper/constants';
import { formatFullDateTime } from '../../helper/helper';

const QUICK_FILTER_FIELDS: QuickFilterField[] = [
  { key: 'description', placeholder: 'Description', className: 'w-40 bg-gray-100 focus:bg-white border border-transparent focus:border-gray-300 rounded-md px-3 py-1.5 text-sm outline-none' },
  { key: 'startDate', placeholder: 'Start Date', label: 'Start Date', type: 'date' },
  { key: 'endDate', placeholder: 'To Date', label: 'To Date', type: 'date' },
  { key: 'notes', placeholder: 'Notes / Remarks', className: 'w-40 bg-gray-100 focus:bg-white border border-transparent focus:border-gray-300 rounded-md px-3 py-1.5 text-sm outline-none' },
];

const FILTER_RULE_FIELDS = ['Description', 'Date', 'Notes', 'Amount'];

const ExpenseListPageBase: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { format, symbol } = useCurrency();

  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedCompany, setSelectedCompany] = useState<string>('ALL');
  const [companies, setCompanies] = useState<Company[]>([]);

  // Global & Toolbar Filter States
  const [globalSearch, setGlobalSearch] = useState('');
  const [assignedToFilter, setAssignedToFilter] = useState('');
  const [createdByFilter, setCreatedByFilter] = useState('');
  const [tagFilter, setTagFilter] = useState('');
  const [showTags, setShowTags] = useState(false);
  const [viewType, setViewType] = useState('List View');
  const [sortField, setSortField] = useState('Date');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  // Quick Filters
  const [quickFilters, setQuickFilters] = useState({
    description: searchParams.get('description') || '',
    startDate: searchParams.get('startDate') || '',
    endDate: searchParams.get('endDate') || '',
    notes: '',
  });

  // Filter Rules
  const [filterRules, setFilterRules] = useState<FilterRule[]>([]);

  // Delete State
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    fetchCompanies().then(comps => setCompanies(Array.isArray(comps) ? comps : [])).catch(() => {});
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const data = await fetchExpenses(
        globalSearch, 
        quickFilters.startDate, 
        quickFilters.endDate,
        selectedCompany !== 'ALL' ? selectedCompany : undefined
      );
      setExpenses(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Failed to fetch expenses:', err);
      errorToast('Failed to load expenses');
      setExpenses([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [globalSearch, quickFilters.startDate, quickFilters.endDate, selectedCompany]);

  const handleQuickFilterChange = (key: string, value: string) => {
    setQuickFilters(prev => ({ ...prev, [key]: value }));
  };

  const handleClearAllFilters = () => {
    setGlobalSearch('');
    setSelectedCompany('ALL');
    setAssignedToFilter('');
    setCreatedByFilter('');
    setTagFilter('');
    setQuickFilters({ description: '', startDate: '', endDate: '', notes: '' });
    setFilterRules([]);
  };

  const hasActiveFilters =
    !!globalSearch ||
    selectedCompany !== 'ALL' ||
    !!assignedToFilter ||
    !!createdByFilter ||
    !!tagFilter ||
    filterRules.length > 0 ||
    Object.values(quickFilters).some(v => !!v);

  const filteredExpenses = useMemo(() => {
    return expenses.filter(exp => {
      // Quick Filters
      if (quickFilters.description) {
        const qDesc = quickFilters.description.toLowerCase();
        if (!(exp.description || '').toLowerCase().includes(qDesc)) return false;
      }
      if (quickFilters.startDate) {
        const expDate = exp.date ? new Date(exp.date).toISOString().split('T')[0] : '';
        if (expDate && expDate < quickFilters.startDate) return false;
      }
      if (quickFilters.endDate) {
        const expDate = exp.date ? new Date(exp.date).toISOString().split('T')[0] : '';
        if (expDate && expDate > quickFilters.endDate) return false;
      }
      if (quickFilters.notes) {
        const qNotes = quickFilters.notes.toLowerCase();
        if (!(exp.notes || '').toLowerCase().includes(qNotes)) return false;
      }

      // Filter Rules
      for (const rule of filterRules) {
        if (!rule.value) continue;
        let fieldValue = '';
        if (rule.field === 'Description') fieldValue = exp.description || '';
        else if (rule.field === 'Date') fieldValue = exp.date ? new Date(exp.date).toISOString().split('T')[0] : '';
        else if (rule.field === 'Notes') fieldValue = exp.notes || '';
        else if (rule.field === 'Amount') fieldValue = String(exp.amount || '');

        const val = rule.value.toLowerCase();
        const fVal = fieldValue.toLowerCase();

        if (rule.operator === 'Equals' && fVal !== val) return false;
        if ((rule.operator === 'Contains' || rule.operator === 'Like') && !fVal.includes(val)) return false;
        if (rule.operator === 'Not Equals' && fVal === val) return false;
      }

      return true;
    }).sort((a, b) => {
      let comp = 0;
      if (sortField === 'Date') {
        comp = new Date(a.date).getTime() - new Date(b.date).getTime();
      } else if (sortField === 'Amount') {
        comp = Number(a.amount) - Number(b.amount);
      } else if (sortField === 'Description') {
        comp = (a.description || '').localeCompare(b.description || '');
      } else if (sortField === 'Last Updated') {
        comp = new Date(a.updatedAt || a.date).getTime() - new Date(b.updatedAt || b.date).getTime();
      }
      return sortOrder === 'asc' ? comp : -comp;
    });
  }, [expenses, quickFilters, filterRules, sortField, sortOrder]);

  // Summary Metrics (excluding cancelled auto-entries)
  const totalAmount = useMemo(() => {
    return filteredExpenses
      .filter(exp => !(exp.description || '').includes('[CANCELLED]'))
      .reduce((acc, curr) => acc + Number(curr.amount || 0), 0);
  }, [filteredExpenses]);

  const todayAmount = useMemo(() => {
    const todayStr = new Date().toISOString().split('T')[0];
    return filteredExpenses
      .filter(exp => {
        if ((exp.description || '').includes('[CANCELLED]')) return false;
        try {
          return new Date(exp.date).toISOString().split('T')[0] === todayStr;
        } catch {
          return false;
        }
      })
      .reduce((acc, curr) => acc + Number(curr.amount || 0), 0);
  }, [filteredExpenses]);

  const handleDeleteConfirm = async () => {
    if (!deleteId) return;
    setIsDeleting(true);
    try {
      await deleteExpense(deleteId);
      successToast('Expense deleted successfully');
      setDeleteId(null);
      loadData();
    } catch (err) {
      console.error('Failed to delete expense:', err);
      errorToast('Failed to delete expense');
    } finally {
      setIsDeleting(false);
    }
  };

  const columns: ColumnDef<Expense>[] = [
    {
      key: 'date',
      title: 'DATE',
      width: '140px',
      render: (_, row: Expense) => {
        let displayDate = '—';
        try {
          displayDate = new Date(row.date).toLocaleDateString('en-GB', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
          });
        } catch {
          displayDate = String(row.date);
        }
        return (
          <div className="flex items-center gap-2 font-semibold text-primary-600 hover:text-primary-800 hover:underline cursor-pointer">
            <Calendar className="w-4 h-4 text-gray-400 shrink-0" />
            <span>{displayDate}</span>
          </div>
        );
      },
    },
    {
      key: 'description',
      title: 'DESCRIPTION',
      render: (_, row: Expense) => {
        const descUpper = (row.description || '').toUpperCase();
        const isShipping = descUpper.includes('SHIPPING') || descUpper.includes('TRANSPORT');
        const isLabor = descUpper.includes('LABOR') || descUpper.includes('OFFLOADING');
        const isBankCharge = descUpper.includes('BANK TRANSFER CHARGE') || descUpper.includes('BANK CHARGE');
        const isMobileMoneyCharge = descUpper.includes('MOBILE MONEY CHARGE') || descUpper.includes('MOMO CHARGE');

        return (
          <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold border ${
            isShipping 
              ? 'bg-cyan-50 text-cyan-800 border-cyan-200' 
              : isLabor 
                ? 'bg-amber-50 text-amber-800 border-amber-200' 
                : isBankCharge
                  ? 'bg-blue-50 text-blue-800 border-blue-200'
                  : isMobileMoneyCharge
                    ? 'bg-purple-50 text-purple-800 border-purple-200'
                    : 'bg-gray-100 text-gray-800 border-gray-200'
          }`}>
            {isShipping && <Truck className="w-3.5 h-3.5 text-cyan-600" />}
            {isLabor && <Users className="w-3.5 h-3.5 text-amber-600" />}
            {isBankCharge && <CreditCard className="w-3.5 h-3.5 text-blue-600" />}
            {isMobileMoneyCharge && <Smartphone className="w-3.5 h-3.5 text-purple-600" />}
            <span>{row.description}</span>
          </span>
        );
      },
    },
    {
      key: 'reference',
      title: 'REFERENCE / INVOICE',
      width: '210px',
      render: (_, row: Expense) => {
        const rawNotes = row.notes || '';
        const tagMatch = rawNotes.match(/\[INV_REF:([^\]]+)\]/);
        const payMatch = rawNotes.match(/\[PAY_REF:([^\]]+)\]/);
        const invNo = tagMatch ? tagMatch[1] : (rawNotes.match(/INV-\d{4}-[SP]\d+/i)?.[0] || null);
        if (!invNo) {
          if (payMatch) {
            return (
              <span
                onClick={(e) => {
                  e.stopPropagation();
                  navigate('/finance/cash-book');
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold border bg-blue-50 hover:bg-blue-100 text-blue-800 border-blue-200 cursor-pointer transition-all"
                title="View in Cash Book & Payments"
              >
                <Wallet className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                <span>Payment / Cash Book</span>
                <ExternalLink className="w-3 h-3 text-gray-400 ml-0.5" />
              </span>
            );
          }
          return <span className="text-gray-400 text-xs italic">—</span>;
        }

        const isSales = invNo.includes('-S') || rawNotes.toLowerCase().includes('sales invoice');
        const isPurchase = invNo.includes('-P') || rawNotes.toLowerCase().includes('purchase invoice');
        const targetPath = isSales ? `/invoices/sales?search=${invNo}` : `/invoices/purchase?search=${invNo}`;

        return (
          <span
            onClick={(e) => {
              e.stopPropagation();
              navigate(targetPath);
            }}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold border cursor-pointer transition-all ${
              isSales 
                ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200 hover:border-emerald-300' 
                : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border-indigo-200 hover:border-indigo-300'
            }`}
            title={`Click to view ${isSales ? 'Sales' : 'Purchase'} Invoice ${invNo}`}
          >
            <Receipt className={`w-3.5 h-3.5 shrink-0 ${isSales ? 'text-emerald-600' : 'text-indigo-600'}`} />
            <span className="font-mono tracking-tight">{invNo}</span>
            <span className={`text-[10px] font-semibold uppercase px-1 py-0.2 rounded ${
              isSales ? 'bg-emerald-200/60 text-emerald-900' : 'bg-indigo-200/60 text-indigo-900'
            }`}>
              {isSales ? 'Sale' : 'Purchase'}
            </span>
            <ExternalLink className="w-3 h-3 text-gray-400 ml-0.5" />
          </span>
        );
      },
    },
    {
      key: 'company',
      title: 'COMPANY',
      width: '150px',
      render: (_, row: Expense) => {
        const companyName = (row as any).company?.name || (row as any).companyName;
        const companyCode = (row as any).company?.code || (row as any).companyCode;
        return (
          <span 
            onClick={(e) => {
              e.stopPropagation();
              if (row.companyId) setSelectedCompany(row.companyId);
            }}
            className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100 cursor-pointer transition-colors"
            title="Filter by this company"
          >
            <Building2 className="w-3 h-3 text-emerald-600" />
            {companyCode ? `${companyCode} - ` : ''}{companyName || 'General'}
          </span>
        );
      },
    },
    {
      key: 'amount',
      title: 'AMOUNT',
      align: 'right',
      width: '160px',
      render: (_, row: Expense) => (
        <span className="font-bold text-gray-900">
          {format(row.amount)}
        </span>
      ),
    },
    {
      key: 'notes',
      title: 'NOTES / REMARKS',
      render: (_, row: Expense) => {
        const cleanNotes = (row.notes || '')
          .replace(/\[INV_REF:[^\]]+\]\s*/g, '')
          .replace(/\[PAY_REF:[^\]]+\]\s*/g, '')
          .trim();
        return (
          <span className="text-gray-600 text-sm italic">
            {cleanNotes || '—'}
          </span>
        );
      },
    },
    {
      key: 'updatedAt',
      title: 'Updated At',
      width: '240px',
      render: (_, row: Expense) => (
        <span className="text-xs font-mono font-medium text-gray-700">
          {formatFullDateTime(row.updatedAt || row.createdAt || row.date)}
        </span>
      ),
    },
    {
      key: 'actions',
      title: '',
      width: '50px',
      render: (_, row: Expense) => (
        <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          <button 
            onClick={() => setDeleteId(row.id)}
            className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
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
        title="Expenses"
        data={filteredExpenses}
        columns={columns}
        loading={loading}
        onFetchAllRecords={async () => {
          const res = await fetchExpenses();
          return Array.isArray(res) ? res : [];
        }}
        selectable={false}
        onRowClick={(row: Expense) => {
          const rawNotes = row.notes || '';
          const tagMatch = rawNotes.match(/\[INV_REF:([^\]]+)\]/);
          const invNo = tagMatch ? tagMatch[1] : (rawNotes.match(/INV-\d{4}-[SP]\d+/i)?.[0] || null);
          if (invNo) {
            // DO NOT open expense detail if there is reference cost - navigate directly to the invoice
            const isSales = invNo.includes('-S') || rawNotes.toLowerCase().includes('sales invoice');
            navigate(isSales ? `/invoices/sales?search=${invNo}` : `/invoices/purchase?search=${invNo}`);
            return;
          }
          navigate(`/expenses/${row.id}`);
        }}
        onAddNew={() => navigate('/expenses/new')}
        addNewLabel="Add Expense"
        searchPlaceholder="Search Expenses..."
        globalSearch={globalSearch}
        setGlobalSearch={setGlobalSearch}
        quickFilterFields={QUICK_FILTER_FIELDS}
        quickFilters={quickFilters}
        onQuickFilterChange={handleQuickFilterChange}
        filterRuleFields={FILTER_RULE_FIELDS}
        filterRules={filterRules}
        setFilterRules={setFilterRules}
        hasActiveFilters={hasActiveFilters}
        onClearAllFilters={handleClearAllFilters}
        sortField={sortField}
        setSortField={setSortField}
        sortOrder={sortOrder}
        setSortOrder={setSortOrder}
        sortOptions={['Date', 'Amount', 'Description', 'Last Updated']}
        viewType={viewType}
        setViewType={setViewType}
        assignedToFilter={assignedToFilter}
        setAssignedToFilter={setAssignedToFilter}
        createdByFilter={createdByFilter}
        setCreatedByFilter={setCreatedByFilter}
        tagFilter={tagFilter}
        setTagFilter={setTagFilter}
        showTags={showTags}
        setShowTags={setShowTags}
        onRefresh={loadData}
        customSidebarItems={
          <div className="space-y-4 pt-3">
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">Company Filter</label>
              <select
                value={selectedCompany}
                onChange={(e) => setSelectedCompany(e.target.value)}
                className="w-full text-xs rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 font-medium"
              >
                <option value="ALL">🏢 All Companies</option>
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code ? `[${c.code}] ` : ''}{c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        }
        topContent={
          <AnimatePresence mode="wait">
            {loading ? (
              <motion.div
                key="exp-kpi-skeleton"
                initial={{ opacity: 0.4 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16 }}
                className="grid grid-cols-1 sm:grid-cols-3 gap-4 pb-1"
              >
                {[0, 1, 2].map((i) => (
                  <div key={i} className="bg-white p-4.5 rounded-2xl border border-gray-200/80 shadow-2xs flex items-center gap-4">
                    <Skeleton variant="rounded" width={44} height={44} animation="wave" sx={{ borderRadius: '12px', flexShrink: 0 }} />
                    <div className="flex-1 space-y-1.5">
                      <Skeleton variant="text" width="45%" height={14} animation="wave" />
                      <Skeleton variant="rounded" width="70%" height={28} animation="wave" sx={{ borderRadius: '6px' }} />
                    </div>
                  </div>
                ))}
              </motion.div>
            ) : (
              <motion.div
                key="exp-kpi-loaded"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.2 }}
                className="grid grid-cols-1 sm:grid-cols-3 gap-4 pb-1"
              >
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.24, delay: 0 }}
                  whileHover={{ y: -2, transition: { duration: 0.15 } }}
                  className="bg-white p-4.5 rounded-2xl border border-gray-200/80 shadow-2xs flex items-center gap-4 transition-shadow hover:shadow-sm"
                >
                  <div className="w-11 h-11 bg-primary-50 text-primary border border-primary-100/60 rounded-xl flex items-center justify-center font-bold text-xl shrink-0">
                    {symbol}
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">Total Expenses</p>
                    <h3 className="text-xl sm:text-2xl font-bold text-gray-900 mt-0.5 tracking-tight truncate">
                      <AnimatedNumber value={totalAmount} formatFn={format} duration={0.75} className="font-bold" />
                    </h3>
                  </div>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.24, delay: 0.05 }}
                  whileHover={{ y: -2, transition: { duration: 0.15 } }}
                  className="bg-white p-4.5 rounded-2xl border border-gray-200/80 shadow-2xs flex items-center gap-4 transition-shadow hover:shadow-sm"
                >
                  <div className="w-11 h-11 bg-emerald-50 text-emerald-600 border border-emerald-100/60 rounded-xl flex items-center justify-center shrink-0">
                    <TrendingUp className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">Today's Expenses</p>
                    <h3 className="text-xl sm:text-2xl font-bold text-gray-900 mt-0.5 tracking-tight truncate">
                      <AnimatedNumber value={todayAmount} formatFn={format} duration={0.75} className="font-bold" />
                    </h3>
                  </div>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.24, delay: 0.1 }}
                  whileHover={{ y: -2, transition: { duration: 0.15 } }}
                  className="bg-white p-4.5 rounded-2xl border border-gray-200/80 shadow-2xs flex items-center gap-4 transition-shadow hover:shadow-sm"
                >
                  <div className="w-11 h-11 bg-purple-50 text-purple-600 border border-purple-100/60 rounded-xl flex items-center justify-center shrink-0">
                    <Receipt className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">Total Records</p>
                    <h3 className="text-xl sm:text-2xl font-bold text-gray-900 mt-0.5 tracking-tight truncate">
                      <AnimatedNumber value={filteredExpenses.length} duration={0.6} className="font-bold" />
                    </h3>
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
        }
      />

      {/* Delete Confirmation Modal */}
      <Dialog
        open={Boolean(deleteId)}
        onClose={() => setDeleteId(null)}
        slotProps={{
          paper: {
            sx: { borderRadius: '16px', p: 1, maxWidth: '420px', width: '100%' }
          }
        }}
      >
        <DialogTitle sx={{ fontWeight: 700, fontSize: '1.15rem' }}>
          Delete Expense
        </DialogTitle>
        <DialogContent>
          <p className="text-sm text-gray-600">
            Are you sure you want to delete this expense record? This action cannot be undone.
          </p>
        </DialogContent>
        <DialogActions sx={{ pb: 2, px: 3 }}>
          <Button
            onClick={() => setDeleteId(null)}
            variant="outlined"
            color="inherit"
            sx={{ borderRadius: '10px', textTransform: 'none' }}
          >
            Cancel
          </Button>
          <Button
            onClick={handleDeleteConfirm}
            variant="contained"
            color="error"
            disabled={isDeleting}
            sx={{ borderRadius: '10px', textTransform: 'none' }}
          >
            {isDeleting ? 'Deleting...' : 'Delete'}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};

export const ExpenseListPage = WithAuth(ExpenseListPageBase, ModuleName.EXPENSES, Permission.LIST);
export default ExpenseListPage;
