import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Award,
  CheckCircle2,
  Clock,
  TrendingDown,
  TrendingUp,
  Users,
  XCircle,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { DashboardPayload, StudentAnalyzed } from '../types/academic';
import type { NavTab } from './LayoutShell';

interface DashboardOverviewProps {
  data: DashboardPayload;
  darkMode: boolean;
  onSelectStudent: (student: StudentAnalyzed) => void;
  onNavigate: (tab: NavTab) => void;
  onOpenAddStudent: () => void;
}

const GRADE_COLORS: Record<string, string> = {
  'A+': '#1D4ED8',
  A: '#2563EB',
  'B+': '#0EA5E9',
  B: '#38BDF8',
  C: '#F59E0B',
  D: '#FB923C',
  F: '#EF4444',
};

export const DashboardOverview: React.FC<DashboardOverviewProps> = ({
  data,
  darkMode,
  onSelectStudent,
  onNavigate,
  onOpenAddStudent,
}) => {
  const [selectedClass, setSelectedClass] = useState<string>('ALL');

  const filteredStudents = useMemo(() => {
    if (selectedClass === 'ALL') return data.students;
    return data.students.filter((s) => s.className === selectedClass);
  }, [data.students, selectedClass]);

  const comparisonChartData = useMemo(() => {
    return filteredStudents.slice(0, 12).map((s) => ({
      name: s.name.split(' ')[0] + (s.name.split(' ')[1] ? ` ${s.name.split(' ')[1][0]}.` : ''),
      fullName: s.name,
      rollNumber: s.rollNumber,
      percentage: s.percentage,
      grade: s.grade,
    }));
  }, [filteredStudents]);

  const subjectChartData = useMemo(() => {
    return data.subjectStats.map((st) => ({
      subject: st.name.length > 14 ? `${st.name.slice(0, 13)}…` : st.name,
      fullName: st.name,
      average: st.averagePercentage,
      highest: st.maxMarks > 0 ? Math.round((st.highestScore / st.maxMarks) * 1000) / 10 : 0,
      lowest: st.maxMarks > 0 ? Math.round((st.lowestScore / st.maxMarks) * 1000) / 10 : 0,
    }));
  }, [data.subjectStats]);

  const nonZeroGrades = useMemo(
    () => data.gradeDistribution.filter((g) => g.count > 0),
    [data.gradeDistribution]
  );

  const axisTickColor = darkMode ? '#94A3B8' : '#64748B';
  const gridColor = darkMode ? '#1E293B' : '#E2E8F0';

  if (data.students.length === 0) {
    return (
      <div className="rounded-xl border border-blue-100 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400">
          <Users className="h-6 w-6" />
        </div>
        <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
          No Student Records Yet
        </h2>
        <p className="mt-2 max-w-md mx-auto text-sm text-slate-500 dark:text-slate-400">
          Add your first student manually, upload a CSV or Excel marksheet, or load the sample dataset from the sidebar to see live cohort analytics.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={onOpenAddStudent}
            className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium transition-colors"
          >
            Add First Student
          </button>
          <button
            type="button"
            onClick={() => onNavigate('marks')}
            className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            Import CSV / Excel
          </button>
        </div>
      </div>
    );
  }

  const { summary } = data;

  const kpiCards = [
    {
      label: 'Total Students',
      value: String(summary.totalStudents),
      subtext: `${data.classes.length} active class groups`,
      icon: Users,
      tone: 'text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/50',
    },
    {
      label: 'Average Marks',
      value: `${summary.averageMarks}`,
      subtext: `${summary.averagePercentage}% cohort mean`,
      icon: TrendingUp,
      tone: 'text-sky-600 dark:text-sky-400 bg-sky-50 dark:bg-sky-950/50',
    },
    {
      label: 'Highest Marks',
      value: `${summary.highestMarks}`,
      subtext: `${summary.highestStudentName} (${summary.highestPercentage}%)`,
      icon: Award,
      tone: 'text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/50',
    },
    {
      label: 'Lowest Marks',
      value: `${summary.lowestMarks}`,
      subtext: `${summary.lowestStudentName} (${summary.lowestPercentage}%)`,
      icon: TrendingDown,
      tone: 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/50',
    },
    {
      label: 'Pass Percentage',
      value: `${summary.passPercentage}%`,
      subtext: `${summary.passCount} of ${summary.totalStudents} passed`,
      icon: CheckCircle2,
      tone: 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50',
    },
    {
      label: 'Fail Percentage',
      value: `${summary.failPercentage}%`,
      subtext: `${summary.failCount} requiring support`,
      icon: XCircle,
      tone: 'text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/50',
    },
  ];

  return (
    <div className="space-y-6">
      {/* 6 KPI Stat Cards */}
      <section aria-label="Key Performance Indicators" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-xl border border-blue-100/90 dark:border-slate-800 bg-gradient-to-br from-white to-blue-50/35 dark:from-slate-900 dark:to-slate-900 p-4 transition-colors hover:border-blue-200 dark:hover:border-slate-700"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {card.label}
                </span>
                <span className={`flex h-7 w-7 items-center justify-center rounded-lg ${card.tone}`}>
                  <Icon className="h-3.5 w-3.5" />
                </span>
              </div>
              <div className="mt-2.5 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                {card.value}
              </div>
              <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 truncate" title={card.subtext}>
                {card.subtext}
              </div>
            </div>
          );
        })}
      </section>

      {/* Primary Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Subject-wise Average Marks Chart */}
        <div className="lg:col-span-2 rounded-xl border border-blue-100/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Subject-Wise Average Performance
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Cohort average percentage alongside subject highest and lowest scores
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('visualizations')}
              className="flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap"
            >
              <span>Full Charts</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={subjectChartData} margin={{ top: 10, right: 12, left: -12, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="subject" tick={{ fill: axisTickColor, fontSize: 12 }} axisLine={{ stroke: gridColor }} />
                <YAxis domain={[0, 100]} tick={{ fill: axisTickColor, fontSize: 12 }} axisLine={false} tickFormatter={(v) => `${v}%`} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: darkMode ? '#0F172A' : '#FFFFFF',
                    borderColor: darkMode ? '#1E293B' : '#DBEAFE',
                    borderRadius: '0.5rem',
                    fontSize: '12px',
                    color: darkMode ? '#F1F5F9' : '#0F172A',
                  }}
                  formatter={(value: unknown, name: unknown) => [`${value}%`, String(name)]}
                  labelFormatter={(_, payload) => payload?.[0]?.payload?.fullName ?? ''}
                />
                <ReferenceLine y={data.gradingConfig.passPercentage} stroke="#EF4444" strokeDasharray="4 4" />
                <Bar dataKey="average" name="Class Average" fill="#2563EB" radius={[4, 4, 0, 0]} maxBarSize={36} />
                <Bar dataKey="highest" name="Highest" fill="#0EA5E9" radius={[4, 4, 0, 0]} maxBarSize={24} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Grade Distribution Pie Chart */}
        <div className="rounded-xl border border-blue-100/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Grade Distribution
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Cohort spread across configured grade tiers
            </p>
          </div>
          <div className="h-52 w-full mt-2">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={nonZeroGrades}
                  dataKey="count"
                  nameKey="grade"
                  cx="50%"
                  cy="50%"
                  innerRadius={48}
                  outerRadius={78}
                  paddingAngle={2}
                >
                  {nonZeroGrades.map((entry) => (
                    <Cell key={entry.grade} fill={GRADE_COLORS[entry.grade] ?? '#64748B'} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: darkMode ? '#0F172A' : '#FFFFFF',
                    borderColor: darkMode ? '#1E293B' : '#DBEAFE',
                    borderRadius: '0.5rem',
                    fontSize: '12px',
                  }}
                  formatter={(value: unknown, _name: unknown, item: { payload?: { grade?: string; label?: string; percentage?: number } }) => [
                    `${value} students (${item?.payload?.percentage ?? 0}%)`,
                    `Grade ${item?.payload?.grade ?? ''} · ${item?.payload?.label ?? ''}`,
                  ]}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
            {data.gradeDistribution.map((g) => (
              <div key={g.grade} className="flex items-center justify-between py-0.5">
                <span className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                  <span
                    className="h-2.5 w-2.5 rounded-xs shrink-0"
                    style={{ backgroundColor: GRADE_COLORS[g.grade] ?? '#64748B' }}
                  />
                  <span className="font-medium">{g.grade}</span>
                </span>
                <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {g.count} ({g.percentage}%)
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Student Performance Comparison Chart */}
      <div className="rounded-xl border border-blue-100/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Student Performance Comparison
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Individual overall percentage benchmarked against cohort average ({summary.averagePercentage}%)
            </p>
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="overview-class-filter" className="text-xs text-slate-500 dark:text-slate-400">
              Class:
            </label>
            <select
              id="overview-class-filter"
              value={selectedClass}
              onChange={(e) => setSelectedClass(e.target.value)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="ALL">All Classes ({data.students.length})</option>
              {data.classes.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={comparisonChartData} margin={{ top: 10, right: 12, left: -12, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
              <XAxis dataKey="name" tick={{ fill: axisTickColor, fontSize: 12 }} axisLine={{ stroke: gridColor }} />
              <YAxis domain={[0, 100]} tick={{ fill: axisTickColor, fontSize: 12 }} axisLine={false} tickFormatter={(v) => `${v}%`} />
              <Tooltip
                contentStyle={{
                  backgroundColor: darkMode ? '#0F172A' : '#FFFFFF',
                  borderColor: darkMode ? '#1E293B' : '#DBEAFE',
                  borderRadius: '0.5rem',
                  fontSize: '12px',
                }}
                formatter={(value: unknown) => [`${value}%`, 'Overall Percentage']}
                labelFormatter={(_, payload) => {
                  const p = payload?.[0]?.payload;
                  return p ? `${p.fullName} (${p.rollNumber}) · Grade ${p.grade}` : '';
                }}
              />
              <ReferenceLine
                y={summary.averagePercentage}
                stroke="#0284C7"
                strokeDasharray="4 4"
                label={{ value: `Avg ${summary.averagePercentage}%`, position: 'right', fill: axisTickColor, fontSize: 11 }}
              />
              <Bar dataKey="percentage" radius={[4, 4, 0, 0]} maxBarSize={38}>
                {comparisonChartData.map((entry) => (
                  <Cell
                    key={entry.rollNumber}
                    fill={
                      entry.percentage < data.gradingConfig.passPercentage
                        ? '#EF4444'
                        : entry.percentage >= summary.averagePercentage
                        ? '#2563EB'
                        : '#60A5FA'
                    }
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Bottom Three Columns: Top 5, Needs Improvement, Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Top 5 Performing Students */}
        <div className="rounded-xl border border-blue-100/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Top 5 Performing Students
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('students')}
              className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
            >
              View All
            </button>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {data.topStudents.map((student) => (
              <button
                key={student.id}
                type="button"
                onClick={() => onSelectStudent(student)}
                className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-blue-50/40 dark:hover:bg-slate-800/40 px-2 -mx-2 rounded-lg transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="font-mono text-xs font-semibold w-6 text-blue-600 dark:text-blue-400 tabular-nums">
                    #{student.rank}
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 dark:text-white truncate">
                      {student.name}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {student.rollNumber} · {student.className}
                    </div>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-mono text-sm font-semibold tabular-nums text-slate-900 dark:text-white">
                    {student.percentage}%
                  </div>
                  <div className="text-xs font-medium text-blue-600 dark:text-blue-400">
                    Grade {student.grade}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Students Requiring Improvement */}
        <div className="rounded-xl border border-blue-100/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Students Requiring Improvement
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('insights')}
              className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
            >
              Analyze
            </button>
          </div>
          {data.studentsNeedingImprovement.length === 0 ? (
            <div className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
              All students are currently scoring at or above 60% with no failing subjects.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.studentsNeedingImprovement.slice(0, 5).map((student) => (
                <button
                  key={student.id}
                  type="button"
                  onClick={() => onSelectStudent(student)}
                  className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-rose-50/40 dark:hover:bg-slate-800/40 px-2 -mx-2 rounded-lg transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      {!student.passed && (
                        <AlertTriangle className="h-3.5 w-3.5 text-rose-500 shrink-0" />
                      )}
                      <span className="text-sm font-medium text-slate-900 dark:text-white truncate">
                        {student.name}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {student.weaknesses.length > 0
                        ? `Focus: ${student.weaknesses.map((w) => w.subjectName).join(', ')}`
                        : `${student.rollNumber} · ${student.className}`}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div
                      className={`font-mono text-sm font-semibold tabular-nums ${
                        student.passed ? 'text-amber-600 dark:text-amber-400' : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {student.percentage}%
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {student.passed ? 'Borderline' : 'Needs Support'}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Recent Activity Feed */}
        <div className="rounded-xl border border-blue-100/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Recent Activity
            </h2>
            <Clock className="h-4 w-4 text-slate-400" />
          </div>
          <div className="space-y-3.5 max-h-72 overflow-y-auto pr-1">
            {data.activities.slice(0, 7).map((act) => (
              <div key={act.id} className="pb-3 border-b border-slate-100 dark:border-slate-800 last:border-b-0 last:pb-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    {act.action}
                  </span>
                  <span className="font-mono text-[11px] text-slate-400 dark:text-slate-500 shrink-0">
                    {new Date(act.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {act.details}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
