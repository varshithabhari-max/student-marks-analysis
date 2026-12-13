import React from 'react';
import { Award, Download, Edit3, FileSpreadsheet, Mail, TrendingDown, TrendingUp, X } from 'lucide-react';
import type { GradingConfig, StudentAnalyzed, Subject, SubjectStats } from '../types/academic';
import { exportStudentReportCsv, exportStudentReportPdf } from '../utils/exportUtils';

interface StudentProfileModalProps {
  student: StudentAnalyzed | null;
  subjects: Subject[];
  subjectStats: SubjectStats[];
  gradingConfig: GradingConfig;
  onClose: () => void;
  onEdit: (student: StudentAnalyzed) => void;
}

export const StudentProfileModal: React.FC<StudentProfileModalProps> = ({
  student,
  subjects,
  subjectStats,
  gradingConfig,
  onClose,
  onEdit,
}) => {
  if (!student) return null;

  const statMap = new Map(subjectStats.map((s) => [s.subjectId, s]));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-xs">
      <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-xl border border-blue-100 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-slate-100 dark:border-slate-800 sticky top-0 bg-white dark:bg-slate-900 z-10">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-display font-bold text-base">
              {student.name
                .split(' ')
                .slice(0, 2)
                .map((n) => n[0])
                .join('')
                .toUpperCase()}
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white truncate">
                {student.name}
              </h2>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-mono font-medium text-slate-700 dark:text-slate-300">
                  {student.rollNumber}
                </span>
                <span aria-hidden="true">·</span>
                <span>{student.className}</span>
                <span aria-hidden="true">·</span>
                <span>{student.department}</span>
                {student.email && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                      <Mail className="h-3 w-3" />
                      {student.email}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Close profile"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Summary Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3.5 bg-slate-50/70 dark:bg-slate-800/40">
              <div className="text-xs text-slate-500 dark:text-slate-400">Total Marks</div>
              <div className="mt-1 font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-white">
                {student.totalMarks}{' '}
                <span className="text-xs font-normal text-slate-400">/ {student.totalMaxMarks}</span>
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3.5 bg-slate-50/70 dark:bg-slate-800/40">
              <div className="text-xs text-slate-500 dark:text-slate-400">Percentage &amp; Grade</div>
              <div className="mt-1 font-mono text-lg font-bold tabular-nums text-blue-600 dark:text-blue-400">
                {student.percentage}% <span className="text-sm font-semibold">({student.grade})</span>
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3.5 bg-slate-50/70 dark:bg-slate-800/40">
              <div className="text-xs text-slate-500 dark:text-slate-400">Class Rank</div>
              <div className="mt-1 flex items-center gap-1.5 font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-white">
                <Award className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                #{student.rank}
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3.5 bg-slate-50/70 dark:bg-slate-800/40">
              <div className="text-xs text-slate-500 dark:text-slate-400">Result &amp; Trend</div>
              <div className="mt-1 flex items-center gap-2 text-sm font-semibold">
                <span className={student.passed ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}>
                  {student.passed ? 'Pass' : 'Needs Support'}
                </span>
                {student.trendDelta !== null && (
                  <span
                    className={`inline-flex items-center gap-0.5 font-mono text-xs ${
                      student.trendDelta >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {student.trendDelta >= 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                    {student.trendDelta >= 0 ? '+' : ''}
                    {student.trendDelta}%
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Subject-wise Marks vs Class Average */}
          <div>
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white mb-3">
              Subject Breakdown vs Class Average
            </h3>
            <div className="space-y-3">
              {subjects.map((subj) => {
                const score = student.marks[subj.id];
                const pct =
                  typeof score === 'number' && subj.maxMarks > 0
                    ? Math.round((score / subj.maxMarks) * 1000) / 10
                    : 0;
                const avgPct = statMap.get(subj.id)?.averagePercentage ?? 0;
                const passThreshold = (gradingConfig.passPercentage / 100) * subj.maxMarks;
                const passedSubj = typeof score === 'number' && score >= passThreshold;

                return (
                  <div key={subj.id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700 dark:text-slate-200">
                        {subj.name}{' '}
                        <span className="text-slate-400 font-mono">({subj.code})</span>
                      </span>
                      <div className="flex items-center gap-3 font-mono tabular-nums">
                        <span className="text-slate-400">Class Avg: {avgPct}%</span>
                        <span
                          className={`font-semibold ${
                            passedSubj ? 'text-slate-900 dark:text-white' : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {typeof score === 'number' ? `${score}/${subj.maxMarks} (${pct}%)` : 'N/A'}
                        </span>
                      </div>
                    </div>
                    <div className="relative h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          passedSubj ? 'bg-blue-600 dark:bg-blue-500' : 'bg-rose-500'
                        }`}
                        style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
                      />
                      <div
                        className="absolute top-0 bottom-0 w-0.5 bg-slate-900/50 dark:bg-white/70"
                        style={{ left: `${Math.min(100, Math.max(0, avgPct))}%` }}
                        title={`Class Average: ${avgPct}%`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Strengths, Weaknesses, Suggestions */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div>
              <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                Key Strengths
              </h4>
              {student.strengths.length > 0 ? (
                <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
                  {student.strengths.map((s) => (
                    <li key={s.subjectId} className="flex justify-between">
                      <span>{s.subjectName}</span>
                      <span className="font-mono font-medium text-emerald-600 dark:text-emerald-400">
                        {s.percentage}%
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-slate-400">No standout strengths recorded yet.</p>
              )}
            </div>
            <div>
              <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                Areas Requiring Focus
              </h4>
              {student.weaknesses.length > 0 ? (
                <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
                  {student.weaknesses.map((w) => (
                    <li key={w.subjectId} className="flex justify-between">
                      <span>{w.subjectName}</span>
                      <span className="font-mono font-medium text-rose-600 dark:text-rose-400">
                        {w.percentage}% ({w.diffFromAvg >= 0 ? '+' : ''}
                        {w.diffFromAvg}% vs avg)
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-slate-400">Performing at or above class average across subjects.</p>
              )}
            </div>
          </div>

          <div className="rounded-lg bg-blue-50/70 dark:bg-slate-800/60 p-4 border border-blue-100 dark:border-slate-700">
            <h4 className="text-xs font-semibold text-blue-900 dark:text-blue-200 mb-2">
              Personalized Improvement Suggestions
            </h4>
            <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300 list-disc pl-4">
              {student.suggestions.map((sug, i) => (
                <li key={i}>{sug}</li>
              ))}
            </ul>
          </div>

          {/* Footer Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => {
                onClose();
                onEdit(student);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            >
              <Edit3 className="h-3.5 w-3.5" />
              Edit Student
            </button>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => exportStudentReportCsv(student, subjects, subjectStats)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                <FileSpreadsheet className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                Download CSV
              </button>
              <button
                type="button"
                onClick={() => exportStudentReportPdf(student, subjects, subjectStats, gradingConfig)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium transition-colors"
              >
                <Download className="h-3.5 w-3.5" />
                Download PDF Report
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
