import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Formik, Form } from 'formik';
import * as Yup from 'yup';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { ERPFormHeader, ERPFormPageLayout, ERPFormSidebar, type SidebarAttachmentItem } from '../../components/ERPForm';
import WithAuth from '../../components/WithAuth';
import { ModuleName, Permission } from '../../helper/constants';
import { useSelector } from 'react-redux';
import {
  fetchExpenseMasterById,
  createExpenseMasterItem,
  updateExpenseMasterItem,
  deleteExpenseMasterItem,
  uploadFile,
} from '../../services/api';
import { successToast, errorToast } from '../../helper/toast';
import { TextFieldComponent } from '../../components/input/index';
import { formatFullDateTime } from '../../helper/helper';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
} from '@mui/material';
import {
  Loader2,
  Receipt,
  Trash2,
  UserPlus,
} from 'lucide-react';

const expenseMasterValidationSchema = Yup.object({
  description: Yup.string().trim().required('Expense Type / Description is required'),
});

const ExpenseMasterFormPageBase: React.FC = () => {
  const { user } = useSelector((state: any) => state.base);
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isEditMode = Boolean(id && id !== 'new');

  const [loading, setLoading] = useState(isEditMode);
  const [assignedTo] = useState(user?.name || user?.username || 'Administrator');
  const [tags, setTags] = useState<string[]>(['EXPENSE MASTER']);
  const [attachments, setAttachments] = useState<SidebarAttachmentItem[]>([]);
  const [selectedImageFile, setSelectedImageFile] = useState<File | null>(null);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const formikRef = useRef<any>(null);

  const [initialValues, setInitialValues] = useState<{
    id?: string;
    description: string;
    imageUrl: string;
    usageCount?: number;
    createdAt?: string;
  }>({
    description: '',
    imageUrl: '',
    usageCount: 0,
  });

  useEffect(() => {
    if (isEditMode && id) {
      loadExpenseMaster(id);
    }
  }, [id, isEditMode]);

  const loadExpenseMaster = async (masterId: string) => {
    setLoading(true);
    try {
      const data = await fetchExpenseMasterById(masterId);
      if (data) {
        setInitialValues({
          id: data.id,
          description: data.description || '',
          imageUrl: data.imageUrl || '',
          usageCount: Number(data.usageCount || 0),
          createdAt: data.createdAt,
        });
        if (data.tags) {
          setTags(data.tags.split(',').map((t: string) => t.trim()).filter(Boolean));
        }
        if (Array.isArray(data.attachments)) {
          setAttachments(data.attachments);
        }
      }
    } catch (err: any) {
      console.error('Failed to fetch expense type details:', err);
      errorToast(err?.response?.data?.error || 'Failed to load expense type details');
    } finally {
      setLoading(false);
    }
  };

  const getInitials = (text?: string) => {
    const clean = (text || '').trim();
    if (!clean) return 'ET';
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
        description: values.description.trim(),
        imageUrl: finalImageUrl,
        attachments: finalAttachments,
        tags: tags.join(','),
      };

      if (isEditMode && id) {
        const updated = await updateExpenseMasterItem(id, payload);
        const newVals = {
          ...values,
          ...(updated || {}),
          description: updated?.description || values.description.trim(),
          imageUrl: updated?.imageUrl ?? (finalImageUrl || ''),
        };
        setSelectedImageFile(null);
        setAttachments(finalAttachments);
        setInitialValues(newVals);
        resetForm({ values: newVals });
        successToast('Expense type updated successfully');
      } else {
        const created = await createExpenseMasterItem(payload);
        successToast('Expense type added to Expense Master');
        if (created?.id) {
          navigate(`/master/expense-types/${created.id}`);
        } else {
          navigate('/master/expense-types');
        }
      }
    } catch (err: any) {
      console.error('Save expense type error:', err);
      errorToast(err?.response?.data?.error || 'Failed to save expense type');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!id || id === 'new') return;
    setIsDeleting(true);
    try {
      await deleteExpenseMasterItem(id);
      successToast('Expense type deleted');
      navigate('/master/expense-types');
    } catch (err: any) {
      errorToast(err?.response?.data?.error || 'Failed to delete expense type');
    } finally {
      setIsDeleting(false);
      setShowDeleteDialog(false);
    }
  };

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-full text-gray-500 text-sm gap-2">
          <Loader2 className="w-5 h-5 animate-spin text-primary-600" />
          <span>Loading Expense Type details...</span>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <Formik
      innerRef={formikRef}
      initialValues={initialValues}
      validationSchema={expenseMasterValidationSchema}
      onSubmit={handleSubmit}
      enableReinitialize
    >
      {({ values, handleChange, handleBlur, setFieldValue, dirty, isSubmitting }) => (
        <ERPFormPageLayout
          recordCode={initialValues?.id ? `EXP-TYPE-${initialValues.id.slice(0, 8)}` : undefined}
          header={
            <ERPFormHeader
              title={values.description || 'New Expense Type'}
              onBack={() => navigate('/master/expense-types')}
              backTitle="Back to Expense Master"
              statusBadge={{
                label: isEditMode ? 'Saved' : 'Not Saved',
                variant: isEditMode ? 'success' : 'draft',
              }}
              dirty={dirty || !isEditMode || Boolean(selectedImageFile)}
              onPrint={() => window.print()}
              saveLabel={isEditMode ? 'Save Changes' : 'Save Expense Type'}
              moreMenuItems={[
                {
                  label: 'Copy Expense Type Name',
                  onClick: () => {
                    navigator.clipboard.writeText(values.description || '');
                    successToast('Copied name to clipboard');
                  },
                },
                ...(isEditMode
                  ? [
                      {
                        label: 'Delete Expense Type',
                        onClick: () => setShowDeleteDialog(true),
                        danger: true,
                        icon: <Trash2 className="w-4 h-4 text-red-600" />,
                      },
                    ]
                  : []),
                {
                  label: 'Back to Expense Master List',
                  onClick: () => navigate('/master/expense-types'),
                },
              ]}
              onSave={async () => {
                if (formikRef.current) {
                  const errs = await formikRef.current.validateForm();
                  if (errs && Object.keys(errs).length > 0) {
                    Object.keys(errs).forEach((key) => formikRef.current?.setFieldTouched(key, true, false));
                    const firstErrKey = Object.keys(errs)[0];
                    const firstErrMsg = (errs as any)[firstErrKey];
                    errorToast(`Cannot save: ${firstErrMsg}`);
                    return;
                  }
                  formikRef.current.submitForm();
                }
              }}
              isSubmitting={isSubmitting}
            />
          }
          sidebar={
            <ERPFormSidebar
              imageUrl={values.imageUrl}
              imageAlt={values.description || 'Expense Type'}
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
              onAddAttachment={(att) => {
                setAttachments((prev) => [...prev, att]);
                successToast('Attachment added');
              }}
              onRemoveAttachment={(idx) => setAttachments((prev) => prev.filter((_, i) => i !== idx))}
              tags={tags}
              onAddTag={(newTag) => {
                if (!tags.includes(newTag)) setTags([...tags, newTag]);
              }}
              onRemoveTag={(tagToRemove) => setTags((prev) => prev.filter((t) => t !== tagToRemove))}
              shareSuccessMessage="Expense Type link copied to clipboard"
              extraMeta={
                <div className="space-y-2 border-t border-gray-100 pt-3">
                  <div className="flex items-center justify-between">
                    <span className="text-gray-500 font-medium flex items-center gap-2">
                      <UserPlus className="w-3.5 h-3.5 text-gray-400" />
                      Assigned To
                    </span>
                    <span className="font-semibold text-emerald-700">{assignedTo}</span>
                  </div>
                  {isEditMode && (
                    <div className="flex items-center justify-between">
                      <span className="text-gray-400 font-medium">Expenses Logged</span>
                      <span className="font-bold text-gray-800">{Number(initialValues.usageCount || 0)}</span>
                    </div>
                  )}
                  {initialValues.createdAt && (
                    <div className="flex items-center justify-between">
                      <span className="text-gray-400 font-medium">Created</span>
                      <span className="font-semibold text-gray-700 text-[11px]">
                        {formatFullDateTime(initialValues.createdAt)}
                      </span>
                    </div>
                  )}
                </div>
              }
            />
          }
        >
          <Form noValidate className="space-y-6 w-full font-sans">
            <div className="bg-white border border-gray-200/90 rounded-2xl p-6 sm:p-8 space-y-6 shadow-2xs">
              <div className="flex items-center justify-between border-b border-gray-100 pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700 font-bold">
                    <Receipt className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-gray-900 tracking-tight">Expense Type Details</h2>
                    <p className="text-xs text-gray-500">Configure expense type / category description</p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <TextFieldComponent
                    name="description"
                    label="Expense Type / Description *"
                    placeholder="e.g. Electricity, Rent, Staff Lunch, Transport..."
                    value={values.description}
                    onChange={handleChange}
                    onBlur={handleBlur}
                  />
                  {isEditMode && (
                    <p className="mt-2 text-[11px] text-gray-500">
                      Updating this name will also update matching existing expense records.
                    </p>
                  )}
                </div>
              </div>
            </div>
          </Form>

          {/* Delete Confirmation Dialog */}
          <Dialog
            open={showDeleteDialog}
            onClose={() => !isDeleting && setShowDeleteDialog(false)}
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
                Are you sure you want to remove <strong>{values.description}</strong> from Expense Master? Existing expense entries will not be deleted.
              </p>
            </DialogContent>
            <DialogActions sx={{ pb: 2, px: 3 }}>
              <Button
                onClick={() => setShowDeleteDialog(false)}
                variant="outlined"
                color="inherit"
                disabled={isDeleting}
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
        </ERPFormPageLayout>
      )}
    </Formik>
  );
};

export const ExpenseMasterFormPage = WithAuth(ExpenseMasterFormPageBase, ModuleName.EXPENSES, Permission.LIST);
export default ExpenseMasterFormPage;
