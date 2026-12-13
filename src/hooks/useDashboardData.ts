import { useCallback, useEffect, useState } from 'react';
import type { DashboardPayload, GradeRule } from '../types/academic';
import { api, type StudentInputPayload } from '../utils/api';

export interface ToastMessage {
  id: number;
  type: 'success' | 'error' | 'info';
  message: string;
}

export function useDashboardData() {
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback((type: ToastMessage['type'], message: string) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const payload = await api.getDashboard();
      setData(payload);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to fetch analytics data.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const addStudent = useCallback(
    async (payload: StudentInputPayload) => {
      setSaving(true);
      try {
        const updated = await api.createStudent(payload);
        setData(updated);
        pushToast('success', `Added ${payload.name} (${payload.rollNumber}) to cohort.`);
        return true;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to add student.';
        pushToast('error', msg);
        throw err;
      } finally {
        setSaving(false);
      }
    },
    [pushToast]
  );

  const editStudent = useCallback(
    async (id: number, payload: StudentInputPayload) => {
      setSaving(true);
      try {
        const updated = await api.updateStudent(id, payload);
        setData(updated);
        pushToast('success', `Updated record for ${payload.name}.`);
        return true;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to update student.';
        pushToast('error', msg);
        throw err;
      } finally {
        setSaving(false);
      }
    },
    [pushToast]
  );

  const removeStudent = useCallback(
    async (id: number, name: string) => {
      setSaving(true);
      try {
        const updated = await api.deleteStudent(id);
        setData(updated);
        pushToast('success', `Removed ${name} from records.`);
      } catch (err) {
        pushToast('error', err instanceof Error ? err.message : 'Failed to remove student.');
      } finally {
        setSaving(false);
      }
    },
    [pushToast]
  );

  const clearCohort = useCallback(async () => {
    setSaving(true);
    try {
      const updated = await api.clearAllStudents();
      setData(updated);
      pushToast('info', 'All student records cleared.');
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Failed to clear cohort.');
    } finally {
      setSaving(false);
    }
  }, [pushToast]);

  const saveBulkMarks = useCallback(
    async (entries: { studentId: number; subjectId: number; score: number }[]) => {
      setSaving(true);
      try {
        const updated = await api.saveBulkMarks(entries);
        setData(updated);
        pushToast('success', `Saved ${entries.length} mark entries and recalculated grades.`);
      } catch (err) {
        pushToast('error', err instanceof Error ? err.message : 'Failed to save marks.');
        throw err;
      } finally {
        setSaving(false);
      }
    },
    [pushToast]
  );

  const addSubject = useCallback(
    async (payload: { code: string; name: string; maxMarks: number }) => {
      setSaving(true);
      try {
        const updated = await api.addSubject(payload);
        setData(updated);
        pushToast('success', `Added subject ${payload.name}.`);
      } catch (err) {
        pushToast('error', err instanceof Error ? err.message : 'Failed to add subject.');
        throw err;
      } finally {
        setSaving(false);
      }
    },
    [pushToast]
  );

  const updateSubject = useCallback(
    async (id: number, payload: { name: string; maxMarks: number }) => {
      setSaving(true);
      try {
        const updated = await api.updateSubject(id, payload);
        setData(updated);
        pushToast('success', `Updated subject ${payload.name}.`);
      } catch (err) {
        pushToast('error', err instanceof Error ? err.message : 'Failed to update subject.');
        throw err;
      } finally {
        setSaving(false);
      }
    },
    [pushToast]
  );

  const updateGradingConfig = useCallback(
    async (payload: { passPercentage: number; scale: GradeRule[] }) => {
      setSaving(true);
      try {
        const updated = await api.updateGradingConfig(payload);
        setData(updated);
        pushToast('success', 'Grading scale and pass threshold updated.');
      } catch (err) {
        pushToast('error', err instanceof Error ? err.message : 'Failed to update grading scale.');
        throw err;
      } finally {
        setSaving(false);
      }
    },
    [pushToast]
  );

  const importDataset = useCallback(
    async (rows: Record<string, unknown>[], replaceExisting: boolean) => {
      setSaving(true);
      try {
        const result = await api.importRows(rows, replaceExisting);
        setData(result.dashboard);
        pushToast(
          'success',
          `Imported ${result.importedCount} student records${
            result.skipped.length > 0 ? ` (${result.skipped.length} skipped)` : ''
          }.`
        );
        return result;
      } catch (err) {
        pushToast('error', err instanceof Error ? err.message : 'Failed to import dataset.');
        throw err;
      } finally {
        setSaving(false);
      }
    },
    [pushToast]
  );

  const resetSampleData = useCallback(async () => {
    setSaving(true);
    try {
      const updated = await api.resetSampleData();
      setData(updated);
      pushToast('success', 'Sample dataset loaded and analytics refreshed.');
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Failed to load sample dataset.');
    } finally {
      setSaving(false);
    }
  }, [pushToast]);

  return {
    data,
    loading,
    saving,
    error,
    toasts,
    dismissToast,
    pushToast,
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
  };
}
