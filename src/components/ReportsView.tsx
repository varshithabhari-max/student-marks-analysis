import React, { useMemo, useState } from 'react';
import { Award, Download, FileSpreadsheet, FileText, Search } from 'lucide-react';
import type { DashboardPayload } from '../types/academic';
import {
  exportCohortToCsv,
  exportCohortToExcel,
  exportStudentReportCsv,
  exportStudentReportPdf,
} from '../utils/exportUtils';

interface ReportsViewProps {
  data: DashboardPayload;
}

export const ReportsView: React.FC<ReportsViewProps> = ({ data }) => {
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<number>(() => data.students[0]?.id ?? 0);

  const filteredList = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return data.students;
    return data.students.filter(
      (s) => s.name.toLowerCase().includes(q) || s.rollNumber.toLowerCase().includes(q)
    );
  }, [data.students, search]);

  const activeStudent = useMemo(
    () => data.students.find((s) => s.id === selectedId) ?? data.students[0] ?? null,
    [data.students, selectedId]
  );

  const statMap = useMemo(
    () => new Map(data.subjectStats.map((st) => [st.subjectId, st])),
    [data.subjectStats]
  );

  if (data.students.length === 0) {
    return (
      <div className="rounded-xl border border-blue-100 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center text-sm text-slate-500 dark:text-slate-400">
        No student records available to generate reports. Add students or import a dataset first.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Cohort Export Bar */}
      <div className="rounded-xl border border-blue-100/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
            Full Cohort Export
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Export all {data.students.length} analyzed student records, ranks, totals, and grades
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => exportCohortToCsv(data.students, data.subjects)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-blue-600" />
            Export Cohort CSV
          </button>
          <button
            type="button"
            onClick={() => exportCohortToExcel(data.students, data.subjects)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-sky-600" />
            Export Cohort Excel
          </button>
        </div>
      </div>

      {/* Split Layout: Student Selector + Report Card */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Left: Student Selector */}
        <div className="rounded-xl border border-blue-100/90 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="p-3.5 border-b border-slate-100 dark:border-slate-800">
            <div className="relative">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Select student..."
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pl-9 pr-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[540px] overflow-y-auto">
            {filteredList.map((s) => {
              const selected = activeStudent?.id === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSelectedId(s.id)}
                  className={`w-full px-4 py-3 text-left flex items-center justify-between gap-2 transition-colors ${
                    selected
                      ? 'bg-blue-50 dark:bg-blue-950/50'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                      {s.name}
                    </div>
                    <div className="text-[11px] font-mono text-slate-400 truncate">
                      {s.rollNumber} · {s.className}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono text-xs font-bold tabular-nums text-blue-600 dark:text-blue-400">
                      {s.percentage}%
                    </div>
                    <div className="text-[11px] text-slate-400">Grade {s.grade}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Report Preview */}
        {activeStudent && (
          <div className="lg:col-span-2 rounded-xl border border-blue-100/90 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            {/* Report Header */}
            <div className="bg-gradient-to-r from-blue-700 to-sky-600 px-6 py-5 text-white flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-xs text-blue-100">
                  <FileText className="h-3.5 w-3.5" />
                  <span>Individual Student Performance Report</span>
                </div>
                <h2 className="font-display text-xl font-bold mt-1">{activeStudent.name}</h2>
                <div className="text-xs text-blue-100 mt-0.5">
                  {activeStudent.rollNumber} · {activeStudent.className} · {activeStudent.department}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    exportStudentReportCsv(activeStudent, data.subjects, data.subjectStats)
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-medium transition-colors"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                  CSV
                </button>
                <button
                  type="button"
                  onClick={() =>
                    exportStudentReportPdf(
                      activeStudent,
                      data.subjects,
                      data.subjectStats,
                      data.gradingConfig
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white text-blue-700 hover:bg-blue-50 text-xs font-semibold transition-colors shadow-xs"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download PDF
                </button>
              </div>
            </div>

            <div className="p-6 space-y-6">
              {/* Metrics Row */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Total Marks</div>
                  <div className="mt-1 font-mono text-base font-bold tabular-nums text-slate-900 dark:text-white">
                    {activeStudent.totalMarks} / {activeStudent.totalMaxMarks}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Percentage</div>
                  <div className="mt-1 font-mono text-base font-bold tabular-nums text-blue-600 dark:text-blue-400">
                    {activeStudent.percentage}%
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Grade &amp; GPA</div>
                  <div className="mt-1 font-mono text-base font-bold tabular-nums text-slate-900 dark:text-white">
                    {activeStudent.grade}{' '}
                    <span className="text-xs font-normal text-slate-400">
                      ({activeStudent.gpa.toFixed(1)})
                    </span>
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Class Rank</div>
                  <div className="mt-1 flex items-center gap-1.5 font-mono text-base font-bold tabular-nums text-slate-900 dark:text-white">
                    <Award className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                    #{activeStudent.rank} of {data.students.length}
                  </div>
                </div>
              </div>

              {/* Subject Marks Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400">
                      <th className="py-2.5 px-3">Subject</th>
                      <th className="py-2.5 px-3 text-right">Score</th>
                      <th className="py-2.5 px-3 text-right">Student %</th>
                      <th className="py-2.5 px-3 text-right">Class Avg %</th>
                      <th className="py-2.5 px-3 text-right">Diff</th>
                      <th className="py-2.5 px-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {data.subjects.map((subj) => {
                      const score = activeStudent.marks[subj.id];
                      const pct =
                        typeof score === 'number' && subj.maxMarks > 0
                          ? Math.round((score / subj.maxMarks) * 1000) / 10
                          : 0;
                      const avgPct = statMap.get(subj.id)?.averagePercentage ?? 0;
                      const diff = Math.round((pct - avgPct) * 10) / 10;
                      const passMark = (data.gradingConfig.passPercentage / 100) * subj.maxMarks;
                      const subjPassed = typeof score === 'number' && score >= passMark;

                      return (
                        <tr key={subj.id}>
                          <td className="py-2.5 px-3 font-medium text-slate-900 dark:text-white">
                            {subj.name}{' '}
                            <span className="font-mono text-[11px] text-slate-400">({subj.code})</span>
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                            {typeof score === 'number' ? `${score} / ${subj.maxMarks}` : 'N/A'}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums">
                            {pct}%
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-500">
                            {avgPct}%
                          </td>
                          <td
                            className={`py-2.5 px-3 text-right font-mono tabular-nums ${
                              diff >= 0
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {diff >= 0 ? '+' : ''}
                            {diff}%
                          </td>
                          <td className="py-2.5 px-3 font-medium">
                            <span
                              className={
                                subjPassed
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-rose-600 dark:text-rose-400'
                              }
                            >
                              {subjPassed ? 'Pass' : 'Below Min'}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Strengths & Weaknesses */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-4">
                  <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-200 mb-2">
                    Academic Strengths
                  </h3>
                  {activeStudent.strengths.length > 0 ? (
                    <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
                      {activeStudent.strengths.map((s) => (
                        <li key={s.subjectId} className="flex justify-between">
                          <span>{s.subjectName}</span>
                          <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                            {s.percentage}%
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-xs text-slate-400">No strengths recorded.</p>
                  )}
                </div>

                <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-4">
                  <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-200 mb-2">
                    Weaknesses / Priority Subjects
                  </h3>
                  {activeStudent.weaknesses.length > 0 ? (
                    <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
                      {activeStudent.weaknesses.map((w) => (
                        <li key={w.subjectId} className="flex justify-between">
                          <span>{w.subjectName}</span>
                          <span className="font-mono font-semibold text-rose-600 dark:text-rose-400">
                            {w.percentage}% ({w.diffFromAvg >= 0 ? '+' : ''}
                            {w.diffFromAvg}% vs avg)
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-xs text-slate-400">All subjects are at or above cohort average.</p>
                  )}
                </div>
              </div>

              {/* Suggestions */}
              <div className="rounded-lg bg-blue-50/70 dark:bg-slate-800/50 border border-blue-100 dark:border-slate-700 p-4">
                <h3 className="text-xs font-semibold text-blue-900 dark:text-blue-200 mb-2">
                  Improvement Recommendations
                </h3>
                <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300 list-disc pl-4 leading-relaxed">
                  {activeStudent.suggestions.map((sug, idx) => (
                    <li key={idx}>{sug}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
