import React, { useEffect, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import WithAuth from '../../components/WithAuth';
import { ModuleName, Permission } from '../../helper/constants';
import { ERPListPageLayout, type FilterRule, type QuickFilterField } from '../../components/ERPList';
import { type ColumnDef } from '../../components/CustomTable';
import {
  fetchExpenseMasterList,
  deleteExpenseMasterItem,
  type ExpenseMasterItem,
} from '../../services/api';
import { successToast, errorToast } from '../../helper/toast';
import { formatFullDateTime } from '../../helper/helper';
import { Edit3, Receipt, Trash2 } from 'lucide-react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
} from '@mui/material';

const QUICK_FILTER_FIELDS: QuickFilterField[] = [
  {
    key: 'description',
    placeholder: 'Expense Type',
    className:
      'w-48 bg-gray-100 focus:bg-white border border-transparent focus:border-gray-300 rounded-md px-3 py-1.5 text-sm outline-none',
  },
];

const FILTER_RULE_FIELDS = ['Expense Type'];

const ExpenseMasterListBase: React.FC = () => {
  const navigate = useNavigate();
  const [items, setItems] = useState<ExpenseMasterItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [globalSearch, setGlobalSearch] = useState('');
  const [sortField, setSortField] = useState('Expense Type');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [viewType, setViewType] = useState('List View');
  const [quickFilters, setQuickFilters] = useState({ description: '' });
  const [filterRules, setFilterRules] = useState<FilterRule[]>([]);

  // Delete Confirmation Modal
  const [deleteTarget, setDeleteTarget] = useState<ExpenseMasterItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const data = await fetchExpenseMasterList(globalSearch || undefined);
      setItems(Array.isArray(data) ? data : []);
    } catch (err: any) {
      console.error('Failed to load expense master:', err);
      errorToast(err?.response?.data?.error || 'Failed to load Expense Master');
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [globalSearch]);

  const filteredItems = useMemo(() => {
    return items
      .filter((item) => {
        if (quickFilters.description) {
          if (!item.description.toLowerCase().includes(quickFilters.description.toLowerCase())) {
            return false;
          }
        }
        for (const rule of filterRules) {
          if (!rule.value) continue;
          const val = rule.value.toLowerCase();
          const fVal = (item.description || '').toLowerCase();
          if (rule.operator === 'Equals' && fVal !== val) return false;
          if ((rule.operator === 'Contains' || rule.operator === 'Like') && !fVal.includes(val)) return false;
          if (rule.operator === 'Not Equals' && fVal === val) return false;
        }
        return true;
      })
      .sort((a, b) => {
        let comp = 0;
        if (sortField === 'Usage Count') {
          comp = (a.usageCount || 0) - (b.usageCount || 0);
        } else if (sortField === 'Created At') {
          comp = new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime();
        } else {
          comp = (a.description || '').localeCompare(b.description || '');
        }
        return sortOrder === 'asc' ? comp : -comp;
      });
  }, [items, quickFilters, filterRules, sortField, sortOrder]);

  const handleOpenAdd = () => {
    navigate('/master/expense-types/new');
  };

  const handleOpenEdit = (item: ExpenseMasterItem) => {
    navigate(`/master/expense-types/${item.id}`);
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteExpenseMasterItem(deleteTarget.id);
      successToast('Expense type deleted');
      setDeleteTarget(null);
      loadData();
    } catch (err: any) {
      errorToast(err?.response?.data?.error || 'Failed to delete expense type');
    } finally {
      setDeleting(false);
    }
  };

  const hasActiveFilters =
    !!globalSearch || !!quickFilters.description || filterRules.length > 0;

  const columns: ColumnDef<ExpenseMasterItem>[] = [
    {
      key: 'description',
      title: 'EXPENSE TYPE / DESCRIPTION',
      render: (_, row) => (
        <span className="inline-flex items-center gap-2 font-semibold text-gray-900">
          <span className="p-1.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200/80">
            <Receipt className="w-3.5 h-3.5" />
          </span>
          <span>{row.description}</span>
        </span>
      ),
    },
    {
      key: 'usageCount',
      title: 'EXPENSES LOGGED',
      width: '160px',
      align: 'center',
      render: (val) => (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-gray-100 text-gray-700 border border-gray-200">
          {Number(val || 0)}
        </span>
      ),
    },
    {
      key: 'createdAt',
      title: 'CREATED AT',
      width: '220px',
      render: (val) => (
        <span className="text-xs font-mono text-gray-600">
          {val ? formatFullDateTime(val) : '—'}
        </span>
      ),
    },
    {
      key: 'actions',
      title: '',
      width: '100px',
      render: (_, row) => (
        <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => handleOpenEdit(row)}
            className="p-1.5 text-gray-400 hover:text-emerald-700 hover:bg-emerald-50 rounded-md transition-colors cursor-pointer"
            title="Edit"
          >
            <Edit3 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setDeleteTarget(row)}
            className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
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
        title="Expense Master"
        data={filteredItems}
        columns={columns}
        loading={loading}
        selectable={false}
        onRowClick={(row) => handleOpenEdit(row)}
        onAddNew={handleOpenAdd}
        addNewLabel="Add Expense Type"
        searchPlaceholder="Search Expense Types..."
        globalSearch={globalSearch}
        setGlobalSearch={setGlobalSearch}
        quickFilterFields={QUICK_FILTER_FIELDS}
        quickFilters={quickFilters}
        onQuickFilterChange={(k, v) => setQuickFilters((prev) => ({ ...prev, [k]: v }))}
        filterRuleFields={FILTER_RULE_FIELDS}
        filterRules={filterRules}
        setFilterRules={setFilterRules}
        hasActiveFilters={hasActiveFilters}
        onClearAllFilters={() => {
          setGlobalSearch('');
          setQuickFilters({ description: '' });
          setFilterRules([]);
        }}
        sortField={sortField}
        setSortField={setSortField}
        sortOrder={sortOrder}
        setSortOrder={setSortOrder}
        sortOptions={['Expense Type', 'Usage Count', 'Created At']}
        viewType={viewType}
        setViewType={setViewType}
        onRefresh={loadData}
      />

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        slotProps={{
          paper: {
            sx: { borderRadius: '16px', p: 1, maxWidth: '420px', width: '100%' },
          },
        }}
      >
        <DialogTitle sx={{ fontWeight: 700, fontSize: '1.1rem' }}>
          Delete Expense Type
        </DialogTitle>
        <DialogContent>
          <p className="text-sm text-gray-600">
            Are you sure you want to remove <strong>{deleteTarget?.description}</strong> from Expense Master? Existing expense entries will not be deleted.
          </p>
        </DialogContent>
        <DialogActions sx={{ pb: 2, px: 3 }}>
          <Button
            onClick={() => setDeleteTarget(null)}
            variant="outlined"
            color="inherit"
            disabled={deleting}
            sx={{ borderRadius: '10px', textTransform: 'none' }}
          >
            Cancel
          </Button>
          <Button
            onClick={handleDeleteConfirm}
            variant="contained"
            color="error"
            disabled={deleting}
            sx={{ borderRadius: '10px', textTransform: 'none' }}
          >
            {deleting ? 'Deleting...' : 'Delete'}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};

export const ExpenseMasterList = WithAuth(ExpenseMasterListBase, ModuleName.EXPENSES, Permission.LIST);
export default ExpenseMasterList;
