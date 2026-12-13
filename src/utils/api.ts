import type { DashboardPayload, GradeRule } from '../types/academic';

async function requestJson<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers ?? {}),
    },
    ...options,
  });

  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : null;

  if (!res.ok) {
    const message = data && typeof data.error === 'string' ? data.error : `Request failed (${res.status})`;
    throw new Error(message);
  }
  return data as T;
}

export interface StudentInputPayload {
  rollNumber: string;
  name: string;
  className: string;
  department: string;
  email: string;
  marks: Record<number, number>;
  history?: { termLabel: string; percentage: number }[];
}

export const api = {
  getDashboard: () => requestJson<DashboardPayload>('/api/dashboard'),

  createStudent: (payload: StudentInputPayload) =>
    requestJson<DashboardPayload>('/api/students', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateStudent: (id: number, payload: StudentInputPayload) =>
    requestJson<DashboardPayload>(`/api/students/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteStudent: (id: number) =>
    requestJson<DashboardPayload>(`/api/students/${id}`, {
      method: 'DELETE',
    }),

  clearAllStudents: () =>
    requestJson<DashboardPayload>('/api/students', {
      method: 'DELETE',
    }),

  saveBulkMarks: (entries: { studentId: number; subjectId: number; score: number }[]) =>
    requestJson<DashboardPayload>('/api/marks/bulk', {
      method: 'POST',
      body: JSON.stringify({ entries }),
    }),

  addSubject: (payload: { code: string; name: string; maxMarks: number }) =>
    requestJson<DashboardPayload>('/api/subjects', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateSubject: (id: number, payload: { name: string; maxMarks: number }) =>
    requestJson<DashboardPayload>(`/api/subjects/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  updateGradingConfig: (payload: { passPercentage: number; scale: GradeRule[] }) =>
    requestJson<DashboardPayload>('/api/config', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  importRows: (rows: Record<string, unknown>[], replaceExisting: boolean) =>
    requestJson<{
      importedCount: number;
      skipped: { row: number; reason: string }[];
      dashboard: DashboardPayload;
    }>('/api/import', {
      method: 'POST',
      body: JSON.stringify({ rows, replaceExisting }),
    }),

  resetSampleData: () =>
    requestJson<DashboardPayload>('/api/seed', {
      method: 'POST',
    }),
};
