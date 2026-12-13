import React, { useEffect, useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Plus,
  Save,
  Settings2,
  Upload,
} from 'lucide-react';
import type { DashboardPayload, GradeRule } from '../types/academic';
import { downloadImportTemplateCsv } from '../utils/exportUtils';

interface MarksAnalysisViewProps {
  data: DashboardPayload;
  saving: boolean;
  onSaveBulkMarks: (entries: { studentId: number; subjectId: number; score: number }[]) => Promise<void>;
  onUpdateGradingConfig: (payload: { passPercentage: number; scale: GradeRule[] }) => Promise<void>;
  onAddSubject: (payload: { code: string; name: string; maxMarks: number }) => Promise<void>;
  onUpdateSubject: (id: number, payload: { name: string; maxMarks: number }) => Promise<void>;
  onImportRows: (
    rows: Record<string, unknown>[],
    replaceExisting: boolean
  ) => Promise<{ importedCount: number; skipped: { row: number; reason: string }[] }>;
}

type MarksSubTab = 'sheet' | 'import' | 'subjects' | 'grading';

export const MarksAnalysisView: React.FC<MarksAnalysisViewProps> = ({
  data,
  saving,
  onSaveBulkMarks,
  onUpdateGradingConfig,
  onAddSubject,
  onUpdateSubject,
  onImportRows,
}) => {
  const [subTab, setSubTab] = useState<MarksSubTab>('sheet');
  const [classFilter, setClassFilter] = useState('ALL');

  // Bulk sheet state: map `${studentId}-${subjectId}` -> string
  const [draftMarks, setDraftMarks] = useState<Record<string, string>>({});
  const [dirtyKeys, setDirtyKeys] = useState<Set<string>>(new Set());
  const [sheetError, setSheetError] = useState<string | null>(null);

  // Import state
  const [parsedRows, setParsedRows] = useState<Record<string, unknown>[]>([]);
  const [fileName, setFileName] = useState<string>('');
  const [replaceExisting, setReplaceExisting] = useState(false);
  const [importResult, setImportResult] = useState<{
    importedCount: number;
    skipped: { row: number; reason: string }[];
  } | null>(null);
  const [importError, setImportError] = useState<string | null>(null);

  // Grading config state
  const [passPercentage, setPassPercentage] = useState<string>(String(data.gradingConfig.passPercentage));
  const [scaleDraft, setScaleDraft] = useState<GradeRule[]>(data.gradingConfig.scale);
  const [configError, setConfigError] = useState<string | null>(null);

  // New subject form
  const [newSubjCode, setNewSubjCode] = useState('');
  const [newSubjName, setNewSubjName] = useState('');
  const [newSubjMax, setNewSubjMax] = useState('100');
  const [subjError, setSubjError] = useState<string | null>(null);
  const [editingSubjId, setEditingSubjId] = useState<number | null>(null);
  const [editSubjName, setEditSubjName] = useState('');
  const [editSubjMax, setEditSubjMax] = useState('100');

  useEffect(() => {
    const initial: Record<string, string> = {};
    for (const s of data.students) {
      for (const subj of data.subjects) {
        const val = s.marks[subj.id];
        initial[`${s.id}-${subj.id}`] = typeof val === 'number' ? String(val) : '';
      }
    }
    setDraftMarks(initial);
    setDirtyKeys(new Set());
  }, [data.students, data.subjects]);

  useEffect(() => {
    setPassPercentage(String(data.gradingConfig.passPercentage));
    setScaleDraft(data.gradingConfig.scale);
  }, [data.gradingConfig]);

  const filteredStudents = useMemo(() => {
    if (classFilter === 'ALL') return data.students;
    return data.students.filter((s) => s.className === classFilter);
  }, [data.students, classFilter]);

  const subjectMap = useMemo(() => new Map(data.subjects.map((s) => [s.id, s])), [data.subjects]);

  const handleMarkChange = (studentId: number, subjectId: number, value: string) => {
    const key = `${studentId}-${subjectId}`;
    setDraftMarks((prev) => ({ ...prev, [key]: value }));
    setDirtyKeys((prev) => new Set(prev).add(key));
    setSheetError(null);
  };

  const handleSaveSheet = async () => {
    setSheetError(null);
    const entries: { studentId: number; subjectId: number; score: number }[] = [];

    for (const key of dirtyKeys) {
      const [sidStr, subjidStr] = key.split('-');
      const studentId = Number(sidStr);
      const subjectId = Number(subjidStr);
      const subj = subjectMap.get(subjectId);
      if (!subj) continue;

      const raw = (draftMarks[key] ?? '').trim();
      if (raw === '') {
        setSheetError(`Missing score in edited cell for ${subj.name}. Please enter 0–${subj.maxMarks}.`);
        return;
      }
      const num = Number(raw);
      if (Number.isNaN(num) || num < 0 || num > subj.maxMarks) {
        setSheetError(`Invalid mark "${raw}" for ${subj.name}. Must be between 0 and ${subj.maxMarks}.`);
        return;
      }
      entries.push({ studentId, subjectId, score: num });
    }

    if (entries.length === 0) return;
    try {
      await onSaveBulkMarks(entries);
    } catch (err) {
      setSheetError(err instanceof Error ? err.message : 'Failed to save marks.');
    }
  };

  const handleFileUpload = async (file: File | undefined) => {
    if (!file) return;
    setImportError(null);
    setImportResult(null);
    setFileName(file.name);
    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array' });
      const firstSheet = workbook.SheetNames[0];
      if (!firstSheet) {
        setImportError('The uploaded file contains no readable worksheets.');
        setParsedRows([]);
        return;
      }
      const sheet = workbook.Sheets[firstSheet];
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
      if (rows.length === 0) {
        setImportError('No data rows found in the uploaded file.');
        setParsedRows([]);
        return;
      }
      setParsedRows(rows);
    } catch {
      setImportError('Unable to parse file. Please upload a valid .csv, .xlsx, or .xls file.');
      setParsedRows([]);
    }
  };

  const handleCommitImport = async () => {
    if (parsedRows.length === 0) return;
    setImportError(null);
    try {
      const result = await onImportRows(parsedRows, replaceExisting);
      setImportResult(result);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Import failed.');
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setConfigError(null);
    const passNum = Number(passPercentage);
    if (Number.isNaN(passNum) || passNum < 1 || passNum > 95) {
      setConfigError('Pass percentage must be between 1% and 95%.');
      return;
    }
    try {
      await onUpdateGradingConfig({ passPercentage: passNum, scale: scaleDraft });
    } catch (err) {
      setConfigError(err instanceof Error ? err.message : 'Failed to save grading configuration.');
    }
  };

  const handleAddSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubjError(null);
    const maxNum = Number(newSubjMax);
    if (!newSubjCode.trim() || !newSubjName.trim()) {
      setSubjError('Subject code and name are required.');
      return;
    }
    if (Number.isNaN(maxNum) || maxNum < 10 || maxNum > 1000) {
      setSubjError('Max marks must be between 10 and 1000.');
      return;
    }
    try {
      await onAddSubject({ code: newSubjCode.trim(), name: newSubjName.trim(), maxMarks: maxNum });
      setNewSubjCode('');
      setNewSubjName('');
      setNewSubjMax('100');
    } catch (err) {
      setSubjError(err instanceof Error ? err.message : 'Failed to add subject.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Sub-navigation tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-100/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-2">
        <div className="flex flex-wrap items-center gap-1">
          {[
            { id: 'sheet' as const, label: 'Marks Sheet & Ranking', icon: FileSpreadsheet },
            { id: 'import' as const, label: 'CSV / Excel Upload', icon: Upload },
            { id: 'subjects' as const, label: 'Subject Benchmarks', icon: Plus },
            { id: 'grading' as const, label: 'Grading Scale & Pass Marks', icon: Settings2 },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="px-2 text-xs text-slate-500 dark:text-slate-400">
          Pass Threshold:{' '}
          <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
            {data.gradingConfig.passPercentage}%
          </span>
        </div>
      </div>

      {/* 1. BULK MARKS ENTRY & LIVE RANKING SHEET */}
      {subTab === 'sheet' && (
        <div className="rounded-xl border border-blue-100/90 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Interactive Marks Entry &amp; Auto-Calculation
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Edit any score directly. Totals, percentages, grades, and class ranks recalculate on save.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <select
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
                aria-label="Filter marks sheet by class"
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200"
              >
                <option value="ALL">All Classes ({data.students.length})</option>
                {data.classes.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <button
                type="button"
                disabled={dirtyKeys.size === 0 || saving}
                onClick={handleSaveSheet}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium disabled:opacity-45 transition-colors whitespace-nowrap"
              >
                <Save className="h-3.5 w-3.5" />
                {saving ? 'Saving...' : `Save Marks${dirtyKeys.size > 0 ? ` (${dirtyKeys.size})` : ''}`}
              </button>
            </div>
          </div>

          {sheetError && (
            <div className="mx-5 mt-4 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 px-4 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-300 flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{sheetError}</span>
            </div>
          )}

          {filteredStudents.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
              No students available. Add students or import a dataset to edit marks.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/60 text-xs font-medium text-slate-500 dark:text-slate-400">
                    <th className="py-3 px-4">Rank</th>
                    <th className="py-3 px-4">Student</th>
                    {data.subjects.map((subj) => (
                      <th key={subj.id} className="py-3 px-3 text-center whitespace-nowrap">
                        <div>{subj.name}</div>
                        <div className="font-mono text-[10px] text-slate-400">Max {subj.maxMarks}</div>
                      </th>
                    ))}
                    <th className="py-3 px-4 text-right">Total</th>
                    <th className="py-3 px-4 text-right">Avg</th>
                    <th className="py-3 px-4 text-right">%</th>
                    <th className="py-3 px-4 text-center">Grade</th>
                    <th className="py-3 px-4">Result</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                  {filteredStudents.map((student) => (
                    <tr key={student.id} className="hover:bg-blue-50/30 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 px-4 font-mono font-semibold text-slate-500 tabular-nums">
                        #{student.rank}
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap">
                        <div className="font-medium text-slate-900 dark:text-white">{student.name}</div>
                        <div className="font-mono text-[11px] text-slate-400">{student.rollNumber}</div>
                      </td>
                      {data.subjects.map((subj) => {
                        const key = `${student.id}-${subj.id}`;
                        const valStr = draftMarks[key] ?? '';
                        const num = Number(valStr);
                        const isInvalid =
                          valStr.trim() === '' || Number.isNaN(num) || num < 0 || num > subj.maxMarks;
                        const isDirty = dirtyKeys.has(key);
                        const passMark = (data.gradingConfig.passPercentage / 100) * subj.maxMarks;
                        const isBelowPass = !isInvalid && num < passMark;

                        return (
                          <td key={subj.id} className="py-2 px-2 text-center">
                            <input
                              type="number"
                              step="0.5"
                              min="0"
                              max={subj.maxMarks}
                              value={valStr}
                              onChange={(e) => handleMarkChange(student.id, subj.id, e.target.value)}
                              aria-label={`${student.name} ${subj.name} marks`}
                              className={`w-16 rounded-md border px-2 py-1 text-center font-mono tabular-nums text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                                isInvalid
                                  ? 'border-rose-500 bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
                                  : isDirty
                                  ? 'border-blue-500 bg-blue-50/70 text-blue-900 dark:bg-blue-950/40 dark:text-blue-200'
                                  : isBelowPass
                                  ? 'border-amber-300 bg-amber-50/40 text-rose-700 dark:border-amber-800 dark:bg-amber-950/20 dark:text-rose-400'
                                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white'
                              }`}
                            />
                          </td>
                        );
                      })}
                      <td className="py-2.5 px-4 text-right font-mono font-medium tabular-nums text-slate-800 dark:text-slate-200 whitespace-nowrap">
                        {student.totalMarks}/{student.totalMaxMarks}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                        {student.averageMarks}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                        {student.percentage}%
                      </td>
                      <td className="py-2.5 px-4 text-center font-mono font-bold text-blue-600 dark:text-blue-400">
                        {student.grade}
                      </td>
                      <td className="py-2.5 px-4 font-medium whitespace-nowrap">
                        <span
                          className={
                            student.passed
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }
                        >
                          {student.passed ? 'Pass' : 'Fail'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* 2. CSV / EXCEL UPLOAD */}
      {subTab === 'import' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 rounded-xl border border-blue-100/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  Upload CSV or Excel Dataset
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Supports .csv, .xlsx, and .xls files with Roll Number, Student Name, Class, Department, and subject mark columns.
                </p>
              </div>
              <button
                type="button"
                onClick={() => downloadImportTemplateCsv(data.subjects)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Download className="h-3.5 w-3.5 text-blue-600" />
                Download CSV Template
              </button>
            </div>

            <label className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-blue-200 dark:border-slate-700 bg-blue-50/35 dark:bg-slate-800/40 p-8 cursor-pointer hover:border-blue-400 transition-colors">
              <Upload className="h-8 w-8 text-blue-600 dark:text-blue-400 mb-2" />
              <span className="text-sm font-medium text-slate-800 dark:text-slate-200">
                {fileName ? `Selected: ${fileName}` : 'Click to choose a CSV or Excel file'}
              </span>
              <span className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Missing values and out-of-range marks are safely flagged before import
              </span>
              <input
                type="file"
                accept=".csv,.xlsx,.xls"
                onChange={(e) => handleFileUpload(e.target.files?.[0])}
                className="hidden"
              />
            </label>

            {importError && (
              <div className="rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-xs font-medium text-rose-700 dark:text-rose-300">
                {importError}
              </div>
            )}

            {parsedRows.length > 0 && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Previewing <span className="font-mono font-bold">{parsedRows.length}</span> rows from {fileName}
                  </div>
                  <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={replaceExisting}
                      onChange={(e) => setReplaceExisting(e.target.checked)}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    Replace existing student records
                  </label>
                </div>

                <div className="overflow-x-auto max-h-60 border border-slate-200 dark:border-slate-800 rounded-lg">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="bg-slate-50 dark:bg-slate-800 sticky top-0">
                      <tr>
                        {Object.keys(parsedRows[0] ?? {}).map((col) => (
                          <th key={col} className="py-2 px-3 font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap">
                            {col}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {parsedRows.slice(0, 6).map((row, idx) => (
                        <tr key={idx}>
                          {Object.keys(parsedRows[0] ?? {}).map((col) => (
                            <td key={col} className="py-2 px-3 text-slate-700 dark:text-slate-300 whitespace-nowrap font-mono">
                              {String(row[col] ?? '')}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleCommitImport}
                    className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium disabled:opacity-50"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    {saving ? 'Importing...' : `Import ${parsedRows.length} Records`}
                  </button>
                </div>
              </div>
            )}

            {importResult && (
              <div className="rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 p-4 text-xs space-y-2">
                <div className="flex items-center gap-2 font-semibold text-emerald-800 dark:text-emerald-300">
                  <CheckCircle2 className="h-4 w-4" />
                  Successfully imported {importResult.importedCount} records.
                </div>
                {importResult.skipped.length > 0 && (
                  <div className="text-amber-700 dark:text-amber-300">
                    <div className="font-medium mb-1">Skipped {importResult.skipped.length} invalid rows:</div>
                    <ul className="list-disc pl-4 space-y-0.5">
                      {importResult.skipped.slice(0, 8).map((s, i) => (
                        <li key={i}>
                          Row {s.row}: {s.reason}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-blue-100/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Expected Column Mapping
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              EduTrack automatically matches columns to student metadata and subjects:
            </p>
            <ul className="text-xs text-slate-600 dark:text-slate-300 space-y-1.5 list-disc pl-4">
              <li>
                <span className="font-mono font-medium">Roll Number</span> (or <span className="font-mono">Roll No</span>)
              </li>
              <li>
                <span className="font-mono font-medium">Student Name</span> (or <span className="font-mono">Name</span>)
              </li>
              <li>
                <span className="font-mono font-medium">Class</span> / <span className="font-mono">Semester</span>
              </li>
              <li>
                <span className="font-mono font-medium">Department</span> &amp; <span className="font-mono">Email</span>
              </li>
              <li>
                Subject columns matching existing subjects or new subject names (automatically registered with max 100 marks)
              </li>
            </ul>
          </div>
        </div>
      )}

      {/* 3. SUBJECT BENCHMARKS (HIGHEST, LOWEST, ADD/EDIT) */}
      {subTab === 'subjects' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 rounded-xl border border-blue-100/90 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Subject-Wise Highest, Lowest &amp; Pass Rates
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Real-time min, max, mean, and pass percentage across all {data.students.length} enrolled students
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400">
                    <th className="py-3 px-4">Subject</th>
                    <th className="py-3 px-3 text-right">Max Marks</th>
                    <th className="py-3 px-3 text-right">Average</th>
                    <th className="py-3 px-3 text-right">Highest</th>
                    <th className="py-3 px-3 text-right">Lowest</th>
                    <th className="py-3 px-3 text-right">Pass Rate</th>
                    <th className="py-3 px-4 text-right">Edit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {data.subjectStats.map((st) => {
                    const isEditing = editingSubjId === st.subjectId;
                    return (
                      <tr key={st.subjectId} className="hover:bg-blue-50/30 dark:hover:bg-slate-800/40">
                        <td className="py-3 px-4">
                          {isEditing ? (
                            <input
                              type="text"
                              value={editSubjName}
                              onChange={(e) => setEditSubjName(e.target.value)}
                              className="w-36 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs"
                            />
                          ) : (
                            <>
                              <div className="font-medium text-slate-900 dark:text-white">{st.name}</div>
                              <div className="font-mono text-[11px] text-slate-400">{st.code}</div>
                            </>
                          )}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums">
                          {isEditing ? (
                            <input
                              type="number"
                              value={editSubjMax}
                              onChange={(e) => setEditSubjMax(e.target.value)}
                              className="w-16 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-right text-xs"
                            />
                          ) : (
                            st.maxMarks
                          )}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                          {st.averageScore} ({st.averagePercentage}%)
                        </td>
                        <td className="py-3 px-3 text-right">
                          <div className="font-mono font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                            {st.highestScore}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate max-w-[110px] ml-auto">
                            {st.highestStudentName}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right">
                          <div className="font-mono font-semibold tabular-nums text-rose-600 dark:text-rose-400">
                            {st.lowestScore}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate max-w-[110px] ml-auto">
                            {st.lowestStudentName}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums font-medium text-slate-700 dark:text-slate-300">
                          {st.passRate}%
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          {isEditing ? (
                            <div className="inline-flex gap-1.5">
                              <button
                                type="button"
                                onClick={async () => {
                                  await onUpdateSubject(st.subjectId, {
                                    name: editSubjName,
                                    maxMarks: Number(editSubjMax),
                                  });
                                  setEditingSubjId(null);
                                }}
                                className="text-xs font-medium text-blue-600 hover:underline"
                              >
                                Save
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingSubjId(null)}
                                className="text-xs text-slate-400 hover:underline"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingSubjId(st.subjectId);
                                setEditSubjName(st.name);
                                setEditSubjMax(String(st.maxMarks));
                              }}
                              className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                            >
                              Edit
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <form
            onSubmit={handleAddSubject}
            className="rounded-xl border border-blue-100/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 h-fit"
          >
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Add New Subject
            </h3>
            {subjError && (
              <div className="rounded-lg bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
                {subjError}
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Subject Code
              </label>
              <input
                type="text"
                value={newSubjCode}
                onChange={(e) => setNewSubjCode(e.target.value)}
                placeholder="e.g. AI301"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm font-mono"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Subject Name
              </label>
              <input
                type="text"
                value={newSubjName}
                onChange={(e) => setNewSubjName(e.target.value)}
                placeholder="e.g. Machine Learning"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Maximum Marks
              </label>
              <input
                type="number"
                min="10"
                max="1000"
                value={newSubjMax}
                onChange={(e) => setNewSubjMax(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm font-mono"
                required
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="w-full py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium transition-colors"
            >
              Add Subject
            </button>
          </form>
        </div>
      )}

      {/* 4. EDITABLE GRADING SCALE & PASS MARKS */}
      {subTab === 'grading' && (
        <form
          onSubmit={handleSaveConfig}
          className="rounded-xl border border-blue-100/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Configurable Grading Scale &amp; Pass Threshold
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Customize pass marks percentage and grade boundaries. Updating recalculates all student grades immediately.
              </p>
            </div>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? 'Applying...' : 'Save Grading Rules'}
            </button>
          </div>

          {configError && (
            <div className="rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-xs font-medium text-rose-700 dark:text-rose-300">
              {configError}
            </div>
          )}

          <div className="max-w-xs">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Minimum Pass Percentage (%) per Subject &amp; Overall
            </label>
            <input
              type="number"
              min="1"
              max="95"
              step="1"
              value={passPercentage}
              onChange={(e) => setPassPercentage(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm font-mono tabular-nums"
            />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 px-3">Grade</th>
                  <th className="py-2.5 px-3">Label</th>
                  <th className="py-2.5 px-3">Min %</th>
                  <th className="py-2.5 px-3">Max %</th>
                  <th className="py-2.5 px-3">GPA Points</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {scaleDraft.map((rule, idx) => (
                  <tr key={idx}>
                    <td className="py-2 px-3">
                      <input
                        type="text"
                        value={rule.grade}
                        onChange={(e) => {
                          const next = [...scaleDraft];
                          next[idx] = { ...next[idx], grade: e.target.value };
                          setScaleDraft(next);
                        }}
                        className="w-20 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1.5 font-mono font-semibold"
                      />
                    </td>
                    <td className="py-2 px-3">
                      <input
                        type="text"
                        value={rule.label}
                        onChange={(e) => {
                          const next = [...scaleDraft];
                          next[idx] = { ...next[idx], label: e.target.value };
                          setScaleDraft(next);
                        }}
                        className="w-40 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1.5"
                      />
                    </td>
                    <td className="py-2 px-3">
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        max="100"
                        value={rule.minPercentage}
                        onChange={(e) => {
                          const next = [...scaleDraft];
                          next[idx] = { ...next[idx], minPercentage: Number(e.target.value) };
                          setScaleDraft(next);
                        }}
                        className="w-24 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1.5 font-mono tabular-nums"
                      />
                    </td>
                    <td className="py-2 px-3">
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        max="100"
                        value={rule.maxPercentage}
                        onChange={(e) => {
                          const next = [...scaleDraft];
                          next[idx] = { ...next[idx], maxPercentage: Number(e.target.value) };
                          setScaleDraft(next);
                        }}
                        className="w-24 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1.5 font-mono tabular-nums"
                      />
                    </td>
                    <td className="py-2 px-3">
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        max="10"
                        value={rule.gpa}
                        onChange={(e) => {
                          const next = [...scaleDraft];
                          next[idx] = { ...next[idx], gpa: Number(e.target.value) };
                          setScaleDraft(next);
                        }}
                        className="w-20 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1.5 font-mono tabular-nums"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </form>
      )}
    </div>
  );
};
