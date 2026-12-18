import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Formik, Form } from 'formik';
import * as Yup from 'yup';
import { ERPFormHeader, ERPFormPageLayout, ERPFormSidebar, type SidebarAttachmentItem } from '../../components/ERPForm';
import { FormCommentsAndActivity, triggerActivityRefresh } from '../../components/FormCommentsAndActivity';
import { useSelector } from 'react-redux';
import { 
  fetchExpenseById, 
  createExpense, 
  updateExpense, 
  deleteExpense,
  fetchExpenseDescriptions,
  createExpenseDescription,
  fetchCompanies,
  fetchPaymentAccounts,
  type PaymentAccount,
  uploadFile,
  type Expense,
  type ExpenseDescriptionOption,
  type Company
} from '../../services/api';
import { successToast, errorToast } from '../../helper/toast';
import { useCurrency } from '../../helper/currency';
import { TextFieldComponent, ReusableAutocomplete, SelectOutlinedField } from '../../components/input/index';
import { 
  Receipt, 
  Trash2, 
  Calendar,
  Wallet,
  FileText,
  Building2
} from 'lucide-react';
import { 
  Dialog, 
  DialogTitle, 
  DialogContent, 
  DialogActions, 
  Button 
} from '@mui/material';
import WithAuth from '../../components/WithAuth';
import { ModuleName, Permission } from '../../helper/constants';

const expenseValidationSchema = Yup.object().shape({
  date: Yup.string().required('Date is required'),
  description: Yup.string().trim().required('Description is required'),
  amount: Yup.number()
    .typeError('Amount must be a number')
    .positive('Amount must be greater than zero')
    .required('Amount is required'),
  notes: Yup.string().nullable(),
});

const ExpenseFormPageBase: React.FC = () => {
  const { user } = useSelector((state: any) => state.base);
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { format, symbol } = useCurrency();

  const isEditMode = Boolean(id && id !== 'new');

  const [loading, setLoading] = useState(isEditMode);
  const [descriptions, setDescriptions] = useState<ExpenseDescriptionOption[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [paymentAccounts, setPaymentAccounts] = useState<PaymentAccount[]>([]);

  useEffect(() => {
    fetchPaymentAccounts({ activeOnly: true }).then(setPaymentAccounts).catch(() => {});
  }, []);
  const [tags, setTags] = useState<string[]>(['EXPENSE', 'FINANCE']);
  const [attachments, setAttachments] = useState<SidebarAttachmentItem[]>([]);
  const [selectedImageFile, setSelectedImageFile] = useState<File | null>(null);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const formikRef = useRef<any>(null);

  const [initialValues, setInitialValues] = useState<{
    id?: string;
    date: string;
    description: string;
    amount: number | string;
    paymentType: string;
    notes: string;
    companyId: string;
    imageUrl: string;
    createdAt?: string;
    updatedAt?: string;
  }>({
    date: new Date().toISOString().split('T')[0],
    description: '',
    amount: '',
    paymentType: 'CASH',
    notes: '',
    companyId: '',
    imageUrl: '',
  });

  useEffect(() => {
    loadDescriptions();
    fetchCompanies().then(comps => {
      const compList = Array.isArray(comps) ? comps : [];
      setCompanies(compList);
      if (!isEditMode) {
        const def = compList.find(c => c.isDefault) || compList[0];
        if (def) {
          setInitialValues(prev => ({ ...prev, companyId: def.id }));
        }
      }
    }).catch(() => {});

    if (isEditMode && id) {
      loadExpense(id);
    }
  }, [id, isEditMode]);

  const loadDescriptions = async () => {
    try {
      const data = await fetchExpenseDescriptions();
      setDescriptions(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Failed to load expense descriptions:', err);
      setDescriptions([]);
    }
  };

  const loadExpense = async (expId: string) => {
    setLoading(true);
    try {
      const data = await fetchExpenseById(expId);
      if (data) {
        // If this expense is linked to an invoice reference, don't open detail - redirect to the invoice
        const rawNotes = data.notes || '';
        const tagMatch = rawNotes.match(/\[INV_REF:([^\]]+)\]/);
        const invNo = tagMatch ? tagMatch[1] : (rawNotes.match(/INV-\d{4}-[SP]\d+/i)?.[0] || null);

        if (invNo) {
          const isSales = invNo.includes('-S') || rawNotes.toLowerCase().includes('sales invoice');
          navigate(isSales ? `/invoices/sales?search=${invNo}` : `/invoices/purchase?search=${invNo}`, { replace: true });
          return;
        }

        let dateStr = new Date().toISOString().split('T')[0];
        if (data.date) {
          try {
            dateStr = new Date(data.date).toISOString().split('T')[0];
          } catch {
            dateStr = String(data.date).slice(0, 10);
          }
        }

        setInitialValues({
          id: data.id,
          date: dateStr,
          description: data.description || '',
          amount: Number(data.amount || 0),
          paymentType: (data as any).paymentType || 'CASH',
          notes: data.notes || '',
          companyId: data.companyId || '',
          imageUrl: data.imageUrl || '',
          createdAt: data.createdAt,
          updatedAt: data.updatedAt,
        });
        if (data.tags) {
          setTags(data.tags.split(',').map((t: string) => t.trim()).filter(Boolean));
        }
        if (Array.isArray(data.attachments)) {
          setAttachments(data.attachments);
        }
      }
    } catch (err) {
      console.error('Failed to load expense details:', err);
      errorToast('Failed to load expense details');
    } finally {
      setLoading(false);
    }
  };

  const getInitials = (text?: string) => {
    const clean = (text || '').trim();
    if (!clean) return 'EX';
    const parts = clean.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return clean.slice(0, 2).toUpperCase();
  };

  const handleSubmit = async (values: any, { setSubmitting, resetForm }: any) => {
    try {
      setSubmitting(true);

      let finalImageUrl = values.imageUrl || null;
      if (selectedImageFile) {
        setUploadingMedia(true);
        try {
          const uploadRes = await uploadFile(selectedImageFile);
          finalImageUrl = uploadRes.url;
        } finally {
          setUploadingMedia(false);
        }
      }

      const finalAttachments: { name: string; url: string }[] = [];
      for (const att of attachments) {
        if (att.isNewFile && att.file) {
          const uploadRes = await uploadFile(att.file);
          finalAttachments.push({ name: att.name, url: uploadRes.url });
        } else {
          finalAttachments.push({ name: att.name, url: att.url });
        }
      }

      const payload = {
        date: values.date,
        description: values.description.trim(),
        amount: Number(values.amount),
        paymentType: values.paymentType || 'CASH',
        notes: values.notes ? values.notes.trim() : null,
        companyId: values.companyId || null,
        imageUrl: finalImageUrl,
        attachments: finalAttachments,
        tags: tags.join(','),
      };

      if (isEditMode && id) {
        const updated = await updateExpense(id, payload);
        const newVals = {
          ...values,
          ...(updated || {}),
          date: values.date,
          amount: Number(updated?.amount ?? values.amount),
          imageUrl: updated?.imageUrl ?? (finalImageUrl || ''),
        };
        setSelectedImageFile(null);
        setAttachments(finalAttachments);
        setInitialValues(newVals);
        resetForm({ values: newVals });
        triggerActivityRefresh('Expense', id);
        successToast('Expense updated successfully');
      } else {
        const created = await createExpense(payload);
        successToast('Expense created successfully');
        if (created?.id) {
          triggerActivityRefresh('Expense', created.id);
          navigate(`/expenses/${created.id}`);
        } else {
          navigate('/expenses');
        }
      }
    } catch (err: any) {
      console.error('Save expense error:', err);
      errorToast(err?.response?.data?.error || 'Failed to save expense');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!id || id === 'new') return;
    setIsDeleting(true);
    try {
      await deleteExpense(id);
      successToast('Expense deleted successfully');
      navigate('/expenses');
    } catch (err) {
      console.error('Failed to delete expense:', err);
      errorToast('Failed to delete expense');
    } finally {
      setIsDeleting(false);
      setShowDeleteDialog(false);
    }
  };

  const pageTitle = isEditMode
    ? initialValues.description 
      ? `${initialValues.description} (${format(Number(initialValues.amount || 0))})`
      : 'Edit Expense'
    : 'New Expense';

  return (
    <Formik
      innerRef={formikRef}
      enableReinitialize
      initialValues={initialValues}
      validationSchema={expenseValidationSchema}
      onSubmit={handleSubmit}
    >
      {({ values, errors, touched, setFieldValue, isSubmitting, dirty }) => (
        <Form>
          <ERPFormPageLayout
            loading={loading}
            recordCode={isEditMode ? (initialValues.id || id) : 'New Expense'}
            header={
              <ERPFormHeader
                title={pageTitle}
                onBack={() => navigate('/expenses')}
                backTitle="Expenses"
                statusBadge={{
                  label: isEditMode ? 'Saved' : 'Not Saved',
                  variant: isEditMode ? 'success' : 'draft',
                }}
                onSave={async () => {
                  if (formikRef.current) {
                    const errs = await formikRef.current.validateForm();
                    if (errs && Object.keys(errs).length > 0) {
                      Object.keys(errs).forEach((key: string) => formikRef.current?.setFieldTouched(key, true, false));
                      const firstErrKey = Object.keys(errs)[0];
                      const firstErrMsg = (errs as any)[firstErrKey];
                      errorToast(typeof firstErrMsg === 'string' ? `Cannot save: ${firstErrMsg}` : 'Please fix the errors in the form');
                      return;
                    }
                    formikRef.current.handleSubmit();
                  }
                }}
                isSubmitting={isSubmitting}
                dirty={dirty}
                saveLabel="Save Expense"
                moreMenuItems={
                  isEditMode
                    ? [
                        {
                          label: 'Delete Expense',
                          onClick: () => setShowDeleteDialog(true),
                          danger: true,
                          icon: <Trash2 className="w-4 h-4 text-red-600" />,
                        },
                      ]
                    : []
                }
              />
            }
            sidebar={
              <ERPFormSidebar
                imageUrl={values.imageUrl}
                imageAlt={values.description || 'Expense Receipt'}
                initials={getInitials(values.description)}
                uploadingImage={uploadingMedia}
                onImageSelect={(file, previewUrl) => {
                  setSelectedImageFile(file);
                  setFieldValue('imageUrl', previewUrl);
                }}
                onImageRemove={() => {
                  setSelectedImageFile(null);
                  setFieldValue('imageUrl', '');
                }}
                attachments={attachments}
                onAddAttachment={(att) => setAttachments((prev) => [...prev, att])}
                onRemoveAttachment={(idx) => setAttachments((prev) => prev.filter((_, i) => i !== idx))}
                tags={tags}
                onAddTag={(newTag) => {
                  if (!tags.includes(newTag)) setTags([...tags, newTag]);
                }}
                onRemoveTag={(tagToRemove) => setTags((prev) => prev.filter((t) => t !== tagToRemove))}
                shareSuccessMessage="Expense link copied"
                extraMeta={
                  <div className="space-y-2 border-t border-gray-100 pt-3">
                    <div className="flex items-center justify-between">
                      <span className="text-gray-400 font-medium">Logged By</span>
                      <span className="font-semibold text-gray-800">
                        {user?.name || user?.username || 'Administrator'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-gray-400 font-medium">Currency</span>
                      <span className="font-semibold text-gray-800">{symbol} (Base)</span>
                    </div>
                  </div>
                }
              />
            }
          >
            {/* MAIN DETAILS FORM CARD */}
            <div className="bg-white border border-gray-200/90 rounded-2xl p-6 sm:p-8 space-y-6 shadow-2xs">
              <div className="flex items-center justify-between border-b border-gray-100 pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-primary-50 border border-primary-200 flex items-center justify-center text-primary font-bold">
                    <Receipt className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-gray-900 tracking-tight">
                      Expense Details
                    </h2>
                    <p className="text-xs text-gray-500">
                      Enter date, category description, and amount spent
                    </p>
                  </div>
                </div>
              </div>

              {/* Form Fields Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Operating Company */}
                <div>
                  <SelectOutlinedField
                    name="companyId"
                    label="Operating Company"
                    options={[
                      { label: '🏢 None / General', value: '' },
                      ...companies.map((c) => ({
                        label: `${c.code ? `[${c.code}] ` : ''}${c.name}${c.isDefault ? ' ★ (Default)' : ''}`,
                        value: c.id,
                      })),
                    ]}
                    onChange={(newVal) => setFieldValue('companyId', newVal)}
                  />
                </div>

                {/* Payment Method / Type */}
                <div>
                  <SelectOutlinedField
                    name="paymentType"
                    label="Payment Type"
                    options={[
                      { label: 'Cash Settlement', value: 'CASH' },
                      { label: 'Bank Transfer / Cheque', value: 'BANK' },
                      { label: 'Airtel / MTN Mobile Money', value: 'MOBILE_MONEY' },
                    ]}
                    onChange={(newVal) => {
                      setFieldValue('paymentType', newVal);
                      if (newVal === 'BANK' || newVal === 'MOBILE_MONEY') {
                        const def = paymentAccounts.find((a) => a.type === newVal && a.isDefault) || paymentAccounts.find((a) => a.type === newVal);
                        setFieldValue('paymentAccountId', def ? def.id : '');
                      } else {
                        setFieldValue('paymentAccountId', '');
                      }
                    }}
                  />
                  <p className="mt-1 text-[10px] text-gray-500 leading-tight">
                    {values.paymentType === 'MOBILE_MONEY'
                      ? 'Deducted from Airtel / Mobile Money balance in Cash Book.'
                      : values.paymentType === 'BANK'
                        ? 'Deducted from Bank balance in Cash Book.'
                        : 'Deducted from Cash at Store in Cash Book.'}
                  </p>
                </div>

                {(values.paymentType === 'BANK' || values.paymentType === 'MOBILE_MONEY') && (
                  <div>
                    <ReusableAutocomplete
                      keyName="paymentAccountId"
                      label={values.paymentType === 'MOBILE_MONEY' ? 'Mobile Money Account' : 'Bank Account'}
                      placeholder={values.paymentType === 'MOBILE_MONEY' ? 'Select mobile money number...' : 'Select bank account...'}
                      options={paymentAccounts.filter((a) => a.type === values.paymentType)}
                      getOptionLabel={(opt: any) => `${opt.accountName} (${opt.accountNumber})`}
                      compareKey="id"
                    />
                  </div>
                )}

                {/* Date */}
                <TextFieldComponent
                  name="date"
                  label="Date *"
                  type="date"
                />

                {/* Amount */}
                <TextFieldComponent
                  name="amount"
                  label={`Amount (${symbol}) *`}
                  type="number"
                  placeholder="0.00"
                />

                {/* Description (Autocomplete + Creatable from Expense Master) */}
                <div className="md:col-span-2">
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider">
                      Description <span className="text-red-500">*</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => navigate('/master/expense-types')}
                      className="text-[11px] font-bold text-emerald-700 hover:text-emerald-800 hover:underline cursor-pointer"
                    >
                      Manage Expense Master →
                    </button>
                  </div>
                  <ReusableAutocomplete
                    keyName="description"
                    compareKey="description"
                    label=""
                    placeholder="Select or type expense type..."
                    options={descriptions}
                    getOptionLabel={(opt) => typeof opt === 'string' ? opt : opt?.description || opt?.name || ''}
                    creatable
                    forcePopupIcon
                    onChange={(selectedVal: any) => {
                      const descStr = String(typeof selectedVal === 'string' ? selectedVal : selectedVal?.description || selectedVal?.name || '').toLowerCase();
                      if (/airtel|mobile\s*money|momo/.test(descStr)) {
                        setFieldValue('paymentType', 'MOBILE_MONEY');
                      } else if (/bank\s*transfer|bank\s*charge/.test(descStr)) {
                        setFieldValue('paymentType', 'BANK');
                      }
                    }}
                    onCreate={async (newDescName) => {
                      try {
                        const created = await createExpenseDescription(newDescName);
                        setDescriptions(prev => {
                          if (prev.some(d => d.description.toLowerCase() === created.description.toLowerCase())) {
                            return prev;
                          }
                          return [...prev, created];
                        });
                        return created;
                      } catch (err) {
                        console.error('Failed to create expense description:', err);
                        return { id: newDescName, description: newDescName, name: newDescName };
                      }
                    }}
                  />
                </div>

                {/* Notes / Remarks */}
                <div className="md:col-span-2">
                  <TextFieldComponent
                    name="notes"
                    label="Notes / Remarks (Optional)"
                    multiline
                    rows={3}
                    placeholder="Enter additional details, reference bill/voucher number, or payment remarks..."
                  />
                </div>
              </div>
            </div>
          </ERPFormPageLayout>

          {/* Delete Dialog */}
          <Dialog
            open={showDeleteDialog}
            onClose={() => setShowDeleteDialog(false)}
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
                onClick={() => setShowDeleteDialog(false)}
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
        </Form>
      )}
    </Formik>
  );
};

export const ExpenseFormPage = WithAuth(ExpenseFormPageBase, ModuleName.EXPENSES, Permission.ADD);
export default ExpenseFormPage;
