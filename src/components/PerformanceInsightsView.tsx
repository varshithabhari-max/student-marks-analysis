import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  BookOpen,
  Info,
  Lightbulb,
  Minus,
} from 'lucide-react';
import type { DashboardPayload, StudentAnalyzed } from '../types/academic';

interface PerformanceInsightsViewProps {
  data: DashboardPayload;
  onSelectStudent: (student: StudentAnalyzed) => void;
}

export const PerformanceInsightsView: React.FC<PerformanceInsightsViewProps> = ({
  data,
  onSelectStudent,
}) => {
  const [selectedStudentId, setSelectedStudentId] = useState<number>(() => data.students[0]?.id ?? 0);

  const selectedStudent = useMemo(
    () => data.students.find((s) => s.id === selectedStudentId) ?? data.students[0] ?? null,
    [data.students, selectedStudentId]
  );

  const improvingStudents = useMemo(
    () =>
      data.students
        .filter((s) => s.trendStatus === 'improving')
        .sort((a, b) => (b.trendDelta ?? 0) - (a.trendDelta ?? 0)),
    [data.students]
  );

  const decliningStudents = useMemo(
    () =>
      data.students
        .filter((s) => s.trendStatus === 'declining')
        .sort((a, b) => (a.trendDelta ?? 0) - (b.trendDelta ?? 0)),
    [data.students]
  );

  const subjectStatMap = useMemo(
    () => new Map(data.subjectStats.map((st) => [st.subjectId, st])),
    [data.subjectStats]
  );

  if (data.students.length === 0) {
    return (
      <div className="rounded-xl border border-blue-100 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center text-sm text-slate-500 dark:text-slate-400">
        No data available to analyze yet. Add student records or import a CSV/Excel dataset.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Scope Transparency Note */}
      <div className="rounded-xl border border-blue-200/80 dark:border-blue-900/50 bg-blue-50/70 dark:bg-blue-950/30 px-4 py-3 flex items-start gap-3 text-xs text-blue-900 dark:text-blue-200">
        <Info className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
        <div>
          All insights below are computed deterministically from recorded subject scores, cohort averages, pass thresholds ({data.gradingConfig.passPercentage}%), and historical term snapshots. Historical trends reflect actual observed score changes across recorded terms rather than speculative machine-learning forecasts.
        </div>
      </div>

      {/* Top Grid: Low Marks Alert & Weakest Subjects */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Students with Low Marks */}
        <div className="rounded-xl border border-blue-100/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Students Requiring Academic Support
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Students below 60% overall or failing one or more subjects (&lt;{data.gradingConfig.passPercentage}%)
              </p>
            </div>
            <span className="font-mono text-xs font-semibold text-rose-600 dark:text-rose-400">
              {data.studentsNeedingImprovement.length} flagged
            </span>
          </div>

          {data.studentsNeedingImprovement.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
              No students are currently below 60% or failing any subject.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-80 overflow-y-auto">
              {data.studentsNeedingImprovement.map((student) => (
                <div key={student.id} className="py-3 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() => onSelectStudent(student)}
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-white hover:text-blue-600 dark:hover:text-blue-400"
                    >
                      {!student.passed && <AlertTriangle className="h-3.5 w-3.5 text-rose-500 shrink-0" />}
                      <span>{student.name}</span>
                    </button>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {student.rollNumber} · {student.className}
                    </div>
                    {student.failedSubjects.length > 0 && (
                      <div className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                        Below pass mark in:{' '}
                        {student.failedSubjects
                          .map((f) => `${f.subjectName} (${f.score})`)
                          .join(', ')}
                      </div>
                    )}
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono text-sm font-bold tabular-nums text-rose-600 dark:text-rose-400">
                      {student.percentage}%
                    </div>
                    <div className="text-xs text-slate-400">Rank #{student.rank}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Weak Subjects Analysis */}
        <div className="rounded-xl border border-blue-100/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Subject Difficulty &amp; Weak Subject Ranking
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Subjects ordered from lowest to highest cohort average percentage
              </p>
            </div>
            <BookOpen className="h-4 w-4 text-blue-500" />
          </div>

          <div className="space-y-3.5">
            {data.weakestSubjects.map((subj, idx) => {
              const isWeak = subj.averagePercentage < 65 || subj.failCount > 0;
              return (
                <div key={subj.subjectId} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      {idx + 1}. {subj.name}
                    </span>
                    <div className="flex items-center gap-3 font-mono tabular-nums">
                      <span className="text-slate-500 dark:text-slate-400">
                        {subj.failCount} failed
                      </span>
                      <span
                        className={`font-semibold ${
                          isWeak ? 'text-amber-600 dark:text-amber-400' : 'text-blue-600 dark:text-blue-400'
                        }`}
                      >
                        {subj.averagePercentage}% avg
                      </span>
                    </div>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        subj.averagePercentage < 55
                          ? 'bg-rose-500'
                          : subj.averagePercentage < 70
                          ? 'bg-amber-500'
                          : 'bg-blue-600'
                      }`}
                      style={{ width: `${Math.min(100, subj.averagePercentage)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Individual vs Class Average & Personalized Suggestions */}
      {selectedStudent && (
        <div className="rounded-xl border border-blue-100/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Individual vs Class Average &amp; Personalized Action Plan
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Select any student to inspect subject deltas and tailored academic guidance
              </p>
            </div>
            <select
              value={selectedStudent.id}
              onChange={(e) => setSelectedStudentId(Number(e.target.value))}
              aria-label="Select student for individual insight"
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-medium"
            >
              {data.students.map((s) => (
                <option key={s.id} value={s.id}>
                  #{s.rank} · {s.name} ({s.percentage}%)
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 px-3">Subject</th>
                    <th className="py-2.5 px-3 text-right">Student Score</th>
                    <th className="py-2.5 px-3 text-right">Class Average</th>
                    <th className="py-2.5 px-3 text-right">Variance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {data.subjects.map((subj) => {
                    const score = selectedStudent.marks[subj.id];
                    const pct =
                      typeof score === 'number' && subj.maxMarks > 0
                        ? Math.round((score / subj.maxMarks) * 1000) / 10
                        : 0;
                    const classAvgPct = subjectStatMap.get(subj.id)?.averagePercentage ?? 0;
                    const diff = Math.round((pct - classAvgPct) * 10) / 10;

                    return (
                      <tr key={subj.id}>
                        <td className="py-2.5 px-3 font-medium text-slate-800 dark:text-slate-200">
                          {subj.name}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                          {typeof score === 'number' ? `${score}/${subj.maxMarks} (${pct}%)` : 'N/A'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-500">
                          {classAvgPct}%
                        </td>
                        <td
                          className={`py-2.5 px-3 text-right font-mono font-semibold tabular-nums ${
                            diff >= 0
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {diff >= 0 ? '+' : ''}
                          {diff}%
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="rounded-lg border border-blue-100 dark:border-slate-800 bg-blue-50/50 dark:bg-slate-800/50 p-4 space-y-3">
              <div className="flex items-center gap-2 font-display text-sm font-semibold text-slate-900 dark:text-white">
                <Lightbulb className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <span>Personalized Suggestions</span>
              </div>
              <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-300 list-disc pl-4 leading-relaxed">
                {selectedStudent.suggestions.map((s, idx) => (
                  <li key={idx}>{s}</li>
                ))}
              </ul>
              <button
                type="button"
                onClick={() => onSelectStudent(selectedStudent)}
                className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline pt-1"
              >
                Open Full Student Profile →
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Improving vs Declining Historical Trajectories */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-blue-100/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Improving Performance Trajectory
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Students gaining +2.0% or more since their previous recorded term
              </p>
            </div>
            <ArrowUpRight className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
          </div>

          {improvingStudents.length === 0 ? (
            <p className="py-6 text-xs text-slate-400 text-center">
              No students with historical gain &ge; +2.0% recorded yet.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {improvingStudents.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onSelectStudent(s)}
                  className="w-full py-2.5 flex items-center justify-between text-left hover:bg-emerald-50/30 dark:hover:bg-slate-800/40 px-2 -mx-2 rounded-lg"
                >
                  <div>
                    <div className="text-sm font-medium text-slate-900 dark:text-white">{s.name}</div>
                    <div className="text-xs text-slate-400">
                      {s.history[s.history.length - 1]?.termLabel} ({s.history[s.history.length - 1]?.percentage}%) → Current ({s.percentage}%)
                    </div>
                  </div>
                  <span className="font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                    +{s.trendDelta}%
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-blue-100/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Declining Performance Trajectory
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Students dropping -2.0% or more compared to their previous recorded term
              </p>
            </div>
            <ArrowDownRight className="h-5 w-5 text-rose-600 dark:text-rose-400" />
          </div>

          {decliningStudents.length === 0 ? (
            <p className="py-6 text-xs text-slate-400 text-center flex items-center justify-center gap-1.5">
              <Minus className="h-3.5 w-3.5" />
              No declining historical trajectories detected.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {decliningStudents.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onSelectStudent(s)}
                  className="w-full py-2.5 flex items-center justify-between text-left hover:bg-rose-50/30 dark:hover:bg-slate-800/40 px-2 -mx-2 rounded-lg"
                >
                  <div>
                    <div className="text-sm font-medium text-slate-900 dark:text-white">{s.name}</div>
                    <div className="text-xs text-slate-400">
                      {s.history[s.history.length - 1]?.termLabel} ({s.history[s.history.length - 1]?.percentage}%) → Current ({s.percentage}%)
                    </div>
                  </div>
                  <span className="font-mono text-xs font-bold text-rose-600 dark:text-rose-400 tabular-nums">
                    {s.trendDelta}%
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
