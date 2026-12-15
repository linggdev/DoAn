import { ChevronDown, Settings } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/lib/utils';

export type RowSettingsAccent = 'indigo' | 'blue' | 'emerald' | 'violet' | 'sky';

export interface RowActionItem {
  key: string;
  label: string;
  description?: string;
  icon: React.ComponentType<{ className?: string }>;
  tone?: 'default' | 'indigo' | 'blue' | 'amber' | 'emerald' | 'violet' | 'sky' | 'danger';
  dividerBefore?: boolean;
  onClick: () => void;
}

export interface RowSettingsMenuProps {
  label?: string;
  ariaLabel?: string;
  compact?: boolean;
  accent?: RowSettingsAccent;
  items: RowActionItem[];
}

const ACCENT_TRIGGER_CLASSES: Record<
  RowSettingsAccent,
  { open: string; closed: string; iconOpen: string }
> = {
  indigo: {
    open: 'border-indigo-300 bg-indigo-50 text-indigo-700 ring-2 ring-indigo-500/15',
    closed:
      'border-slate-200/90 bg-white text-slate-700 hover:border-indigo-200 hover:bg-indigo-50/40 hover:text-indigo-700',
    iconOpen: 'text-indigo-600',
  },
  blue: {
    open: 'border-blue-300 bg-blue-50 text-blue-700 ring-2 ring-blue-500/15',
    closed:
      'border-slate-200/90 bg-white text-slate-700 hover:border-blue-200 hover:bg-blue-50/40 hover:text-blue-700',
    iconOpen: 'text-blue-600',
  },
  emerald: {
    open: 'border-emerald-300 bg-emerald-50 text-emerald-800 ring-2 ring-emerald-500/15',
    closed:
      'border-slate-200/90 bg-white text-slate-700 hover:border-emerald-200 hover:bg-emerald-50/40 hover:text-emerald-700',
    iconOpen: 'text-emerald-600',
  },
  violet: {
    open: 'border-violet-300 bg-violet-50 text-violet-700 ring-2 ring-violet-500/15',
    closed:
      'border-slate-200/90 bg-white text-slate-700 hover:border-violet-200 hover:bg-violet-50/40 hover:text-violet-700',
    iconOpen: 'text-violet-600',
  },
  sky: {
    open: 'border-sky-300 bg-sky-50 text-sky-700 ring-2 ring-sky-500/15',
    closed:
      'border-slate-200/90 bg-white text-slate-700 hover:border-sky-200 hover:bg-sky-50/40 hover:text-sky-700',
    iconOpen: 'text-sky-600',
  },
};

const TONE_CLASSES: Record<NonNullable<RowActionItem['tone']>, { row: string; icon: string }> = {
  default: {
    row: 'text-slate-700 hover:bg-slate-50',
    icon: 'text-slate-500',
  },
  indigo: {
    row: 'text-indigo-700 hover:bg-indigo-50/80',
    icon: 'text-indigo-600',
  },
  blue: {
    row: 'text-blue-700 hover:bg-blue-50/80',
    icon: 'text-blue-600',
  },
  amber: {
    row: 'text-amber-800 hover:bg-amber-50/90',
    icon: 'text-amber-600',
  },
  emerald: {
    row: 'text-emerald-700 hover:bg-emerald-50/80',
    icon: 'text-emerald-600',
  },
  violet: {
    row: 'text-violet-700 hover:bg-violet-50/80',
    icon: 'text-violet-600',
  },
  sky: {
    row: 'text-sky-700 hover:bg-sky-50/80',
    icon: 'text-sky-600',
  },
  danger: {
    row: 'text-red-600 hover:bg-red-50/90',
    icon: 'text-red-600',
  },
};

/**
 * RowSettingsMenu — Nút Cài đặt gọn gàng mở menu thao tác nổi qua React Portal.
 * Tự động đo biên màn hình để lật lên/xuống và không bao giờ bị cắt bởi bảng overflow-x-auto.
 */
export const RowSettingsMenu: React.FC<RowSettingsMenuProps> = ({
  label = 'Cài đặt',
  ariaLabel = 'Mở menu thao tác',
  compact = false,
  accent = 'indigo',
  items,
}) => {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; right: number; openUp: boolean }>({
    top: 0,
    right: 16,
    openUp: false,
  });
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open || !triggerRef.current) return;

    const updatePosition = () => {
      if (!triggerRef.current) return;
      const rect = triggerRef.current.getBoundingClientRect();
      const estimatedHeight = items.length * 48 + 24;
      const openUp =
        rect.bottom + estimatedHeight > window.innerHeight - 16 && rect.top > estimatedHeight;
      setCoords({
        top: openUp ? rect.top - 6 : rect.bottom + 6,
        right: Math.max(12, window.innerWidth - rect.right),
        openUp,
      });
    };

    updatePosition();

    const handleMouseDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) {
        return;
      }
      setOpen(false);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };

    const handleViewportChange = () => setOpen(false);

    document.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('scroll', handleViewportChange, true);
    window.addEventListener('resize', handleViewportChange);

    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('scroll', handleViewportChange, true);
      window.removeEventListener('resize', handleViewportChange);
    };
  }, [open, items.length]);

  if (items.length === 0) return null;
  const accentStyle = ACCENT_TRIGGER_CLASSES[accent];

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={() => setOpen((prev) => !prev)}
        className={cn(
          'inline-flex shrink-0 whitespace-nowrap cursor-pointer items-center gap-1.5 rounded-xl border font-bold shadow-2xs transition-all active:scale-95',
          compact ? 'px-2.5 py-1 text-[11px]' : 'px-3 py-1.5 text-[11px]',
          open ? accentStyle.open : accentStyle.closed,
        )}
      >
        <Settings
          className={cn(
            'h-3.5 w-3.5 transition-transform duration-200',
            open && cn('rotate-45', accentStyle.iconOpen),
          )}
        />
        <span>{label}</span>
        <ChevronDown
          className={cn('h-3 w-3 opacity-70 transition-transform duration-150', open && 'rotate-180')}
        />
      </button>

      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {open && (
              <motion.div
                ref={menuRef}
                role="menu"
                initial={{ opacity: 0, scale: 0.95, y: coords.openUp ? 6 : -6 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: coords.openUp ? 4 : -4 }}
                transition={{ duration: 0.14, ease: 'easeOut' }}
                style={{
                  position: 'fixed',
                  top: coords.top,
                  right: coords.right,
                  transform: coords.openUp ? 'translateY(-100%)' : undefined,
                }}
                className="z-60 w-64 overflow-hidden rounded-2xl border border-slate-200/95 bg-white p-1.5 shadow-xl shadow-slate-200/70"
              >
                {items.map((item) => {
                  const Icon = item.icon;
                  const tone = TONE_CLASSES[item.tone ?? 'default'];
                  return (
                    <React.Fragment key={item.key}>
                      {item.dividerBefore && <div className="my-1 border-t border-slate-100" />}
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setOpen(false);
                          item.onClick();
                        }}
                        className={cn(
                          'flex w-full cursor-pointer items-start gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors',
                          tone.row,
                        )}
                      >
                        <Icon className={cn('mt-0.5 h-4 w-4 shrink-0', tone.icon)} />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold leading-tight">{item.label}</p>
                          {item.description && (
                            <p className="mt-0.5 text-[10px] font-medium text-slate-500 leading-snug">
                              {item.description}
                            </p>
                          )}
                        </div>
                      </button>
                    </React.Fragment>
                  );
                })}
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </>
  );
};

