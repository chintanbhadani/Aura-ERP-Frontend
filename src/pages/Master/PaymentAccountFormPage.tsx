import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Formik, Form } from 'formik';
import * as Yup from 'yup';
import { ERPFormHeader, ERPFormPageLayout, ERPFormSidebar, type SidebarAttachmentItem } from '../../components/ERPForm';
import { TextFieldComponent, SelectOutlinedField } from '../../components/input/index';
import {
  fetchPaymentAccountById,
  createPaymentAccount,
  updatePaymentAccount,
  deletePaymentAccount,
  type PaymentAccount,
} from '../../services/api';
import { successToast, errorToast } from '../../helper/toast';
import { formatFullDateTime } from '../../helper/helper';
import { useSelector } from 'react-redux';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
} from '@mui/material';
import { Landmark, Smartphone, Trash2 } from 'lucide-react';

const validationSchema = Yup.object({
  type: Yup.string().oneOf(['MOBILE_MONEY', 'BANK']).required('Account type is required'),
  accountName: Yup.string().trim().required('Account name is required'),
  accountNumber: Yup.string().trim().required('Account / Phone number is required'),
  openingBalance: Yup.number().typeError('Must be a number').min(0, 'Min 0'),
});

export const PaymentAccountFormPage: React.FC = () => {
  const { user } = useSelector((state: any) => state.base);
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const isEditMode = Boolean(id && id !== 'new');

  const [loading, setLoading] = useState(isEditMode);
  const [assignedTo] = useState(user?.name || user?.username || 'Administrator');
  const [tags, setTags] = useState<string[]>(['PAYMENT ACCOUNT']);
  const [attachments, setAttachments] = useState<SidebarAttachmentItem[]>([]);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [accountData, setAccountData] = useState<PaymentAccount | null>(null);

  const [initialValues, setInitialValues] = useState<Partial<PaymentAccount>>({
    type: 'MOBILE_MONEY',
    accountName: '',
    accountNumber: '',
    provider: '',
    openingBalance: 0,
    isDefault: false,
    disabled: false,
  });

  useEffect(() => {
    if (!isEditMode || !id) return;
    (async () => {
      try {
        setLoading(true);
        const data = await fetchPaymentAccountById(id);
        setAccountData(data);
        setInitialValues({
          type: data.type,
          accountName: data.accountName,
          accountNumber: data.accountNumber,
          provider: data.provider || '',
          openingBalance: Number(data.openingBalance || 0),
          isDefault: Boolean(data.isDefault),
          disabled: Boolean(data.disabled),
        });
      } catch {
        errorToast('Failed to load account');
        navigate('/master/payment-accounts');
      } finally {
        setLoading(false);
      }
    })();
  }, [id, isEditMode, navigate]);

  const handleDelete = async () => {
    if (!id) return;
    setIsDeleting(true);
    try {
      await deletePaymentAccount(id);
      successToast('Account deleted');
      navigate('/master/payment-accounts');
    } catch {
      errorToast('Cannot delete account (it may be linked to existing transactions)');
    } finally {
      setIsDeleting(false);
      setShowDeleteDialog(false);
    }
  };

  return (
    <Formik
      enableReinitialize
      initialValues={initialValues}
      validationSchema={validationSchema}
      onSubmit={async (values, { setSubmitting }) => {
        try {
          if (isEditMode && id) {
            await updatePaymentAccount(id, values);
            successToast('Account updated');
          } else {
            await createPaymentAccount(values);
            successToast('Account created');
          }
          navigate('/master/payment-accounts');
        } catch (err: any) {
          errorToast(err?.response?.data?.error || 'Failed to save account');
        } finally {
          setSubmitting(false);
        }
      }}
    >
      {({ values, setFieldValue, isSubmitting, submitForm }) => (
        <ERPFormPageLayout
          loading={loading}
          header={
            <ERPFormHeader
              title={isEditMode ? (values.accountName || 'Payment Account') : 'New Bank / Mobile Money Account'}
              onBack={() => navigate('/master/payment-accounts')}
              statusBadge={{
                label: isEditMode ? (values.disabled ? 'Disabled' : 'Enabled') : 'Not Saved',
                variant: isEditMode ? (values.disabled ? 'gray' : 'success') : 'warning',
              }}
              onSave={submitForm}
              saveLabel={isSubmitting ? 'Saving...' : 'Save'}
              moreMenuItems={
                isEditMode
                  ? [
                      {
                        label: 'Delete Account',
                        onClick: () => setShowDeleteDialog(true),
                        danger: true,
                        icon: <Trash2 className="w-4 h-4 text-red-600" />,
                      },
                    ]
                  : undefined
              }
            />
          }
          sidebar={
            <ERPFormSidebar
              initials={(values.accountName || (values.type === 'MOBILE_MONEY' ? 'MM' : 'BK')).slice(0, 2).toUpperCase()}
              tags={tags}
              onAddTag={(t) => setTags((prev) => (prev.includes(t) ? prev : [...prev, t]))}
              onRemoveTag={(t) => setTags((prev) => prev.filter((x) => x !== t))}
              attachments={attachments}
              onRemoveAttachment={(idx) => setAttachments((prev) => prev.filter((_, i) => i !== idx))}
            />
          }
        >
          <Form noValidate className="space-y-6">
            <div className="bg-white rounded-2xl border border-gray-200 p-6 space-y-6 shadow-2xs">
              <div className="flex items-center gap-3 pb-4 border-b border-gray-100">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                  values.type === 'MOBILE_MONEY' ? 'bg-purple-50 text-purple-600' : 'bg-blue-50 text-blue-600'
                }`}>
                  {values.type === 'MOBILE_MONEY' ? <Smartphone className="w-5 h-5" /> : <Landmark className="w-5 h-5" />}
                </div>
                <div>
                  <h2 className="text-sm font-bold text-gray-900">Account Details</h2>
                  <p className="text-xs text-gray-500">Configure mobile money number or bank account details</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <SelectOutlinedField
                  name="type"
                  label="Account Type *"
                  options={[
                    { label: 'Mobile Money (Airtel / MTN)', value: 'MOBILE_MONEY' },
                    { label: 'Bank Account', value: 'BANK' },
                  ]}
                  onChange={(val) => setFieldValue('type', val)}
                />
                <TextFieldComponent
                  name="provider"
                  label="Provider / Bank Name"
                  placeholder={values.type === 'MOBILE_MONEY' ? 'e.g. Airtel Money, MTN MoMo' : 'e.g. Stanbic Bank'}
                />
                <TextFieldComponent
                  name="accountName"
                  label="Account Label *"
                  placeholder={values.type === 'MOBILE_MONEY' ? 'e.g. Airtel Shop 1' : 'e.g. Stanbic Main Account'}
                />
                <TextFieldComponent
                  name="accountNumber"
                  label={values.type === 'MOBILE_MONEY' ? 'Mobile Money Number *' : 'Bank Account Number *'}
                  placeholder={values.type === 'MOBILE_MONEY' ? 'e.g. 0701234567' : 'e.g. 90300123456'}
                />
                <TextFieldComponent
                  name="openingBalance"
                  label="Opening Balance"
                  type="number"
                  placeholder="0"
                />
              </div>

              <div className="flex flex-wrap items-center gap-6 pt-2 border-t border-gray-100">
                <label className="flex items-center gap-2 text-xs font-semibold text-gray-700 cursor-pointer pt-2">
                  <input
                    type="checkbox"
                    checked={Boolean(values.isDefault)}
                    onChange={(e) => setFieldValue('isDefault', e.target.checked)}
                    className="rounded border-gray-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  Set as Default for {values.type === 'MOBILE_MONEY' ? 'Mobile Money' : 'Bank'}
                </label>
                <label className="flex items-center gap-2 text-xs font-semibold text-gray-700 cursor-pointer pt-2">
                  <input
                    type="checkbox"
                    checked={Boolean(values.disabled)}
                    onChange={(e) => setFieldValue('disabled', e.target.checked)}
                    className="rounded border-gray-300 text-rose-600 focus:ring-rose-500"
                  />
                  Disable Account
                </label>
              </div>
            </div>
          </Form>

          <Dialog open={showDeleteDialog} onClose={() => !isDeleting && setShowDeleteDialog(false)}>
            <DialogTitle className="text-base font-bold">Delete Account</DialogTitle>
            <DialogContent className="text-sm text-gray-600">
              Are you sure you want to delete <strong>{values.accountName}</strong>?
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setShowDeleteDialog(false)} disabled={isDeleting}>Cancel</Button>
              <Button color="error" variant="contained" onClick={handleDelete} disabled={isDeleting}>
                {isDeleting ? 'Deleting...' : 'Delete'}
              </Button>
            </DialogActions>
          </Dialog>
        </ERPFormPageLayout>
      )}
    </Formik>
  );
};
