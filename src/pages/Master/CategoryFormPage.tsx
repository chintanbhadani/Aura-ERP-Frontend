import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Formik, Form } from 'formik';
import * as Yup from 'yup';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { ERPFormHeader, ERPFormPageLayout, ERPFormSidebar, type SidebarAttachmentItem } from '../../components/ERPForm';
import { FormCommentsAndActivity, triggerActivityRefresh } from '../../components/FormCommentsAndActivity';
import WithAuth from '../../components/WithAuth';
import { ModuleName, Permission } from '../../helper/constants';
import { useSelector } from 'react-redux';
import { formatDistanceToNow } from 'date-fns';
import { 
  fetchCategoryById, 
  createCategory, 
  updateCategory,
  type Category 
} from '../../services/api';
import { successToast, errorToast } from '../../helper/toast';
import { TextFieldComponent } from '../../components/input/index';
import { 
  ArrowLeft, 
  Printer, 
  Plus, 
  UserPlus, 
  Loader2, 
  MoreHorizontal, 
  FolderTree
} from 'lucide-react';

const categoryValidationSchema = Yup.object({
  name: Yup.string().trim().required('Item Group Name is required'),
  disabled: Yup.boolean()
});

const CategoryFormPageBase: React.FC = () => {
  const { user } = useSelector((state: any) => state.base);
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isEditMode = Boolean(id && id !== 'new');

  const [loading, setLoading] = useState(isEditMode);
  const [assignedTo] = useState(user?.name || user?.username || 'Administrator');
  const [tags, setTags] = useState<string[]>(['ITEM GROUP']);
  const [attachments, setAttachments] = useState<SidebarAttachmentItem[]>([]);
  const [imageUrl, setImageUrl] = useState('');

  const formikRef = useRef<any>(null);

  const [initialValues, setInitialValues] = useState<{
    id?: string | number;
    name: string;
    disabled: boolean;
    createdAt?: string;
    updatedAt?: string;
  }>({
    name: '',
    disabled: false
  });

  useEffect(() => {
    if (id && id !== 'new') {
      loadCategory(id);
    }
  }, [id]);

  const loadCategory = async (catId: string) => {
    setLoading(true);
    try {
      const data = await fetchCategoryById(catId);
      if (data) {
        setInitialValues({
          id: data.id,
          name: data.name || '',
          disabled: Boolean(data.disabled)
        });
      }
    } catch (err) {
      console.error('Failed to fetch category details:', err);
      errorToast('Failed to load item group details');
    } finally {
      setLoading(false);
    }
  };

  const getInitials = (text?: string) => {
    const clean = (text || '').trim();
    if (!clean) return 'IG';
    const parts = clean.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return clean.slice(0, 2).toUpperCase();
  };

  const handleSubmit = async (values: any, { setSubmitting, resetForm }: any) => {
    try {
      setSubmitting(true);
      const payload = {
        name: values.name.trim(),
        disabled: Boolean(values.disabled)
      };

      if (isEditMode && id) {
        const updated = await updateCategory(id, payload);
        const newVals = {
          ...values,
          ...(updated || {}),
          name: updated?.name || values.name,
          disabled: Boolean(updated?.disabled ?? values.disabled)
        };
        setInitialValues(newVals);
        resetForm({ values: newVals });
        triggerActivityRefresh('Category', id);
        successToast('Item Group updated successfully');
      } else {
        const created = await createCategory(payload);
        successToast('Item Group created successfully');
        if (created?.id) {
          triggerActivityRefresh('Category', created.id);
          navigate(`/master/categories/${created.id}`);
        } else {
          navigate('/master/categories');
        }
      }
    } catch (err: any) {
      console.error('Save category error:', err);
      errorToast(err?.response?.data?.error || 'Failed to save item group');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-full text-gray-500 text-sm gap-2">
          <Loader2 className="w-5 h-5 animate-spin text-primary-600" />
          <span>Loading Item Group details...</span>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <Formik
      innerRef={formikRef}
      initialValues={initialValues}
      validationSchema={categoryValidationSchema}
      onSubmit={handleSubmit}
      enableReinitialize
    >
      {({ values, handleChange, handleBlur, setFieldValue, dirty, isSubmitting }) => (
        <ERPFormPageLayout
          recordCode={initialValues?.id ? `GRP-${initialValues.id}` : (isEditMode ? 'GRP-001' : undefined)}
          header={
            <ERPFormHeader
              title={values.name || 'Untitled Item Group'}
              onBack={() => navigate('/master/categories')}
              backTitle="Back to Item Groups"
              statusBadge={{
                label: values.disabled ? 'Disabled' : 'Enabled',
                variant: values.disabled ? 'error' : 'blue'
              }}
              dirty={dirty || !isEditMode}
              onPrint={() => window.print()}
              moreMenuItems={[
                {
                  label: 'Copy Item Group Name',
                  onClick: () => {
                    navigator.clipboard.writeText(values.name);
                    successToast('Copied name to clipboard');
                  }
                },
                {
                  label: 'Back to Item Group List',
                  onClick: () => navigate('/master/categories')
                }
              ]}
              onSave={async () => {
                if (formikRef.current) {
                  const errs = await formikRef.current.validateForm();
                  if (errs && Object.keys(errs).length > 0) {
                    Object.keys(errs).forEach(key => formikRef.current?.setFieldTouched(key, true, false));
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
        >
          <Form noValidate className="space-y-6 w-full font-sans">
            <div className="flex flex-col lg:flex-row gap-6 items-start">
              
              {/* LEFT META SIDEBAR PANEL */}
              <div className="w-full lg:w-72 shrink-0">
                <ERPFormSidebar
                  imageUrl={imageUrl}
                  imageAlt={values.name || 'Item Group'}
                  initials={getInitials(values.name)}
                  onImageSelect={(_file, previewUrl) => setImageUrl(previewUrl)}
                  onImageRemove={() => setImageUrl('')}
                  attachments={attachments}
                  onAddAttachment={(att) => {
                    setAttachments((prev) => [...prev, att]);
                    successToast('Attachment uploaded');
                  }}
                  onRemoveAttachment={(idx) => setAttachments((prev) => prev.filter((_, i) => i !== idx))}
                  tags={tags}
                  onAddTag={(newTag) => {
                    if (!tags.includes(newTag)) setTags([...tags, newTag]);
                  }}
                  onRemoveTag={(tagToRemove) => setTags((prev) => prev.filter((t) => t !== tagToRemove))}
                  shareSuccessMessage="Link copied to clipboard"
                  extraMeta={
                    <div className="flex items-center justify-between border-t border-gray-100 pt-3">
                      <span className="text-gray-500 font-medium flex items-center gap-2">
                        <UserPlus className="w-3.5 h-3.5 text-gray-400" />
                        Assigned To
                      </span>
                      <span className="font-semibold text-emerald-700">{assignedTo}</span>
                    </div>
                  }
                />
              </div>

              {/* RIGHT MAIN DETAILS CARD */}
              <div className="flex-1 w-full space-y-6">
                <div className="bg-white border border-gray-200/90 rounded-2xl p-6 sm:p-8 space-y-6 shadow-2xs">
                  <div className="flex items-center justify-between border-b border-gray-100 pb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700 font-bold">
                        <FolderTree className="w-5 h-5" />
                      </div>
                      <div>
                        <h2 className="text-base font-bold text-gray-900 tracking-tight">Item Group Details</h2>
                        <p className="text-xs text-gray-500">Configure item group information</p>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <TextFieldComponent
                        name="name"
                        label="Item Group Name *"
                        placeholder="e.g. RAW MATERIAL, TOOLS, HARDWARE"
                        value={values.name}
                        onChange={handleChange}
                        onBlur={handleBlur}
                      />
                    </div>

                    <div className="flex items-center h-full pt-6">
                      <label className="flex items-center gap-2.5 cursor-pointer text-xs font-semibold text-gray-700 select-none">
                        <input
                          type="checkbox"
                          name="disabled"
                          checked={values.disabled}
                          onChange={(e) => setFieldValue('disabled', e.target.checked)}
                          className="w-4 h-4 rounded border-gray-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                        />
                        <span>Disable Item Group</span>
                      </label>
                    </div>
                  </div>
                </div>
              </div>

            </div>

            {/* COMMENTS & ACTIVITY TIMELINE COMPONENT BELOW FORM */}
            {/* <FormCommentsAndActivity
              entityType="Category"
              entityId={id && id !== 'new' ? id : (initialValues.id ? String(initialValues.id) : '')}
              createdByName={user?.name || user?.username || 'Admin'}
              createdAt="recently"
              lastEditedByName={user?.name || user?.username || 'Admin'}
              lastEditedAt="recently"
              currentUser={{ name: user?.name || user?.username || 'Admin' }}
              className="mt-6"
            /> */}
          </Form>
        </ERPFormPageLayout>
      )}
    </Formik>
  );
};

export const CategoryFormPage = WithAuth(CategoryFormPageBase, ModuleName.CATEGORY, Permission.ADD);
export default CategoryFormPage;
