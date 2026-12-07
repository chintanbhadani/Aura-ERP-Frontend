import React, { useState } from 'react';
import {
  Camera,
  ChevronDown,
  ExternalLink,
  Loader2,
  Paperclip,
  Share2,
  Tag,
  Trash2,
} from 'lucide-react';
import { successToast } from '../../helper/toast';
import { TextFieldComponent } from '../input/index';
import { ButtonComponent } from '../button/ButtonComponent';

export interface SidebarAttachmentItem {
  name: string;
  url: string;
  file?: File;
  isNewFile?: boolean;
}

export interface ERPFormSidebarProps {
  imageUrl?: string | null;
  imageAlt?: string;
  initials?: string;
  uploadingImage?: boolean;
  onImageSelect?: (file: File, previewUrl: string) => void;
  onImageRemove?: () => void;

  attachments?: SidebarAttachmentItem[];
  uploadingAttachment?: boolean;
  onAddAttachment?: (item: SidebarAttachmentItem) => void;
  onRemoveAttachment?: (index: number) => void;

  tags?: string[];
  onAddTag?: (tag: string) => void;
  onRemoveTag?: (tag: string) => void;

  shareSuccessMessage?: string;
  onShareClick?: () => void;
  afterImageCard?: React.ReactNode;
  extraMeta?: React.ReactNode;
  className?: string;
}

export const ERPFormSidebar: React.FC<ERPFormSidebarProps> = ({
  imageUrl,
  imageAlt = 'Record Image',
  initials = 'ER',
  uploadingImage = false,
  onImageSelect,
  onImageRemove,
  attachments = [],
  uploadingAttachment = false,
  onAddAttachment,
  onRemoveAttachment,
  tags = [],
  onAddTag,
  onRemoveTag,
  shareSuccessMessage = 'Link copied to clipboard',
  onShareClick,
  afterImageCard,
  extraMeta,
  className = '',
}) => {
  const [showTagInput, setShowTagInput] = useState(false);
  const [newTagInput, setNewTagInput] = useState('');

  const handleSubmitTag = () => {
    const clean = newTagInput.trim().toUpperCase();
    if (clean && onAddTag) {
      onAddTag(clean);
    }
    setNewTagInput('');
    setShowTagInput(false);
  };

  const handleCopyShare = () => {
    if (onShareClick) {
      onShareClick();
      return;
    }
    navigator.clipboard.writeText(window.location.href);
    successToast(shareSuccessMessage);
  };

  return (
    <div className={`w-full space-y-6 md:space-y-0 md:grid md:grid-cols-2 md:gap-6 lg:block lg:space-y-6 ${className}`}>
      {/* Image Avatar Box Card */}
      <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-sm p-2">
        <div className="relative group w-full h-56 rounded-xl overflow-hidden cursor-pointer border border-gray-100 bg-gray-50/80 flex items-center justify-center">
          {imageUrl ? (
            <img
              src={imageUrl}
              alt={imageAlt}
              className="w-full h-full object-contain p-1.5 rounded-xl"
            />
          ) : (
            <div className="w-full h-full rounded-xl bg-gray-100/70 flex items-center justify-center text-4xl font-semibold text-gray-400 select-none">
              {initials}
            </div>
          )}

          {/* Hover Overlay with "Change" Trigger */}
          {onImageSelect && !uploadingImage && (
            <label className="absolute inset-0 bg-black/35 opacity-0 group-hover:opacity-100 transition-all duration-200 flex items-center justify-center cursor-pointer rounded-xl backdrop-blur-[1px]">
              <span className="bg-white/95 hover:bg-white text-gray-800 text-xs font-bold px-3.5 py-2 rounded-lg shadow-md flex items-center gap-1.5 transition-transform scale-95 group-hover:scale-100 select-none">
                <Camera className="w-3.5 h-3.5 text-gray-600" />
                Change
                <ChevronDown className="w-3 h-3 text-gray-600" />
              </span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const previewUrl = URL.createObjectURL(file);
                  onImageSelect(file, previewUrl);
                  e.target.value = '';
                }}
              />
            </label>
          )}

          {/* Uploading Spinner Overlay */}
          {uploadingImage && (
            <div className="absolute inset-0 bg-white/85 rounded-xl flex flex-col items-center justify-center gap-1.5 backdrop-blur-[1px] z-20">
              <Loader2 className="w-6 h-6 text-primary-600 animate-spin" />
              <span className="text-[10px] font-bold text-gray-600">Uploading...</span>
            </div>
          )}

          {/* Quick Remove Button on Hover */}
          {imageUrl && onImageRemove && !uploadingImage && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                e.preventDefault();
                onImageRemove();
              }}
              className="absolute top-2 right-2 bg-red-500 hover:bg-red-600 text-white p-1.5 rounded-full shadow-md transition-all opacity-0 group-hover:opacity-100 z-30 cursor-pointer"
              title="Remove Image"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {afterImageCard}

      {/* Quick Meta Controls Card */}
      <div className="bg-white border border-gray-200 rounded-3xl p-6 space-y-4 text-xs shadow-sm">
        {/* Attachments */}
        <div className="flex items-center justify-between font-semibold">
          <span className="text-gray-500 flex items-center gap-2">
            <Paperclip className="w-4 h-4 text-gray-400" /> Attachments
          </span>
          {onAddAttachment && (
            <label className="text-primary-600 font-bold hover:underline cursor-pointer flex items-center gap-1">
              {uploadingAttachment ? (
                <span className="flex items-center gap-1 text-gray-400">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" /> Uploading...
                </span>
              ) : (
                <span>+ Upload</span>
              )}
              <input
                type="file"
                className="hidden"
                disabled={uploadingAttachment}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  onAddAttachment({
                    name: file.name,
                    url: URL.createObjectURL(file),
                    file,
                    isNewFile: true,
                  });
                  e.target.value = '';
                }}
              />
            </label>
          )}
        </div>

        {attachments.length > 0 && (
          <div className="space-y-1.5 pt-1">
            {attachments.map((att, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between bg-gray-50 border border-gray-200 px-2.5 py-1.5 rounded-xl text-[11px] text-gray-700 font-medium"
              >
                <a
                  href={att.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="truncate hover:text-primary-600 hover:underline flex items-center gap-1 max-w-[170px]"
                >
                  <span className="truncate">{att.name}</span>
                  {att.url !== '#' && <ExternalLink className="w-3 h-3 text-gray-400 shrink-0" />}
                </a>
                {onRemoveAttachment && (
                  <button
                    type="button"
                    onClick={() => onRemoveAttachment(idx)}
                    className="text-gray-400 hover:text-red-600 font-bold pl-1 cursor-pointer"
                  >
                    ×
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Tags */}
        <div className="space-y-2 pt-1">
          <div className="flex items-center justify-between font-semibold">
            <span className="text-gray-500 flex items-center gap-2">
              <Tag className="w-4 h-4 text-gray-400" /> Tags
            </span>
            {onAddTag && (
              <button
                type="button"
                onClick={() => setShowTagInput((prev) => !prev)}
                className="text-primary-600 font-bold hover:underline cursor-pointer"
              >
                + Add Tag
              </button>
            )}
          </div>

          {showTagInput && onAddTag && (
            <div className="flex items-center gap-2 pt-1">
              <div className="flex-1">
                <TextFieldComponent
                  value={newTagInput}
                  onChange={(e: any) => setNewTagInput(e.target.value)}
                  onKeyDown={(e: any) => e.key === 'Enter' && (e.preventDefault(), handleSubmitTag())}
                  placeholder="TAG..."
                  size="small"
                />
              </div>
              <ButtonComponent variant="primary" onClick={handleSubmitTag}>
                Add
              </ButtonComponent>
            </div>
          )}

          {tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {tags.map((t) => (
                <span
                  key={t}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-gray-100 text-gray-800 text-[11px] font-black border border-gray-200"
                >
                  {t}
                  {onRemoveTag && (
                    <button
                      type="button"
                      onClick={() => onRemoveTag(t)}
                      className="hover:text-red-600 font-bold cursor-pointer"
                    >
                      ×
                    </button>
                  )}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Share Link */}
        <div className="flex items-center justify-between font-semibold pt-1">
          <span className="text-gray-500 flex items-center gap-2">
            <Share2 className="w-4 h-4 text-gray-400" /> Share
          </span>
          <button
            type="button"
            onClick={handleCopyShare}
            className="text-primary-600 font-bold hover:underline cursor-pointer"
          >
            Copy Link
          </button>
        </div>

        {extraMeta}
      </div>
    </div>
  );
};

export default ERPFormSidebar;
