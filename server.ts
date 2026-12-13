import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { db, initSchema, logActivity, seedSampleDataset } from './server/db.ts';
import { computeDashboardPayload } from './server/analytics.ts';
import type { GradeRule } from './src/types/academic.ts';

initSchema();
seedSampleDataset(false);

const app = express();
app.use(express.json({ limit: '5mb' }));

function getSubjectMap() {
  const rows = db.prepare('SELECT id, code, name, max_marks FROM subjects ORDER BY display_order ASC, id ASC').all() as {
    id: number;
    code: string;
    name: string;
    max_marks: number;
  }[];
  return new Map(rows.map((r) => [r.id, r]));
}

function validateStudentPayload(body: Record<string, unknown>, isEdit = false) {
  const rollNumber = typeof body.rollNumber === 'string' ? body.rollNumber.trim() : '';
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const className = typeof body.className === 'string' ? body.className.trim() : '';
  const department = typeof body.department === 'string' ? body.department.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim() : '';

  if (!rollNumber) return { error: 'Roll number is required.' };
  if (!name) return { error: 'Student name is required.' };
  if (!className) return { error: 'Class / Semester is required.' };
  if (!department) return { error: 'Department is required.' };
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: 'Please enter a valid email address or leave it blank.' };
  }

  const subjectMap = getSubjectMap();
  const rawMarks = (body.marks && typeof body.marks === 'object' ? body.marks : {}) as Record<string, unknown>;
  const cleanMarks: Record<number, number> = {};

  for (const [sidStr, rawVal] of Object.entries(rawMarks)) {
    const sid = Number(sidStr);
    const subj = subjectMap.get(sid);
    if (!subj) continue;
    if (rawVal === '' || rawVal === null || rawVal === undefined) {
      if (!isEdit) return { error: `Marks for ${subj.name} are required.` };
      continue;
    }
    const num = Number(rawVal);
    if (Number.isNaN(num) || !Number.isFinite(num)) {
      return { error: `Invalid numeric score for ${subj.name}.` };
    }
    if (num < 0 || num > subj.max_marks) {
      return { error: `Marks for ${subj.name} must be between 0 and ${subj.max_marks}.` };
    }
    cleanMarks[sid] = Math.round(num * 100) / 100;
  }

  if (Object.keys(cleanMarks).length === 0 && subjectMap.size > 0) {
    return { error: 'Please enter marks for at least one subject.' };
  }

  const rawHistory = Array.isArray(body.history) ? body.history : null;
  const cleanHistory: { termLabel: string; termOrder: number; percentage: number }[] = [];
  if (rawHistory) {
    rawHistory.forEach((h: unknown, idx: number) => {
      if (h && typeof h === 'object') {
        const rec = h as Record<string, unknown>;
        const pct = Number(rec.percentage);
        const label = typeof rec.termLabel === 'string' && rec.termLabel.trim() ? rec.termLabel.trim() : `Term ${idx + 1}`;
        if (!Number.isNaN(pct) && pct >= 0 && pct <= 100) {
          cleanHistory.push({ termLabel: label, termOrder: idx + 1, percentage: Math.round(pct * 100) / 100 });
        }
      }
    });
  }

  return {
    data: { rollNumber, name, className, department, email, marks: cleanMarks, history: cleanHistory },
  };
}

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', database: 'sqlite' });
});

app.get('/api/dashboard', (_req, res) => {
  try {
    const payload = computeDashboardPayload();
    res.json(payload);
  } catch (err) {
    console.error('Error computing dashboard payload:', err);
    res.status(500).json({ error: 'Failed to load analytics data.' });
  }
});

app.post('/api/students', (req, res) => {
  try {
    const validated = validateStudentPayload(req.body ?? {});
    if ('error' in validated) {
      res.status(400).json({ error: validated.error });
      return;
    }
    const { rollNumber, name, className, department, email, marks, history } = validated.data;

    const existing = db.prepare('SELECT id FROM students WHERE LOWER(roll_number) = LOWER(?)').get(rollNumber);
    if (existing) {
      res.status(409).json({ error: `A student with roll number "${rollNumber}" already exists.` });
      return;
    }

    const now = new Date().toISOString();
    db.exec('BEGIN TRANSACTION;');
    try {
      const result = db
        .prepare(
          'INSERT INTO students (roll_number, name, class_name, department, email, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
        )
        .run(rollNumber, name, className, department, email, now, now);

      const studentId = Number(result.lastInsertRowid);
      const insertMark = db.prepare(
        'INSERT INTO marks (student_id, subject_id, score, updated_at) VALUES (?, ?, ?, ?)'
      );
      for (const [sid, score] of Object.entries(marks)) {
        insertMark.run(studentId, Number(sid), score, now);
      }

      if (history.length > 0) {
        const insertHist = db.prepare(
          'INSERT INTO historical_records (student_id, term_label, term_order, percentage) VALUES (?, ?, ?, ?)'
        );
        for (const h of history) {
          insertHist.run(studentId, h.termLabel, h.termOrder, h.percentage);
        }
      }

      logActivity('Added Student', `${name} (${rollNumber}) enrolled in ${className}.`, 'student');
      db.exec('COMMIT;');
    } catch (txErr) {
      db.exec('ROLLBACK;');
      throw txErr;
    }

    res.status(201).json(computeDashboardPayload());
  } catch (err) {
    console.error('Error adding student:', err);
    res.status(500).json({ error: 'Failed to add student record.' });
  }
});

app.put('/api/students/:id', (req, res) => {
  try {
    const studentId = Number(req.params.id);
    if (!Number.isInteger(studentId) || studentId <= 0) {
      res.status(400).json({ error: 'Invalid student ID.' });
      return;
    }

    const existingStudent = db.prepare('SELECT id, name, roll_number FROM students WHERE id = ?').get(studentId) as
      | { id: number; name: string; roll_number: string }
      | undefined;
    if (!existingStudent) {
      res.status(404).json({ error: 'Student not found.' });
      return;
    }

    const validated = validateStudentPayload(req.body ?? {}, true);
    if ('error' in validated) {
      res.status(400).json({ error: validated.error });
      return;
    }
    const { rollNumber, name, className, department, email, marks, history } = validated.data;

    const duplicate = db
      .prepare('SELECT id FROM students WHERE LOWER(roll_number) = LOWER(?) AND id != ?')
      .get(rollNumber, studentId);
    if (duplicate) {
      res.status(409).json({ error: `Roll number "${rollNumber}" is already assigned to another student.` });
      return;
    }

    const now = new Date().toISOString();
    db.exec('BEGIN TRANSACTION;');
    try {
      db.prepare(
        'UPDATE students SET roll_number = ?, name = ?, class_name = ?, department = ?, email = ?, updated_at = ? WHERE id = ?'
      ).run(rollNumber, name, className, department, email, now, studentId);

      const upsertMark = db.prepare(
        'INSERT OR REPLACE INTO marks (student_id, subject_id, score, updated_at) VALUES (?, ?, ?, ?)'
      );
      for (const [sid, score] of Object.entries(marks)) {
        upsertMark.run(studentId, Number(sid), score, now);
      }

      if (Array.isArray(req.body?.history)) {
        db.prepare('DELETE FROM historical_records WHERE student_id = ?').run(studentId);
        const insertHist = db.prepare(
          'INSERT INTO historical_records (student_id, term_label, term_order, percentage) VALUES (?, ?, ?, ?)'
        );
        for (const h of history) {
          insertHist.run(studentId, h.termLabel, h.termOrder, h.percentage);
        }
      }

      logActivity('Updated Student', `Updated profile and marks for ${name} (${rollNumber}).`, 'student');
      db.exec('COMMIT;');
    } catch (txErr) {
      db.exec('ROLLBACK;');
      throw txErr;
    }

    res.json(computeDashboardPayload());
  } catch (err) {
    console.error('Error updating student:', err);
    res.status(500).json({ error: 'Failed to update student.' });
  }
});

app.delete('/api/students/:id', (req, res) => {
  try {
    const studentId = Number(req.params.id);
    const existing = db.prepare('SELECT id, name, roll_number FROM students WHERE id = ?').get(studentId) as
      | { id: number; name: string; roll_number: string }
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Student not found.' });
      return;
    }

    db.prepare('DELETE FROM students WHERE id = ?').run(studentId);
    logActivity('Removed Student', `Deleted record for ${existing.name} (${existing.roll_number}).`, 'student');
    res.json(computeDashboardPayload());
  } catch (err) {
    console.error('Error deleting student:', err);
    res.status(500).json({ error: 'Failed to delete student.' });
  }
});

app.delete('/api/students', (_req, res) => {
  try {
    db.exec('BEGIN TRANSACTION;');
    try {
      db.exec('DELETE FROM marks; DELETE FROM historical_records; DELETE FROM students;');
      logActivity('Cleared Cohort Data', 'Removed all student records to start a clean cohort.', 'system');
      db.exec('COMMIT;');
    } catch (txErr) {
      db.exec('ROLLBACK;');
      throw txErr;
    }
    res.json(computeDashboardPayload());
  } catch (err) {
    console.error('Error clearing students:', err);
    res.status(500).json({ error: 'Failed to clear student records.' });
  }
});

app.post('/api/marks/bulk', (req, res) => {
  try {
    const entries = Array.isArray(req.body?.entries) ? req.body.entries : [];
    if (entries.length === 0) {
      res.status(400).json({ error: 'No mark updates provided.' });
      return;
    }

    const subjectMap = getSubjectMap();
    const now = new Date().toISOString();

    for (const entry of entries) {
      const sid = Number(entry.subjectId);
      const score = Number(entry.score);
      const subj = subjectMap.get(sid);
      if (!subj) {
        res.status(400).json({ error: `Unknown subject ID: ${entry.subjectId}` });
        return;
      }
      if (Number.isNaN(score) || score < 0 || score > subj.max_marks) {
        res.status(400).json({
          error: `Invalid score (${entry.score}) for ${subj.name}. Must be between 0 and ${subj.max_marks}.`,
        });
        return;
      }
    }

    db.exec('BEGIN TRANSACTION;');
    try {
      const upsert = db.prepare(
        'INSERT OR REPLACE INTO marks (student_id, subject_id, score, updated_at) VALUES (?, ?, ?, ?)'
      );
      for (const entry of entries) {
        upsert.run(Number(entry.studentId), Number(entry.subjectId), Math.round(Number(entry.score) * 100) / 100, now);
      }
      logActivity('Updated Marks Sheet', `Saved ${entries.length} mark entries in bulk assessment editor.`, 'marks');
      db.exec('COMMIT;');
    } catch (txErr) {
      db.exec('ROLLBACK;');
      throw txErr;
    }

    res.json(computeDashboardPayload());
  } catch (err) {
    console.error('Error saving bulk marks:', err);
    res.status(500).json({ error: 'Failed to save marks.' });
  }
});

app.post('/api/subjects', (req, res) => {
  try {
    const code = typeof req.body?.code === 'string' ? req.body.code.trim().toUpperCase() : '';
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const maxMarks = Number(req.body?.maxMarks ?? 100);

    if (!code || !name) {
      res.status(400).json({ error: 'Subject code and name are required.' });
      return;
    }
    if (Number.isNaN(maxMarks) || maxMarks < 10 || maxMarks > 1000) {
      res.status(400).json({ error: 'Maximum marks must be between 10 and 1000.' });
      return;
    }

    const dup = db
      .prepare('SELECT id FROM subjects WHERE LOWER(code) = LOWER(?) OR LOWER(name) = LOWER(?)')
      .get(code, name);
    if (dup) {
      res.status(409).json({ error: 'A subject with that code or name already exists.' });
      return;
    }

    const maxOrderRow = db.prepare('SELECT COALESCE(MAX(display_order), 0) AS m FROM subjects').get() as { m: number };
    db.prepare('INSERT INTO subjects (code, name, max_marks, display_order) VALUES (?, ?, ?, ?)').run(
      code,
      name,
      maxMarks,
      maxOrderRow.m + 1
    );
    logActivity('Added Subject', `Created subject ${name} (${code}, Max ${maxMarks}).`, 'config');
    res.status(201).json(computeDashboardPayload());
  } catch (err) {
    console.error('Error adding subject:', err);
    res.status(500).json({ error: 'Failed to add subject.' });
  }
});

app.put('/api/subjects/:id', (req, res) => {
  try {
    const id = Number(req.params.id);
    const maxMarks = Number(req.body?.maxMarks);
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const existing = db.prepare('SELECT id, name, max_marks FROM subjects WHERE id = ?').get(id) as
      | { id: number; name: string; max_marks: number }
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Subject not found.' });
      return;
    }
    if (!name) {
      res.status(400).json({ error: 'Subject name cannot be empty.' });
      return;
    }
    if (Number.isNaN(maxMarks) || maxMarks < 10 || maxMarks > 1000) {
      res.status(400).json({ error: 'Max marks must be between 10 and 1000.' });
      return;
    }

    const maxScoreRow = db.prepare('SELECT COALESCE(MAX(score), 0) AS m FROM marks WHERE subject_id = ?').get(id) as {
      m: number;
    };
    if (maxMarks < maxScoreRow.m) {
      res.status(400).json({
        error: `Cannot lower max marks below ${maxScoreRow.m}, as a student already has that score in ${existing.name}.`,
      });
      return;
    }

    db.prepare('UPDATE subjects SET name = ?, max_marks = ? WHERE id = ?').run(name, maxMarks, id);
    logActivity('Updated Subject', `Updated ${name} max marks to ${maxMarks}.`, 'config');
    res.json(computeDashboardPayload());
  } catch (err) {
    console.error('Error updating subject:', err);
    res.status(500).json({ error: 'Failed to update subject.' });
  }
});

app.put('/api/config', (req, res) => {
  try {
    const passPercentage = Number(req.body?.passPercentage);
    const scale = Array.isArray(req.body?.scale) ? (req.body.scale as GradeRule[]) : null;

    if (Number.isNaN(passPercentage) || passPercentage < 1 || passPercentage > 95) {
      res.status(400).json({ error: 'Pass percentage must be between 1% and 95%.' });
      return;
    }
    if (!scale || scale.length < 2) {
      res.status(400).json({ error: 'Grading scale must contain at least 2 grade tiers.' });
      return;
    }

    for (const rule of scale) {
      if (!rule.grade || !rule.grade.trim()) {
        res.status(400).json({ error: 'Each grade rule must have a grade symbol.' });
        return;
      }
      if (
        Number.isNaN(Number(rule.minPercentage)) ||
        Number.isNaN(Number(rule.maxPercentage)) ||
        rule.minPercentage < 0 ||
        rule.maxPercentage > 100 ||
        rule.minPercentage > rule.maxPercentage
      ) {
        res.status(400).json({ error: `Invalid percentage range for grade ${rule.grade}.` });
        return;
      }
    }

    const cleanScale = scale.map((r) => ({
      grade: r.grade.trim(),
      minPercentage: Number(r.minPercentage),
      maxPercentage: Number(r.maxPercentage),
      label: (r.label || r.grade).trim(),
      gpa: Number(r.gpa ?? 0),
    }));

    db.prepare('UPDATE grading_config SET pass_percentage = ?, scale_json = ? WHERE id = 1').run(
      passPercentage,
      JSON.stringify(cleanScale)
    );
    logActivity(
      'Updated Grading Scale',
      `Set pass threshold to ${passPercentage}% across ${cleanScale.length} grade tiers.`,
      'config'
    );
    res.json(computeDashboardPayload());
  } catch (err) {
    console.error('Error updating grading config:', err);
    res.status(500).json({ error: 'Failed to update grading configuration.' });
  }
});

app.post('/api/import', (req, res) => {
  try {
    const rows = Array.isArray(req.body?.rows) ? (req.body.rows as Record<string, unknown>[]) : [];
    const replaceExisting = Boolean(req.body?.replaceExisting);

    if (rows.length === 0) {
      res.status(400).json({ error: 'Uploaded file contains no data rows.' });
      return;
    }

    const subjects = db
      .prepare('SELECT id, code, name, max_marks FROM subjects ORDER BY display_order ASC, id ASC')
      .all() as { id: number; code: string; name: string; max_marks: number }[];

    // Detect any extra subject columns in the first row that don't match metadata columns
    const metaKeys = new Set([
      'rollnumber',
      'roll_number',
      'rollno',
      'roll',
      'name',
      'studentname',
      'student_name',
      'class',
      'classname',
      'class_name',
      'semester',
      'department',
      'dept',
      'email',
      'total',
      'totalmarks',
      'percentage',
      'grade',
      'rank',
      'status',
    ]);

    const firstRowKeys = Object.keys(rows[0] ?? {});
    const subjectByNormalized = new Map<string, { id: number; name: string; max_marks: number }>();
    for (const s of subjects) {
      subjectByNormalized.set(s.name.toLowerCase().replace(/\s+/g, ''), s);
      subjectByNormalized.set(s.code.toLowerCase().replace(/\s+/g, ''), s);
    }

    const now = new Date().toISOString();
    const skipped: { row: number; reason: string }[] = [];
    let importedCount = 0;

    db.exec('BEGIN TRANSACTION;');
    try {
      if (replaceExisting) {
        db.exec('DELETE FROM marks; DELETE FROM historical_records; DELETE FROM students;');
      }

      // Create missing subjects automatically if numeric columns exist that aren't metadata
      let nextOrder = subjects.length + 1;
      for (const key of firstRowKeys) {
        const norm = key.toLowerCase().replace(/[\s_-]+/g, '');
        if (!metaKeys.has(norm) && !subjectByNormalized.has(key.toLowerCase().replace(/\s+/g, ''))) {
          const cleanName = key.trim();
          if (cleanName) {
            const code = cleanName
              .replace(/[^a-zA-Z0-9]/g, '')
              .toUpperCase()
              .slice(0, 8) || `SUB${nextOrder}`;
            const uniqueCode = `${code}${nextOrder}`;
            const result = db
              .prepare('INSERT INTO subjects (code, name, max_marks, display_order) VALUES (?, ?, 100, ?)')
              .run(uniqueCode, cleanName, nextOrder++);
            const newSubj = { id: Number(result.lastInsertRowid), name: cleanName, max_marks: 100 };
            subjectByNormalized.set(cleanName.toLowerCase().replace(/\s+/g, ''), newSubj);
          }
        }
      }

      const findStudent = db.prepare('SELECT id FROM students WHERE LOWER(roll_number) = LOWER(?)');
      const insertStudent = db.prepare(
        'INSERT INTO students (roll_number, name, class_name, department, email, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
      );
      const updateStudent = db.prepare(
        'UPDATE students SET name = ?, class_name = ?, department = ?, email = ?, updated_at = ? WHERE id = ?'
      );
      const upsertMark = db.prepare(
        'INSERT OR REPLACE INTO marks (student_id, subject_id, score, updated_at) VALUES (?, ?, ?, ?)'
      );

      rows.forEach((raw, idx) => {
        const normalizedObj: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(raw)) {
          normalizedObj[k.toLowerCase().replace(/[\s_-]+/g, '')] = v;
        }

        const rollNumber = String(
          normalizedObj.rollnumber ?? normalizedObj.rollno ?? normalizedObj.roll ?? `IMP-${idx + 1}`
        ).trim();
        const name = String(normalizedObj.name ?? normalizedObj.studentname ?? '').trim();
        const className = String(
          normalizedObj.class ?? normalizedObj.classname ?? normalizedObj.semester ?? 'Sem 4 - CS-A'
        ).trim();
        const department = String(
          normalizedObj.department ?? normalizedObj.dept ?? 'Computer Science'
        ).trim();
        const email = String(normalizedObj.email ?? '').trim();

        if (!name) {
          skipped.push({ row: idx + 2, reason: 'Missing student name' });
          return;
        }

        const parsedMarks: { subjectId: number; score: number }[] = [];
        let invalidMarkReason = '';

        for (const [origKey, val] of Object.entries(raw)) {
          const normKey = origKey.toLowerCase().replace(/[\s_-]+/g, '');
          if (metaKeys.has(normKey)) continue;
          const subj = subjectByNormalized.get(origKey.toLowerCase().replace(/\s+/g, ''));
          if (!subj) continue;
          if (val === '' || val === null || val === undefined) continue;
          const num = Number(val);
          if (Number.isNaN(num) || num < 0 || num > subj.max_marks) {
            invalidMarkReason = `${subj.name} score "${val}" out of range (0–${subj.max_marks})`;
            break;
          }
          parsedMarks.push({ subjectId: subj.id, score: Math.round(num * 100) / 100 });
        }

        if (invalidMarkReason) {
          skipped.push({ row: idx + 2, reason: invalidMarkReason });
          return;
        }

        const existing = findStudent.get(rollNumber) as { id: number } | undefined;
        let studentId: number;
        if (existing) {
          studentId = existing.id;
          updateStudent.run(name, className, department, email, now, studentId);
        } else {
          const ins = insertStudent.run(rollNumber, name, className, department, email, now, now);
          studentId = Number(ins.lastInsertRowid);
        }

        for (const pm of parsedMarks) {
          upsertMark.run(studentId, pm.subjectId, pm.score, now);
        }
        importedCount += 1;
      });

      logActivity(
        'Imported Dataset',
        `Imported ${importedCount} student records${skipped.length > 0 ? ` (${skipped.length} rows skipped)` : ''}.`,
        'import'
      );
      db.exec('COMMIT;');
    } catch (txErr) {
      db.exec('ROLLBACK;');
      throw txErr;
    }

    res.json({
      importedCount,
      skipped,
      dashboard: computeDashboardPayload(),
    });
  } catch (err) {
    console.error('Error importing dataset:', err);
    res.status(500).json({ error: 'Failed to import dataset.' });
  }
});

app.post('/api/seed', (_req, res) => {
  try {
    seedSampleDataset(true);
    res.json(computeDashboardPayload());
  } catch (err) {
    console.error('Error resetting sample data:', err);
    res.status(500).json({ error: 'Failed to load sample dataset.' });
  }
});

async function startServer() {
  const PORT = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`EduTrack server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
