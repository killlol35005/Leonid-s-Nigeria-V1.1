import { useRef, useState, type ClipboardEvent, type DragEvent } from 'react';
import { ClipboardPaste, Image as ImageIcon, Loader2, Trash2, Upload } from 'lucide-react';
import { api, type UploadCategory } from '../lib/api';
import { DRAFT_IMAGE_PREFIX, useAdminDraftOptional } from './admin/AdminDraftContext';

interface AdminImageUploadProps {
  label?: string;
  value: string;
  onChange: (nextUrl: string) => void;
  onToast: (tone: 'success' | 'error' | 'info', text: string) => void;
  compact?: boolean;
  category?: UploadCategory;
  nameHint?: string;
}

const ALLOWED_TYPES = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp']);
const MAX_BYTES = 4 * 1024 * 1024;

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('לא ניתן לקרוא את קובץ התמונה.'));
    reader.readAsDataURL(file);
  });
}

export function AdminImageUpload({
  label = 'תמונה (PNG / JPG / WebP)',
  value,
  onChange,
  onToast,
  compact = false,
  category = 'other',
  nameHint,
}: AdminImageUploadProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const draftCtx = useAdminDraftOptional();
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const isDraftImg = value.startsWith(DRAFT_IMAGE_PREFIX);
  const previewSrc = draftCtx ? draftCtx.resolveImageUrl(value) : value;

  const uploadFile = async (file: File) => {
    if (!ALLOWED_TYPES.has(file.type)) {
      onToast('error', 'פורמט לא נתמך. העלה תמונת PNG, JPG או WebP בלבד.');
      return;
    }
    if (file.size > MAX_BYTES) {
      onToast('error', 'התמונה גדולה מדי. הגודל המרבי הוא 4MB.');
      return;
    }
    setUploading(true);
    try {
      const dataUrl = await readFileAsDataUrl(file);
      if (draftCtx) {
        const tempUrl = draftCtx.stageImage({
          dataUrl,
          category,
          nameHint: nameHint || file.name.replace(/\.[^.]+$/, ''),
          mimeType: file.type === 'image/jpg' ? 'image/jpeg' : file.type,
          byteSize: file.size,
        });
        onChange(tempUrl);
        onToast('info', 'התמונה נוספה לטיוטה — תישמר לשרת רק באישור היציאה.');
      } else {
        const res = await api.adminUploadImage(dataUrl, category, nameHint);
        onChange(res.url);
        onToast('success', `התמונה נשמרה קבוע בפרויקט: ${res.relativePath}`);
      }
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'שגיאה בהעלאת התמונה.');
    } finally {
      setUploading(false);
    }
  };

  const handlePaste = (e: ClipboardEvent<HTMLDivElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.kind === 'file' && item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) {
          e.preventDefault();
          void uploadFile(file);
          return;
        }
      }
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) {
      void uploadFile(file);
    }
  };

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-slate-300">{label}</span>
        {value ? (
          <button
            type="button"
            onClick={() => onChange('')}
            className="inline-flex items-center gap-1 text-[11px] text-rose-400 hover:text-rose-300 cursor-pointer"
          >
            <Trash2 className="w-3 h-3" aria-hidden="true" />
            הסר תמונה
          </button>
        ) : null}
      </div>

      <div
        tabIndex={0}
        onPaste={handlePaste}
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={handleDrop}
        className={`rounded-xl border-2 border-dashed transition-colors outline-none focus:border-[#D4A853] ${
          dragActive
            ? 'border-sky-400 bg-sky-500/10'
            : isDraftImg
              ? 'border-amber-400/50 bg-amber-500/[0.04]'
              : 'border-white/[0.14] bg-[#07090F]/80 hover:border-white/25'
        } ${compact ? 'p-2.5' : 'p-3'}`}
      >
        <div className="flex items-center gap-3">
          {/* Checkerboard preview preserves transparency clearly */}
          <div
            className={`${
              compact ? 'w-14 h-14' : 'w-20 h-20'
            } shrink-0 rounded-lg border border-white/10 overflow-hidden flex items-center justify-center relative`}
            style={{
              backgroundImage:
                'linear-gradient(45deg, #1f2937 25%, transparent 25%), linear-gradient(-45deg, #1f2937 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #1f2937 75%), linear-gradient(-45deg, transparent 75%, #1f2937 75%)',
              backgroundSize: '12px 12px',
              backgroundPosition: '0 0, 0 6px, 6px -6px, -6px 0px',
              backgroundColor: '#111827',
            }}
          >
            {uploading ? (
              <Loader2 className="w-5 h-5 text-[#D4A853] animate-spin" aria-hidden="true" />
            ) : previewSrc ? (
              <img
                src={previewSrc}
                alt="תצוגה מקדימה"
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain p-0.5"
              />
            ) : (
              <ImageIcon className="w-6 h-6 text-slate-500" aria-hidden="true" />
            )}
          </div>

          <div className="flex-1 min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={uploading}
                onClick={() => inputRef.current?.click()}
                className="gz-btn-secondary px-3 py-1.5 text-xs inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                {value ? 'החלף תמונה' : 'העלה מהמחשב'}
              </button>
              <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                <ClipboardPaste className="w-3.5 h-3.5 text-[#D4A853]" aria-hidden="true" />
                או לחץ כאן והדבק (Ctrl+V)
              </span>
            </div>
            <div className="text-[10px] truncate" dir={isDraftImg ? 'rtl' : 'ltr'}>
              {isDraftImg ? (
                <span className="text-amber-300 font-medium">
                  טיוטה — תישמר בתיקיית public/images/{category}/ רק ביציאה
                </span>
              ) : value ? (
                <span className="text-slate-500 font-num">
                  {value.startsWith('/images/') ? `public${value}` : value}
                </span>
              ) : (
                <span className="text-slate-500 font-num">
                  PNG (שקיפות נשמרת) · JPG · WebP · עד 4MB
                </span>
              )}
            </div>
          </div>
        </div>

        <input
          ref={inputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void uploadFile(file);
            e.target.value = '';
          }}
        />
      </div>
    </div>
  );
}
