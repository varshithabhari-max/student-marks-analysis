import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { DashboardPayload } from '../types/academic';

interface VisualizationsViewProps {
  data: DashboardPayload;
  darkMode: boolean;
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

const SERIES_COLORS = ['#2563EB', '#0EA5E9', '#8B5CF6', '#10B981'];

export const VisualizationsView: React.FC<VisualizationsViewProps> = ({ data, darkMode }) => {
  const [studentAId, setStudentAId] = useState<number>(() => data.students[0]?.id ?? 0);
  const [studentBId, setStudentBId] = useState<number>(() => data.students[Math.min(4, Math.max(0, data.students.length - 1))]?.id ?? 0);
  const [metricMode, setMetricMode] = useState<'percentage' | 'raw'>('percentage');

  const axisTickColor = darkMode ? '#94A3B8' : '#64748B';
  const gridColor = darkMode ? '#1E293B' : '#E2E8F0';
  const tooltipStyle = {
    backgroundColor: darkMode ? '#0F172A' : '#FFFFFF',
    borderColor: darkMode ? '#1E293B' : '#DBEAFE',
    borderRadius: '0.5rem',
    fontSize: '12px',
    color: darkMode ? '#F1F5F9' : '#0F172A',
  };

  const subjectData = useMemo(() => {
    return data.subjectStats.map((st) => ({
      name: st.name.length > 13 ? `${st.name.slice(0, 12)}…` : st.name,
      fullName: st.name,
      average: metricMode === 'percentage' ? st.averagePercentage : st.averageScore,
      highest:
        metricMode === 'percentage'
          ? st.maxMarks > 0
            ? Math.round((st.highestScore / st.maxMarks) * 1000) / 10
            : 0
          : st.highestScore,
      lowest:
        metricMode === 'percentage'
          ? st.maxMarks > 0
            ? Math.round((st.lowestScore / st.maxMarks) * 1000) / 10
            : 0
          : st.lowestScore,
    }));
  }, [data.subjectStats, metricMode]);

  const nonZeroGrades = useMemo(
    () => data.gradeDistribution.filter((g) => g.count > 0),
    [data.gradeDistribution]
  );

  const trendData = useMemo(() => {
    return data.classTrends.map((pt) => ({
      term: pt.termLabel,
      Overall: pt.overallAverage,
      ...pt.byClass,
    }));
  }, [data.classTrends]);

  const studentA = useMemo(
    () => data.students.find((s) => s.id === studentAId) ?? data.students[0],
    [data.students, studentAId]
  );
  const studentB = useMemo(
    () => data.students.find((s) => s.id === studentBId) ?? data.students[1] ?? data.students[0],
    [data.students, studentBId]
  );

  const comparisonRadarData = useMemo(() => {
    return data.subjectStats.map((st) => {
      const sAScore = studentA?.marks[st.subjectId];
      const sBScore = studentB?.marks[st.subjectId];
      return {
        subject: st.name.length > 12 ? `${st.name.slice(0, 11)}…` : st.name,
        fullSubject: st.name,
        ClassAvg: st.averagePercentage,
        StudentA:
          typeof sAScore === 'number' && st.maxMarks > 0
            ? Math.round((sAScore / st.maxMarks) * 1000) / 10
            : 0,
        StudentB:
          typeof sBScore === 'number' && st.maxMarks > 0
            ? Math.round((sBScore / st.maxMarks) * 1000) / 10
            : 0,
      };
    });
  }, [data.subjectStats, studentA, studentB]);

  if (data.students.length === 0) {
    return (
      <div className="rounded-xl border border-blue-100 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center text-sm text-slate-500 dark:text-slate-400">
        Add student records or upload a dataset to explore interactive charts.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Row 1: Subject Bar Chart & Grade Pie Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-xl border border-blue-100/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Subject-Wise Marks Benchmark
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Bar chart comparing lowest, average, and highest marks per subject
              </p>
            </div>
            <div className="flex items-center p-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs">
              <button
                type="button"
                onClick={() => setMetricMode('percentage')}
                className={`px-3 py-1 rounded-md font-medium ${
                  metricMode === 'percentage'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                Percentage (%)
              </button>
              <button
                type="button"
                onClick={() => setMetricMode('raw')}
                className={`px-3 py-1 rounded-md font-medium ${
                  metricMode === 'raw'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                Raw Score
              </button>
            </div>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={subjectData} margin={{ top: 10, right: 12, left: -12, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="name" tick={{ fill: axisTickColor, fontSize: 12 }} />
                <YAxis tick={{ fill: axisTickColor, fontSize: 12 }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="lowest" name="Lowest" fill="#94A3B8" radius={[3, 3, 0, 0]} maxBarSize={22} />
                <Bar dataKey="average" name="Average" fill="#2563EB" radius={[3, 3, 0, 0]} maxBarSize={22} />
                <Bar dataKey="highest" name="Highest" fill="#0EA5E9" radius={[3, 3, 0, 0]} maxBarSize={22} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-blue-100/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Grade Distribution
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-2">
            Proportion of students across grading tiers
          </p>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={nonZeroGrades}
                  dataKey="count"
                  nameKey="grade"
                  cx="50%"
                  cy="50%"
                  outerRadius={82}
                  label={({ name, percent }) => `${name ?? ''} ${((percent ?? 0) * 100).toFixed(0)}%`}
                >
                  {nonZeroGrades.map((g) => (
                    <Cell key={g.grade} fill={GRADE_COLORS[g.grade] ?? '#64748B'} />
                  ))}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Row 2: Performance Trend Line Chart & Marks Histogram */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-blue-100/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Multi-Term Performance Trends
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Recorded assessment progression across terms by class and cohort overall
          </p>
          {trendData.length <= 1 ? (
            <div className="h-64 flex items-center justify-center text-xs text-slate-400">
              Add historical term scores to student profiles to view multi-term trend lines.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trendData} margin={{ top: 10, right: 16, left: -12, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis dataKey="term" tick={{ fill: axisTickColor, fontSize: 12 }} />
                  <YAxis domain={[0, 100]} tick={{ fill: axisTickColor, fontSize: 12 }} tickFormatter={(v) => `${v}%`} />
                  <Tooltip contentStyle={tooltipStyle} formatter={(v: unknown) => `${v}%`} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Line type="monotone" dataKey="Overall" stroke="#1D4ED8" strokeWidth={2.5} dot={{ r: 4 }} />
                  {data.classes.slice(0, 3).map((cls, idx) => (
                    <Line
                      key={cls}
                      type="monotone"
                      dataKey={cls}
                      stroke={SERIES_COLORS[(idx + 1) % SERIES_COLORS.length]}
                      strokeWidth={1.8}
                      strokeDasharray="4 2"
                      dot={{ r: 3 }}
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-blue-100/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Marks Distribution Histogram
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Frequency of students grouped into percentage score intervals
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.histogram} barCategoryGap={2} margin={{ top: 10, right: 12, left: -12, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="range" tick={{ fill: axisTickColor, fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fill: axisTickColor, fontSize: 12 }} />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(v: unknown) => [`${v} students`, 'Count']}
                />
                <Bar dataKey="count" name="Students" fill="#0EA5E9" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Row 3: Individual Student Comparison Chart (Radar + Bar) */}
      <div className="rounded-xl border border-blue-100/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Individual Student Subject Comparison
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Compare any two students directly against the cohort subject average
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-500 dark:text-slate-400">Student A:</span>
              <select
                value={studentA?.id ?? ''}
                onChange={(e) => setStudentAId(Number(e.target.value))}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-medium"
              >
                {data.students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.percentage}%)
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-500 dark:text-slate-400">Student B:</span>
              <select
                value={studentB?.id ?? ''}
                onChange={(e) => setStudentBId(Number(e.target.value))}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-medium"
              >
                {data.students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.percentage}%)
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={comparisonRadarData}>
                <PolarGrid stroke={gridColor} />
                <PolarAngleAxis dataKey="subject" tick={{ fill: axisTickColor, fontSize: 11 }} />
                <PolarRadiusAxis domain={[0, 100]} tick={{ fill: axisTickColor, fontSize: 10 }} />
                <Radar
                  name="Class Average"
                  dataKey="ClassAvg"
                  stroke="#94A3B8"
                  fill="#94A3B8"
                  fillOpacity={0.18}
                />
                {studentA && (
                  <Radar
                    name={studentA.name}
                    dataKey="StudentA"
                    stroke="#2563EB"
                    fill="#2563EB"
                    fillOpacity={0.28}
                  />
                )}
                {studentB && (
                  <Radar
                    name={studentB.name}
                    dataKey="StudentB"
                    stroke="#0EA5E9"
                    fill="#0EA5E9"
                    fillOpacity={0.22}
                  />
                )}
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Tooltip contentStyle={tooltipStyle} />
              </RadarChart>
            </ResponsiveContainer>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={comparisonRadarData} margin={{ top: 10, right: 12, left: -12, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="subject" tick={{ fill: axisTickColor, fontSize: 11 }} />
                <YAxis domain={[0, 100]} tick={{ fill: axisTickColor, fontSize: 11 }} tickFormatter={(v) => `${v}%`} />
                <Tooltip contentStyle={tooltipStyle} formatter={(v: unknown) => `${v}%`} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                {studentA && <Bar dataKey="StudentA" name={studentA.name} fill="#2563EB" radius={[3, 3, 0, 0]} />}
                {studentB && <Bar dataKey="StudentB" name={studentB.name} fill="#0EA5E9" radius={[3, 3, 0, 0]} />}
                <Bar dataKey="ClassAvg" name="Class Avg" fill="#94A3B8" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};
