import * as Tooltip from '@radix-ui/react-tooltip';
import {
  Activity,
  BarChart3,
  Briefcase,
  Building2,
  CalendarCheck2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Compass,
  FileCheck2,
  FileSearch,
  Kanban,
  Scale,
  ScrollText,
  ShieldCheck,
  Sliders,
  Sparkles,
  Users,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import React, { useEffect } from 'react';
import { cn } from '@/lib/utils';

export type UserRole = 'ADMIN' | 'HIRING_MANAGER' | 'HR' | 'INTERVIEWER' | 'CANDIDATE';

export interface RoleNavItem {
  id: string;
  label: string;
  badge?: string | number;
  icon: React.ComponentType<{ className?: string }>;
}

export const ROLE_META: Record<
  UserRole,
  {
    portalTitle: string;
    portalSubtitle: string;
    roleBadge: string;
    activePillClass: string;
    iconBgClass: string;
    badgeTextClass: string;
  }
> = {
  ADMIN: {
    portalTitle: 'Admin Command',
    portalSubtitle: 'System & RBAC Governance',
    roleBadge: 'SYSTEM ADMIN',
    activePillClass: 'bg-gradient-to-r from-amber-500 to-orange-500 shadow-amber-500/25',
    iconBgClass: 'bg-gradient-to-br from-amber-500 to-orange-500 shadow-amber-500/30',
    badgeTextClass: 'text-amber-700',
  },
  HIRING_MANAGER: {
    portalTitle: 'Hiring Manager',
    portalSubtitle: 'Department & Offer Portal',
    roleBadge: 'HIRING MANAGER',
    activePillClass: 'bg-gradient-to-r from-emerald-600 to-teal-600 shadow-emerald-600/25',
    iconBgClass: 'bg-gradient-to-br from-emerald-500 to-teal-600 shadow-emerald-500/30',
    badgeTextClass: 'text-emerald-700',
  },
  HR: {
    portalTitle: 'HR Operations Hub',
    portalSubtitle: 'Điều phối Quy trình & Hiệu chuẩn',
    roleBadge: 'HR RECRUITER',
    activePillClass: 'bg-gradient-to-r from-blue-600 to-indigo-600 shadow-blue-600/25',
    iconBgClass: 'bg-gradient-to-br from-blue-600 to-indigo-600 shadow-blue-600/30',
    badgeTextClass: 'text-blue-700',
  },
  INTERVIEWER: {
    portalTitle: 'Evaluation Studio',
    portalSubtitle: 'Blind Scorecard Workspace',
    roleBadge: 'INTERVIEWER',
    activePillClass: 'bg-gradient-to-r from-violet-600 to-purple-600 shadow-violet-600/25',
    iconBgClass: 'bg-gradient-to-br from-violet-600 to-purple-600 shadow-violet-600/30',
    badgeTextClass: 'text-violet-700',
  },
  CANDIDATE: {
    portalTitle: 'Candidate Portal',
    portalSubtitle: 'Career & Application Tracker',
    roleBadge: 'CANDIDATE',
    activePillClass: 'bg-gradient-to-r from-sky-500 to-cyan-600 shadow-sky-500/25',
    iconBgClass: 'bg-gradient-to-br from-sky-500 to-cyan-600 shadow-sky-500/30',
    badgeTextClass: 'text-sky-700',
  },
};

export const ROLE_NAV_CONFIG: Record<UserRole, RoleNavItem[]> = {
  ADMIN: [
    { id: 'admin-overview', label: 'Tổng quan & Phân quyền', badge: 'Quản trị', icon: ShieldCheck },
    { id: 'admin-users', label: 'Quản trị Tài khoản', badge: '5 Vai trò', icon: Users },
    { id: 'admin-departments', label: 'Cơ cấu Phòng ban & Trưởng bộ phận', icon: Building2 },
    { id: 'admin-governance', label: 'Giám sát Chiến dịch & Hồ sơ', badge: 'Toàn hệ thống', icon: Sliders },
    { id: 'admin-audit', label: 'Kho Lưu trữ Nhật ký & Kiểm toán', badge: 'Nhật ký', icon: Activity },
  ],
  HIRING_MANAGER: [
    { id: 'hm-offers', label: 'Hàng đợi Duyệt Offer', badge: 'Ưu tiên', icon: CheckCircle2 },
    { id: 'hm-requisitions', label: 'Yêu cầu Định biên', icon: FileCheck2 },
    { id: 'hm-pipeline', label: 'Tiến độ Tuyển dụng', icon: Users },
    { id: 'hm-calibration', label: 'Hiệu chuẩn Điểm', badge: 'Δ ≥ 2.0', icon: Scale },
    { id: 'hm-studio', label: 'Chấm điểm Phỏng vấn', icon: ClipboardCheck },
    { id: 'hm-logs', label: 'Nhật ký Phòng ban', badge: 'Nhật ký', icon: ScrollText },
  ],
  HR: [
    { id: 'hr-kanban', label: 'Bảng Kanban Tuyển dụng', badge: 'Kéo thả', icon: Kanban },
    { id: 'hr-jobs', label: 'Duyệt Định biên & Thiết kế Vị trí', icon: Sliders },
    { id: 'hr-calibration', label: 'So sánh & Họp Hiệu chuẩn', badge: 'Δ ≥ 2.0', icon: Scale },
    { id: 'hr-studio', label: 'Phiếu Chấm & Hội Đồng', icon: ClipboardCheck },
    { id: 'hr-analytics', label: 'Báo cáo Phễu & Hiệu suất', icon: BarChart3 },
    { id: 'hr-logs', label: 'Kho Lưu trữ Nhật ký (Logs)', badge: 'Nhật ký', icon: ScrollText },
  ],
  INTERVIEWER: [
    { id: 'int-schedule', label: 'Lịch Phỏng vấn Được giao', badge: 'Đã phân công', icon: CalendarCheck2 },
    { id: 'int-studio', label: 'Không Gian Chấm Điểm Hội Đồng', badge: 'Độc lập', icon: ClipboardCheck },
    { id: 'int-rubric', label: 'Barem & Lịch sử Phiếu chấm', badge: 'Lịch sử', icon: Scale },
  ],
  CANDIDATE: [
    { id: 'cand-jobs', label: 'Cơ Hội Nghề Nghiệp', badge: 'Đang mở', icon: Compass },
    { id: 'cand-applications', label: 'Đơn Ứng tuyển của Tôi', icon: Briefcase },
    { id: 'cand-track', label: 'Tra cứu Tiến Độ Ứng Tuyển', icon: FileSearch },
  ],
};

interface AnimatedSidebarProps {
  role: UserRole;
  userName: string;
  userEmail: string;
  departmentName?: string;
  activeSection: string;
  onSelectSection: (id: string) => void;
  collapsed: boolean;
  onToggleCollapsed: () => void;
}

export const AnimatedSidebar: React.FC<AnimatedSidebarProps> = ({
  role,
  activeSection,
  onSelectSection,
  collapsed,
  onToggleCollapsed,
}) => {
  const meta = ROLE_META[role];
  const navItems = ROLE_NAV_CONFIG[role];

  // UI/UX Pro Max: Global Keyboard Shortcut Ctrl+B / Cmd+B to toggle sidebar
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        onToggleCollapsed();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onToggleCollapsed]);

  return (
    <Tooltip.Provider delayDuration={70}>
      <motion.aside
        initial={false}
        animate={{ width: collapsed ? 78 : 276 }}
        transition={{ type: 'spring', stiffness: 320, damping: 30, mass: 0.85 }}
        className="relative flex h-screen shrink-0 flex-col border-r border-slate-200/90 bg-white text-slate-800 shadow-xs select-none"
      >
        {/* Subtle top ambient glow */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-slate-100/70 to-transparent" />

        {/* Floating Sidebar Toggle Button (UI/UX Pro Max: 32px WCAG touch target, centered on header border, elevated floating shadow) */}
        <Tooltip.Root>
          <Tooltip.Trigger asChild>
            <button
              type="button"
              onClick={onToggleCollapsed}
              aria-label={collapsed ? 'Mở rộng Sidebar (Ctrl+B)' : 'Thu gọn Sidebar (Ctrl+B)'}
              className="group absolute -right-4 top-8 z-50 flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-slate-200/90 bg-white text-slate-600 shadow-md shadow-slate-900/10 ring-1 ring-slate-900/5 transition-all duration-200 hover:scale-110 hover:border-amber-400 hover:bg-amber-50/80 hover:text-amber-800 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/40 active:scale-95"
            >
              {collapsed ? (
                <ChevronRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
              ) : (
                <ChevronLeft className="h-4 w-4 transition-transform duration-200 group-hover:-translate-x-0.5" />
              )}
            </button>
          </Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Content
              side="right"
              sideOffset={12}
              className="z-[9999] rounded-xl border border-slate-200/90 bg-white px-3 py-1.5 text-xs font-bold text-slate-800 shadow-xl"
            >
              {collapsed ? 'Mở rộng Sidebar (Ctrl+B)' : 'Thu gọn Sidebar (Ctrl+B)'}
              <Tooltip.Arrow className="fill-white" />
            </Tooltip.Content>
          </Tooltip.Portal>
        </Tooltip.Root>

        {/* Portal Brand Header */}
        <div
          className={cn(
            'relative flex h-16 items-center border-b border-slate-200/80 bg-white/95 backdrop-blur-md transition-all',
            collapsed ? 'justify-center px-0' : 'justify-between px-4',
          )}
        >
          <div className={cn('flex items-center gap-3 overflow-hidden', collapsed && 'justify-center')}>
            <div
              className={cn(
                'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white shadow-md',
                meta.iconBgClass,
              )}
            >
              <Sparkles className="h-4.5 w-4.5" />
            </div>
            <AnimatePresence initial={false}>
              {!collapsed && (
                <motion.div
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -8 }}
                  transition={{ duration: 0.15 }}
                  className="whitespace-nowrap"
                >
                  <p className="text-sm font-extrabold tracking-tight text-slate-900">{meta.portalTitle}</p>
                  <p className="text-[11px] font-medium text-slate-500">{meta.portalSubtitle}</p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Role Section Label */}
        {!collapsed && (
          <div className="px-4 pt-4 pb-1">
            <span className={cn('font-mono text-[10px] font-bold tracking-widest uppercase', meta.badgeTextClass)}>
              {meta.roleBadge} MENU
            </span>
          </div>
        )}

        {/* Role-Dedicated Navigation */}
        <nav className="flex-1 space-y-1.5 px-3 py-3 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;

            const btn = (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectSection(item.id)}
                className={cn(
                  'group relative flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left text-xs font-semibold transition-colors',
                  isActive
                    ? 'text-white'
                    : 'text-slate-600 hover:bg-slate-100/90 hover:text-slate-900',
                )}
              >
                {isActive && (
                  <motion.div
                    layoutId="sidebar-active-pill"
                    transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                    className={cn('absolute inset-0 rounded-xl shadow-md', meta.activePillClass)}
                  />
                )}
                <Icon
                  className={cn(
                    'relative z-10 h-4.5 w-4.5 shrink-0 transition-transform duration-150 group-hover:scale-105',
                    isActive ? 'text-white' : 'text-slate-400 group-hover:text-slate-700',
                  )}
                />
                <AnimatePresence initial={false}>
                  {!collapsed && (
                    <motion.div
                      initial={{ opacity: 0, width: 0 }}
                      animate={{ opacity: 1, width: 'auto' }}
                      exit={{ opacity: 0, width: 0 }}
                      transition={{ duration: 0.15 }}
                      className="relative z-10 flex flex-1 items-center justify-between overflow-hidden whitespace-nowrap"
                    >
                      <span className="truncate">{item.label}</span>
                      {item.badge !== undefined && (
                        <span
                          className={cn(
                            'ml-2 rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold',
                            isActive
                              ? 'bg-white/20 text-white'
                              : 'bg-slate-100 text-slate-600 ring-1 ring-slate-200',
                          )}
                        >
                          {item.badge}
                        </span>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </button>
            );

            if (!collapsed) return btn;

            return (
              <Tooltip.Root key={item.id}>
                <Tooltip.Trigger asChild>{btn}</Tooltip.Trigger>
                <Tooltip.Portal>
                  <Tooltip.Content
                    side="right"
                    sideOffset={10}
                    className="z-50 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-xl"
                  >
                    {item.label}
                    <Tooltip.Arrow className="fill-white" />
                  </Tooltip.Content>
                </Tooltip.Portal>
              </Tooltip.Root>
            );
          })}
        </nav>

        {/* Minimal Clean Sidebar Footer (No dark bulky card) */}
        <div className="border-t border-slate-200/80 p-3 bg-slate-50/60">
          <div className="flex items-center justify-between px-2 py-1 text-[11px] text-slate-400">
            {!collapsed ? (
              <>
                <span className="font-semibold text-slate-500">ATS Platform</span>
                <span className="font-mono text-[10px] text-slate-400">v3.0 · RBAC</span>
              </>
            ) : (
              <span className="mx-auto font-mono text-[10px] text-slate-400">v3</span>
            )}
          </div>
        </div>
      </motion.aside>
    </Tooltip.Provider>
  );
};
