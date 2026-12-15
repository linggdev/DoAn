import {
  AlertTriangle,
  BarChart3,
  Briefcase,
  CheckCircle2,
  Clock,
  Mail,
  TrendingUp,
  Users,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ModernSelect } from '@/components/animate-ui/modern-select';
import {
  CandidateCardData,
  computeCandidateMetrics,
  EmailOutboxItem,
  JobItem,
} from '@/lib/store';
import { cn } from '@/lib/utils';

interface AnalyticsDashboardProps {
  jobs: JobItem[];
  selectedJob: JobItem;
  candidates: CandidateCardData[];
  emailOutbox: EmailOutboxItem[];
  onSelectJobId: (jobId: number) => void;
}

const FUNNEL_COLORS = ['#2563eb', '#4f46e5', '#7c3aed', '#0891b2', '#059669', '#10b981'];

/** Split Vietnamese stage names cleanly across at most 2 lines so Recharts never hides bars. */
const CustomFunnelXAxisTick: React.FC<{
  x?: number;
  y?: number;
  payload?: { value?: string };
}> = ({ x = 0, y = 0, payload }) => {
  const raw = payload?.value ?? '';
  const words = raw.trim().split(/\s+/);
  let line1 = raw;
  let line2 = '';

  if (words.length >= 3) {
    const mid = Math.ceil(words.length / 2);
    line1 = words.slice(0, mid).join(' ');
    line2 = words.slice(mid).join(' ');
  }

  return (
    <g transform={`translate(${x},${y})`}>
      <text
        x={0}
        y={14}
        textAnchor="middle"
        fill="#475569"
        fontSize={11}
        fontWeight={600}
      >
        <tspan x={0} dy={0}>
          {line1}
        </tspan>
        {line2 && (
          <tspan x={0} dy={14}>
            {line2}
          </tspan>
        )}
      </text>
    </g>
  );
};

/**
 * Biểu đồ Phễu Chuyển Đổi Lũy Kế & Average Time-to-Hire (Spec 005 — D17, S5.10, S5.11).
 */
export const AnalyticsDashboard: React.FC<AnalyticsDashboardProps> = ({
  jobs,
  selectedJob,
  candidates,
  emailOutbox,
  onSelectJobId,
}) => {
  const [scopeMode, setScopeMode] = useState<'SELECTED_JOB' | 'ALL_JOBS'>('SELECTED_JOB');

  const scopedCandidates = useMemo(
    () =>
      scopeMode === 'ALL_JOBS'
        ? candidates
        : candidates.filter((c) => c.jobId === selectedJob.id),
    [scopeMode, candidates, selectedJob.id],
  );

  const scopedJobs = useMemo(
    () => (scopeMode === 'ALL_JOBS' ? jobs : [selectedJob]),
    [scopeMode, jobs, selectedJob],
  );

  // Average Time-to-Hire từ appliedAt -> HIRED log (hoặc appliedDaysAgo cho demo/HIRED)
  const avgTimeToHire = useMemo(() => {
    const hired = scopedCandidates.filter((c) => c.stageCode === 'HIRED');
    if (hired.length === 0) return null;
    const totalDays = hired.reduce((sum, c) => {
      const appliedMs = Date.parse(c.appliedAt);
      const hiredLog = c.logs.find((l) => l.toStageCode === 'HIRED');
      const hiredMs = hiredLog ? Date.parse(hiredLog.createdAt) : NaN;
      if (!Number.isNaN(appliedMs) && !Number.isNaN(hiredMs) && hiredMs >= appliedMs) {
        return sum + Math.max(1, (hiredMs - appliedMs) / 86_400_000);
      }
      return sum + Math.max(1, c.appliedDaysAgo || 12);
    }, 0);
    return Math.round((totalDays / hired.length) * 10) / 10;
  }, [scopedCandidates]);

  // Historical Conversion Funnel dựa trên DISTINCT application_id từng bước vào mỗi stage_code (D17)
  const funnelData = useMemo(() => {
    const stagePool =
      scopeMode === 'ALL_JOBS'
        ? Array.from(
          jobs
            .flatMap((j) => j.stages)
            .filter((s) => s.enabled && s.code !== 'REJECTED')
            .reduce((map, s) => {
              if (!map.has(s.code)) map.set(s.code, s);
              return map;
            }, new Map<string, JobItem['stages'][number]>())
            .values(),
        ).sort((a, b) => a.order - b.order)
        : selectedJob.stages.filter((s) => s.enabled && s.code !== 'REJECTED');

    const totalApplied = Math.max(1, scopedCandidates.length);
    return stagePool.map((st, idx) => {
      const reachedCount = scopedCandidates.filter(
        (c) => c.logs.some((l) => l.toStageCode === st.code) || c.stageCode === st.code,
      ).length;
      const conversionPct = Math.round((reachedCount / totalApplied) * 1000) / 10;
      return {
        code: st.code,
        name: st.name,
        order: st.order,
        reachedCount,
        conversionPct,
        color: FUNNEL_COLORS[idx % FUNNEL_COLORS.length],
      };
    });
  }, [scopeMode, jobs, selectedJob.stages, scopedCandidates]);

  const headcountSummary = useMemo(() => {
    const headcount = scopedJobs.reduce((acc, j) => acc + j.headcount, 0);
    const filled = scopedJobs.reduce((acc, j) => acc + j.filledCount, 0);
    return {
      headcount,
      filled,
      pct: headcount > 0 ? Math.round((filled / headcount) * 100) : 0,
    };
  }, [scopedJobs]);

  const pendingCalibrations = useMemo(() => {
    return scopedCandidates.filter((c) => {
      const job = jobs.find((j) => j.id === c.jobId) ?? selectedJob;
      const m = computeCandidateMetrics(c, job.criteria);
      return m.hasVarianceAlert && !c.calibrated;
    }).length;
  }, [scopedCandidates, jobs, selectedJob]);

  const departmentBreakdown = useMemo(() => {
    const map = new Map<string, { department: string; active: number; hired: number; rejected: number }>();
    for (const c of scopedCandidates) {
      const job = jobs.find((j) => j.id === c.jobId) ?? selectedJob;
      const key = job.department;
      const cur = map.get(key) ?? { department: key, active: 0, hired: 0, rejected: 0 };
      if (c.stageCode === 'HIRED') cur.hired += 1;
      else if (c.stageCode === 'REJECTED') cur.rejected += 1;
      else cur.active += 1;
      map.set(key, cur);
    }
    return Array.from(map.values());
  }, [scopedCandidates, jobs, selectedJob]);

  return (
    <div className="space-y-5">
      {/* Analytics Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-xs">
            <BarChart3 className="h-4.5 w-4.5" />
          </div>
          <div>
            <h2 className="text-sm font-extrabold text-slate-900">
              Báo Cáo Phễu Chuyển Đổi & Thời Gian Tuyển Dụng
            </h2>
            <p className="text-xs text-slate-500">
              Thống kê lũy kế số lượng ứng viên từng bước qua mỗi vòng tuyển dụng.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <ModernSelect<'SELECTED_JOB' | 'ALL_JOBS'>
            value={scopeMode}
            onChange={(val) => setScopeMode(val)}
            options={[
              { value: 'SELECTED_JOB', label: 'Theo Job đang chọn' },
              { value: 'ALL_JOBS', label: `Toàn hệ thống (${jobs.length} Jobs)` },
            ]}
            triggerClassName="rounded-2xl py-1.5 text-xs"
          />

          {scopeMode === 'SELECTED_JOB' && (
            <ModernSelect<number>
              value={selectedJob.id}
              onChange={(val) => onSelectJobId(Number(val))}
              options={jobs.map((j) => ({
                value: j.id,
                label: `#${j.id} ${j.title}`,
                badge: `${j.filledCount}/${j.headcount}`,
              }))}
              triggerClassName="rounded-2xl py-1.5 text-xs"
            />
          )}
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Tổng hồ sơ đầu vào</span>
            <Users className="h-4 w-4 text-blue-600" />
          </div>
          <p className="mt-2 font-mono text-2xl font-extrabold text-blue-600 tabular-nums">
            {scopedCandidates.length} hồ sơ
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            Quét trùng tự động theo Email & Số điện thoại
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Thời Gian Tuyển Trung Bình</span>
            <Clock className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 font-mono text-2xl font-extrabold text-emerald-600 tabular-nums">
            {avgTimeToHire !== null ? `${avgTimeToHire} ngày` : 'Chưa có dữ liệu'}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            Tính từ lúc nộp hồ sơ đến khi trúng tuyển
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Tiến độ Định biên</span>
            <Briefcase className="h-4 w-4 text-indigo-600" />
          </div>
          <p className="mt-2 font-mono text-2xl font-extrabold text-slate-900 tabular-nums">
            {headcountSummary.filled} / {headcountSummary.headcount}{' '}
            <span className="text-sm font-bold text-indigo-600">({headcountSummary.pct}%)</span>
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            Tự động đóng vị trí khi tuyển đủ chỉ tiêu
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Hiệu chuẩn / Email thông báo</span>
            {pendingCalibrations > 0 ? (
              <AlertTriangle className="h-4 w-4 text-amber-500" />
            ) : (
              <Mail className="h-4 w-4 text-indigo-500" />
            )}
          </div>
          <p
            className={cn(
              'mt-2 font-mono text-2xl font-extrabold tabular-nums',
              pendingCalibrations > 0 ? 'text-amber-600' : 'text-emerald-600',
            )}
          >
            {pendingCalibrations} chờ xử lý
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            Đã gửi {emailOutbox.length} email thông báo & .ics
          </p>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Main Recharts Conversion Funnel BarChart */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-7">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
                <TrendingUp className="h-4 w-4 text-blue-600" />
                Phễu Chuyển Đổi Lũy Kế
              </h3>
              <p className="text-xs text-slate-500">
                Số ứng viên từng đi qua mỗi vòng & tỷ lệ chuyển đổi (%)
              </p>
            </div>
          </div>

          <div className="mt-4 h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={funnelData} margin={{ top: 14, right: 16, left: -12, bottom: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="name"
                  interval={0}
                  height={44}
                  tick={<CustomFunnelXAxisTick />}
                  axisLine={{ stroke: '#cbd5e1' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  domain={[0, (dataMax: number) => Math.max(dataMax + 1, 2)]}
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: '#f1f5f9' }}
                  contentStyle={{
                    borderRadius: '12px',
                    borderColor: '#cbd5e1',
                    fontSize: '12px',
                    boxShadow: '0 10px 25px -5px rgb(15 23 42 / 0.1)',
                  }}
                  formatter={(value: unknown, _name: unknown, props: any) => [
                    `${value} ứng viên (${props?.payload?.conversionPct ?? 0}%)`,
                    props?.payload?.code ?? 'Số lượng',
                  ]}
                />
                <Bar dataKey="reachedCount" radius={[8, 8, 0, 0]} maxBarSize={52}>
                  {funnelData.map((entry) => (
                    <Cell key={entry.code} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Department Breakdown & Stage Conversion Table */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5 space-y-4">
          <div>
            <h3 className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              Chi Tiết Tỷ Lệ Chuyển Đổi Từng Vòng
            </h3>
            <p className="text-xs text-slate-500">
              Đối chiếu Drop-off giữa các vòng của phễu tuyển dụng
            </p>
          </div>

          <div className="space-y-2.5">
            {funnelData.map((st) => (
              <div key={st.code} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-semibold text-slate-800">
                    {st.order}. {st.name}{' '}
                    <span className="font-mono text-[10px] text-slate-400">({st.code})</span>
                  </span>
                  <span className="font-mono font-bold text-slate-700 tabular-nums">
                    {st.reachedCount} ({st.conversionPct}%)
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${Math.min(100, st.conversionPct)}%`,
                      backgroundColor: st.color,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>

          {departmentBreakdown.length > 0 && (
            <div className="border-t border-slate-100 pt-3">
              <p className="mb-2 text-[11px] font-bold tracking-wide text-slate-500 uppercase">
                Phân Bổ Theo Phòng Ban
              </p>
              <div className="space-y-1.5">
                {departmentBreakdown.map((dept) => (
                  <div
                    key={dept.department}
                    className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs"
                  >
                    <span className="font-semibold text-slate-800">{dept.department}</span>
                    <div className="flex items-center gap-2 font-mono text-[11px] tabular-nums">
                      <span className="rounded bg-blue-100 px-1.5 py-0.5 font-bold text-blue-700">
                        Đang xử lý: {dept.active}
                      </span>
                      <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-bold text-emerald-700">
                        HIRED: {dept.hired}
                      </span>
                      <span
                        className={cn(
                          'rounded px-1.5 py-0.5 font-bold',
                          dept.rejected > 0
                            ? 'bg-red-100 text-red-700'
                            : 'bg-slate-200 text-slate-600',
                        )}
                      >
                        Loại: {dept.rejected}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

