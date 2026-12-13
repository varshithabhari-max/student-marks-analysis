/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, RefreshCw, X } from 'lucide-react';
import { LayoutShell, type NavTab } from './components/LayoutShell';
import { DashboardOverview } from './components/DashboardOverview';
import { StudentManagement } from './components/StudentManagement';
import { MarksAnalysisView } from './components/MarksAnalysisView';
import { VisualizationsView } from './components/VisualizationsView';
import { PerformanceInsightsView } from './components/PerformanceInsightsView';
import { ReportsView } from './components/ReportsView';
import { StudentModal } from './components/StudentModal';
import { StudentProfileModal } from './components/StudentProfileModal';
import { useDashboardData } from './hooks/useDashboardData';
import type { StudentAnalyzed } from './types/academic';
import type { StudentInputPayload } from './utils/api';
import { exportCohortToCsv, exportCohortToExcel } from './utils/exportUtils';

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('edutrack_theme') === 'dark';
    } catch {
      return false;
    }
  });

  const [studentModalOpen, setStudentModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<StudentAnalyzed | null>(null);
  const [profileStudentId, setProfileStudentId] = useState<number | null>(null);

  const {
    data,
    loading,
    saving,
    error,
    toasts,
    dismissToast,
    refresh,
    addStudent,
    editStudent,
    removeStudent,
    clearCohort,
    saveBulkMarks,
    addSubject,
    updateSubject,
    updateGradingConfig,
    importDataset,
    resetSampleData,
  } = useDashboardData();

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('edutrack_theme', darkMode ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [darkMode]);

  const handleOpenAddStudent = () => {
    setEditingStudent(null);
    setStudentModalOpen(true);
  };

  const handleOpenEditStudent = (student: StudentAnalyzed) => {
    setEditingStudent(student);
    setStudentModalOpen(true);
  };

  const handleSubmitStudent = async (payload: StudentInputPayload, studentId?: number) => {
    if (studentId) {
      await editStudent(studentId, payload);
    } else {
      await addStudent(payload);
    }
  };

  const profileStudent =
    data && profileStudentId !== null
      ? data.students.find((s) => s.id === profileStudentId) ?? null
      : null;

  return (
    <>
      <LayoutShell
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((prev) => !prev)}
        onOpenAddStudent={handleOpenAddStudent}
        onResetSampleData={resetSampleData}
        onExportCsv={() => data && exportCohortToCsv(data.students, data.subjects)}
        onExportExcel={() => data && exportCohortToExcel(data.students, data.subjects)}
        saving={saving}
        studentCount={data?.students.length ?? 0}
      >
        {loading && !data ? (
          <div className="space-y-6 animate-pulse">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-28 rounded-xl border border-blue-100 dark:border-slate-800 bg-white/80 dark:bg-slate-900"
                />
              ))}
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 h-80 rounded-xl border border-blue-100 dark:border-slate-800 bg-white/80 dark:bg-slate-900" />
              <div className="h-80 rounded-xl border border-blue-100 dark:border-slate-800 bg-white/80 dark:bg-slate-900" />
            </div>
          </div>
        ) : error && !data ? (
          <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-white dark:bg-slate-900 p-8 text-center">
            <AlertCircle className="h-8 w-8 text-rose-500 mx-auto mb-3" />
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Unable to Load Analytics
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{error}</p>
            <button
              type="button"
              onClick={refresh}
              className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry Connection
            </button>
          </div>
        ) : data ? (
          <>
            {activeTab === 'overview' && (
              <DashboardOverview
                data={data}
                darkMode={darkMode}
                onSelectStudent={(s) => setProfileStudentId(s.id)}
                onNavigate={setActiveTab}
                onOpenAddStudent={handleOpenAddStudent}
              />
            )}

            {activeTab === 'students' && (
              <StudentManagement
                data={data}
                onAddStudent={handleOpenAddStudent}
                onEditStudent={handleOpenEditStudent}
                onDeleteStudent={removeStudent}
                onViewProfile={(s) => setProfileStudentId(s.id)}
                onClearCohort={clearCohort}
              />
            )}

            {activeTab === 'marks' && (
              <MarksAnalysisView
                data={data}
                saving={saving}
                onSaveBulkMarks={saveBulkMarks}
                onUpdateGradingConfig={updateGradingConfig}
                onAddSubject={addSubject}
                onUpdateSubject={updateSubject}
                onImportRows={importDataset}
              />
            )}

            {activeTab === 'visualizations' && (
              <VisualizationsView data={data} darkMode={darkMode} />
            )}

            {activeTab === 'insights' && (
              <PerformanceInsightsView
                data={data}
                onSelectStudent={(s) => setProfileStudentId(s.id)}
              />
            )}

            {activeTab === 'reports' && <ReportsView data={data} />}
          </>
        ) : null}
      </LayoutShell>

      {/* Modals */}
      {data && (
        <StudentModal
          open={studentModalOpen}
          onClose={() => setStudentModalOpen(false)}
          subjects={data.subjects}
          existingStudent={editingStudent}
          saving={saving}
          onSubmit={handleSubmitStudent}
        />
      )}

      {data && (
        <StudentProfileModal
          student={profileStudent}
          subjects={data.subjects}
          subjectStats={data.subjectStats}
          gradingConfig={data.gradingConfig}
          onClose={() => setProfileStudentId(null)}
          onEdit={handleOpenEditStudent}
        />
      )}

      {/* Toast Notifications */}
      {toasts.length > 0 && (
        <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none">
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`pointer-events-auto flex items-start gap-2.5 rounded-xl border px-4 py-3 shadow-lg text-xs font-medium ${
                t.type === 'success'
                  ? 'border-emerald-200 dark:border-emerald-900 bg-white dark:bg-slate-900 text-emerald-800 dark:text-emerald-300'
                  : t.type === 'error'
                  ? 'border-rose-200 dark:border-rose-900 bg-white dark:bg-slate-900 text-rose-800 dark:text-rose-300'
                  : 'border-blue-200 dark:border-blue-900 bg-white dark:bg-slate-900 text-blue-800 dark:text-blue-300'
              }`}
            >
              {t.type === 'success' ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-500" />
              ) : t.type === 'error' ? (
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-500" />
              ) : (
                <Info className="h-4 w-4 shrink-0 mt-0.5 text-blue-500" />
              )}
              <span className="flex-1">{t.message}</span>
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                className="text-slate-400 hover:text-slate-600"
                aria-label="Dismiss notification"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
