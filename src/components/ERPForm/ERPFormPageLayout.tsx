import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import Skeleton from '@mui/material/Skeleton';
import { DashboardLayout } from '../../layouts/DashboardLayout';

export interface ERPFormPageLayoutProps {
  header: React.ReactNode;
  workflowBanner?: React.ReactNode;
  sidebar?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  recordCode?: string;
  breadcrumb?: React.ReactNode;
  loading?: boolean;
  hasSidebar?: boolean;
}

export const ERPFormSkeleton: React.FC<{ hasSidebar?: boolean }> = ({ hasSidebar = true }) => (
  <div className="space-y-5">
    <div className={hasSidebar ? 'flex flex-col lg:flex-row gap-6 items-start' : 'w-full'}>
      {hasSidebar && (
        <div className="w-full lg:w-72 shrink-0 space-y-5">
          {/* Square Image Box Skeleton */}
          <div className="bg-white border border-gray-200 rounded-2xl p-2 shadow-xs">
            <Skeleton variant="rounded" width="100%" height={224} animation="wave" sx={{ borderRadius: '12px' }} />
          </div>
          {/* Meta Card Skeleton */}
          <div className="bg-white border border-gray-200 rounded-3xl p-6 space-y-4 shadow-xs">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="flex items-center justify-between">
                <Skeleton variant="text" width="38%" height={18} animation="wave" />
                <Skeleton variant="text" width="30%" height={18} animation="wave" />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Main Form Card Skeleton */}
      <div className="flex-1 w-full bg-white border border-gray-200 rounded-2xl sm:rounded-3xl p-6 sm:p-8 space-y-6 shadow-xs">
        <div className="flex items-center gap-3 border-b border-gray-100 pb-4">
          <Skeleton variant="rounded" width={40} height={40} animation="wave" sx={{ borderRadius: '12px' }} />
          <div className="flex-1 space-y-1.5">
            <Skeleton variant="text" width="32%" height={22} animation="wave" />
            <Skeleton variant="text" width="48%" height={16} animation="wave" />
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="space-y-2">
              <Skeleton variant="text" width="35%" height={16} animation="wave" />
              <Skeleton variant="rounded" width="100%" height={44} animation="wave" sx={{ borderRadius: '12px' }} />
            </div>
          ))}
        </div>
        <div className="space-y-2 pt-2">
          <Skeleton variant="text" width="28%" height={16} animation="wave" />
          <Skeleton variant="rounded" width="100%" height={92} animation="wave" sx={{ borderRadius: '12px' }} />
        </div>
      </div>
    </div>
  </div>
);

export const ERPFormPageLayout: React.FC<ERPFormPageLayoutProps> = ({
  header,
  workflowBanner,
  sidebar,
  children,
  className = '',
  recordCode,
  breadcrumb,
  loading = false,
  hasSidebar,
}) => {
  const showSidebarSkeleton = hasSidebar !== undefined ? hasSidebar : sidebar !== undefined;
  return (
    <DashboardLayout recordCode={recordCode} breadcrumb={breadcrumb}>
      <div className="flex flex-col min-h-full bg-gray-50/50 font-sans pb-12">
        {header}

        <div className={`max-w-7xl mx-auto w-full px-2.5 sm:px-4 md:px-6 pt-3 sm:pt-5 space-y-4 sm:space-y-5 ${className}`}>
          <AnimatePresence mode="wait">
            {loading ? (
              <motion.div
                key="erp-form-loading"
                initial={{ opacity: 0.4 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16 }}
              >
                <ERPFormSkeleton hasSidebar={showSidebarSkeleton} />
              </motion.div>
            ) : (
              <motion.div
                key="erp-form-content"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                className="space-y-4 sm:space-y-5"
              >
                {workflowBanner}

                {sidebar ? (
                  <div className="flex flex-col lg:flex-row gap-6 items-start">
                    <div className="w-full lg:w-72 shrink-0 space-y-5">
                      {sidebar}
                    </div>
                    <div className="flex-1 w-full min-w-0">
                      {children}
                    </div>
                  </div>
                ) : (
                  <div className="w-full">
                    {children}
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default ERPFormPageLayout;
