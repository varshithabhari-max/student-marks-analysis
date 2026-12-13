import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { StudentAnalyzed, Subject } from '../types/academic';
import type { StudentInputPayload } from '../utils/api';

interface StudentModalProps {
  open: boolean;
  onClose: () => void;
  subjects: Subject[];
  existingStudent: StudentAnalyzed | null;
  saving: boolean;
  onSubmit: (payload: StudentInputPayload, studentId?: number) => Promise<void>;
}

export const StudentModal: React.FC<StudentModalProps> = ({
  open,
  onClose,
  subjects,
  existingStudent,
  saving,
  onSubmit,
}) => {
  const [rollNumber, setRollNumber] = useState('');
  const [name, setName] = useState('');
  const [className, setClassName] = useState('Sem 4 - CS-A');
  const [department, setDepartment] = useState('Computer Science');
  const [email, setEmail] = useState('');
  const [marks, setMarks] = useState<Record<number, string>>({});
  const [prevTermPct, setPrevTermPct] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setFormError(null);
    if (existingStudent) {
      setRollNumber(existingStudent.rollNumber);
      setName(existingStudent.name);
      setClassName(existingStudent.className);
      setDepartment(existingStudent.department);
      setEmail(existingStudent.email);
      const initialMarks: Record<number, string> = {};
      for (const s of subjects) {
        const val = existingStudent.marks[s.id];
        initialMarks[s.id] = typeof val === 'number' ? String(val) : '';
      }
      setMarks(initialMarks);
      const lastHist = existingStudent.history[existingStudent.history.length - 1];
      setPrevTermPct(lastHist ? String(lastHist.percentage) : '');
    } else {
      setRollNumber('');
      setName('');
      setClassName('Sem 4 - CS-A');
      setDepartment('Computer Science');
      setEmail('');
      const emptyMarks: Record<number, string> = {};
      for (const s of subjects) emptyMarks[s.id] = '';
      setMarks(emptyMarks);
      setPrevTermPct('');
    }
  }, [open, existingStudent, subjects]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!rollNumber.trim() || !name.trim() || !className.trim() || !department.trim()) {
      setFormError('Roll number, student name, class, and department are required.');
      return;
    }

    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setFormError('Please enter a valid email address or leave the email field empty.');
      return;
    }

    const numericMarks: Record<number, number> = {};
    for (const subj of subjects) {
      const raw = (marks[subj.id] ?? '').trim();
      if (raw === '') {
        setFormError(`Please enter marks for ${subj.name} (0 to ${subj.maxMarks}).`);
        return;
      }
      const num = Number(raw);
      if (Number.isNaN(num) || num < 0 || num > subj.maxMarks) {
        setFormError(`${subj.name} marks must be between 0 and ${subj.maxMarks}.`);
        return;
      }
      numericMarks[subj.id] = Math.round(num * 100) / 100;
    }

    let historyPayload: { termLabel: string; percentage: number }[] | undefined;
    if (prevTermPct.trim() !== '') {
      const pct = Number(prevTermPct);
      if (Number.isNaN(pct) || pct < 0 || pct > 100) {
        setFormError('Previous term percentage must be between 0 and 100.');
        return;
      }
      if (existingStudent && existingStudent.history.length > 0) {
        const cloned = [...existingStudent.history];
        cloned[cloned.length - 1] = { ...cloned[cloned.length - 1], percentage: pct };
        historyPayload = cloned.map((h) => ({ termLabel: h.termLabel, percentage: h.percentage }));
      } else {
        historyPayload = [{ termLabel: 'Previous Term', percentage: pct }];
      }
    }

    try {
      await onSubmit(
        {
          rollNumber: rollNumber.trim(),
          name: name.trim(),
          className: className.trim(),
          department: department.trim(),
          email: email.trim(),
          marks: numericMarks,
          ...(historyPayload ? { history: historyPayload } : {}),
        },
        existingStudent?.id
      );
      onClose();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save student.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-xs">
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-xl border border-blue-100 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800 sticky top-0 bg-white dark:bg-slate-900 z-10">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              {existingStudent ? 'Edit Student Record' : 'Add New Student'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              All scores are validated against each subject&apos;s maximum marks
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {formError && (
            <div className="rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-xs font-medium text-rose-700 dark:text-rose-300">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Student Name *
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Sophia Patel"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Roll Number *
              </label>
              <input
                type="text"
                value={rollNumber}
                onChange={(e) => setRollNumber(e.target.value)}
                placeholder="e.g. CS24-019"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Class / Semester *
              </label>
              <input
                type="text"
                value={className}
                onChange={(e) => setClassName(e.target.value)}
                placeholder="e.g. Sem 4 - CS-A"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Department *
              </label>
              <input
                type="text"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="e.g. Computer Science"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Email (Optional)
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="student@university.edu"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Previous Term % (Optional, for trend)
              </label>
              <input
                type="number"
                step="0.1"
                min="0"
                max="100"
                value={prevTermPct}
                onChange={(e) => setPrevTermPct(e.target.value)}
                placeholder="e.g. 76.5"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white mb-3">
              Subject-Wise Marks
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {subjects.map((subj) => (
                <div key={subj.id}>
                  <label className="flex items-center justify-between text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    <span className="truncate">{subj.name}</span>
                    <span className="font-mono text-[11px] text-slate-400">/{subj.maxMarks}</span>
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    max={subj.maxMarks}
                    value={marks[subj.id] ?? ''}
                    onChange={(e) => setMarks((prev) => ({ ...prev, [subj.id]: e.target.value }))}
                    placeholder={`0–${subj.maxMarks}`}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    required
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium disabled:opacity-60 transition-colors"
            >
              {saving ? 'Saving...' : existingStudent ? 'Save Changes' : 'Create Student'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
