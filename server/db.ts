import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { GradeRule, GradingConfig } from '../src/types/academic.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'edutrack.db');
export const db = new DatabaseSync(DB_PATH);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

export const DEFAULT_GRADING_SCALE: GradeRule[] = [
  { grade: 'A+', minPercentage: 90, maxPercentage: 100, label: 'Outstanding', gpa: 4.0 },
  { grade: 'A', minPercentage: 80, maxPercentage: 89.99, label: 'Excellent', gpa: 3.7 },
  { grade: 'B+', minPercentage: 70, maxPercentage: 79.99, label: 'Very Good', gpa: 3.3 },
  { grade: 'B', minPercentage: 60, maxPercentage: 69.99, label: 'Good', gpa: 3.0 },
  { grade: 'C', minPercentage: 50, maxPercentage: 59.99, label: 'Satisfactory', gpa: 2.3 },
  { grade: 'D', minPercentage: 40, maxPercentage: 49.99, label: 'Pass', gpa: 1.7 },
  { grade: 'F', minPercentage: 0, maxPercentage: 39.99, label: 'Needs Improvement', gpa: 0.0 },
];

export const DEFAULT_PASS_PERCENTAGE = 40;

export function initSchema(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS subjects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL UNIQUE,
      max_marks REAL NOT NULL DEFAULT 100,
      display_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS students (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      roll_number TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      class_name TEXT NOT NULL,
      department TEXT NOT NULL,
      email TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS marks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
      subject_id INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
      score REAL NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE(student_id, subject_id)
    );

    CREATE TABLE IF NOT EXISTS historical_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
      term_label TEXT NOT NULL,
      term_order INTEGER NOT NULL,
      percentage REAL NOT NULL,
      UNIQUE(student_id, term_order)
    );

    CREATE TABLE IF NOT EXISTS grading_config (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      pass_percentage REAL NOT NULL DEFAULT 40,
      scale_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS activities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      action TEXT NOT NULL,
      details TEXT NOT NULL,
      category TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS app_meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);

  const existingConfig = db.prepare('SELECT id FROM grading_config WHERE id = 1').get();
  if (!existingConfig) {
    db.prepare('INSERT INTO grading_config (id, pass_percentage, scale_json) VALUES (1, ?, ?)').run(
      DEFAULT_PASS_PERCENTAGE,
      JSON.stringify(DEFAULT_GRADING_SCALE)
    );
  }
}

export function logActivity(
  action: string,
  details: string,
  category: 'student' | 'marks' | 'import' | 'config' | 'system'
): void {
  db.prepare(
    'INSERT INTO activities (action, details, category, created_at) VALUES (?, ?, ?, ?)'
  ).run(action, details, category, new Date().toISOString());
}

export function getGradingConfig(): GradingConfig {
  const row = db.prepare('SELECT pass_percentage, scale_json FROM grading_config WHERE id = 1').get() as
    | { pass_percentage: number; scale_json: string }
    | undefined;
  if (!row) {
    return { passPercentage: DEFAULT_PASS_PERCENTAGE, scale: DEFAULT_GRADING_SCALE };
  }
  return {
    passPercentage: row.pass_percentage,
    scale: JSON.parse(row.scale_json) as GradeRule[],
  };
}

interface SeedStudent {
  rollNumber: string;
  name: string;
  className: string;
  department: string;
  email: string;
  scores: [number, number, number, number, number, number]; // Math, Physics, DSA, DBMS, CN, SE
  history: [number, number, number]; // Term 1, Term 2, Mid-Term percentages
}

const SAMPLE_SUBJECTS = [
  { code: 'MATH201', name: 'Mathematics', maxMarks: 100, displayOrder: 1 },
  { code: 'PHYS202', name: 'Applied Physics', maxMarks: 100, displayOrder: 2 },
  { code: 'CS203', name: 'Data Structures', maxMarks: 100, displayOrder: 3 },
  { code: 'CS204', name: 'Database Systems', maxMarks: 100, displayOrder: 4 },
  { code: 'CS205', name: 'Computer Networks', maxMarks: 100, displayOrder: 5 },
  { code: 'CS206', name: 'Software Engineering', maxMarks: 100, displayOrder: 6 },
];

const SAMPLE_STUDENTS: SeedStudent[] = [
  {
    rollNumber: 'CS24-001',
    name: 'Aarav Sharma',
    className: 'Sem 4 - CS-A',
    department: 'Computer Science',
    email: 'aarav.sharma@university.edu',
    scores: [95, 91, 97, 94, 90, 93],
    history: [88.5, 90.2, 91.8],
  },
  {
    rollNumber: 'CS24-002',
    name: 'Elena Rostova',
    className: 'Sem 4 - CS-A',
    department: 'Computer Science',
    email: 'elena.rostova@university.edu',
    scores: [92, 88, 94, 96, 89, 91],
    history: [84.0, 87.5, 89.8],
  },
  {
    rollNumber: 'CS24-003',
    name: 'Marcus Vance',
    className: 'Sem 4 - CS-A',
    department: 'Computer Science',
    email: 'marcus.vance@university.edu',
    scores: [78, 74, 82, 79, 76, 81],
    history: [71.0, 74.2, 76.5],
  },
  {
    rollNumber: 'CS24-004',
    name: 'Priya Nair',
    className: 'Sem 4 - CS-A',
    department: 'Computer Science',
    email: 'priya.nair@university.edu',
    scores: [86, 84, 89, 91, 85, 88],
    history: [89.0, 88.2, 87.6],
  },
  {
    rollNumber: 'CS24-005',
    name: 'Daniel Kim',
    className: 'Sem 4 - CS-A',
    department: 'Computer Science',
    email: 'daniel.kim@university.edu',
    scores: [54, 62, 34, 58, 61, 65],
    history: [64.5, 60.2, 57.8],
  },
  {
    rollNumber: 'CS24-006',
    name: 'Sofia Mendoza',
    className: 'Sem 4 - CS-A',
    department: 'Computer Science',
    email: 'sofia.mendoza@university.edu',
    scores: [71, 68, 75, 73, 70, 77],
    history: [63.0, 67.4, 70.2],
  },
  {
    rollNumber: 'CS24-007',
    name: 'Liam O’Connor',
    className: 'Sem 4 - CS-B',
    department: 'Computer Science',
    email: 'liam.oconnor@university.edu',
    scores: [89, 92, 87, 85, 91, 86],
    history: [81.5, 84.8, 86.9],
  },
  {
    rollNumber: 'CS24-008',
    name: 'Zara Al-Mansoor',
    className: 'Sem 4 - CS-B',
    department: 'Computer Science',
    email: 'zara.almansoor@university.edu',
    scores: [94, 89, 96, 95, 92, 94],
    history: [90.0, 91.5, 92.4],
  },
  {
    rollNumber: 'CS24-009',
    name: 'Noah Takahashi',
    className: 'Sem 4 - CS-B',
    department: 'Computer Science',
    email: 'noah.takahashi@university.edu',
    scores: [63, 59, 67, 65, 61, 68],
    history: [69.0, 66.8, 65.0],
  },
  {
    rollNumber: 'CS24-010',
    name: 'Ananya Verma',
    className: 'Sem 4 - CS-B',
    department: 'Computer Science',
    email: 'ananya.verma@university.edu',
    scores: [36, 48, 32, 51, 44, 53],
    history: [52.0, 48.5, 45.2],
  },
  {
    rollNumber: 'CS24-011',
    name: 'Lucas Fernandez',
    className: 'Sem 4 - CS-B',
    department: 'Computer Science',
    email: 'lucas.fernandez@university.edu',
    scores: [76, 72, 79, 81, 74, 78],
    history: [68.4, 71.9, 74.5],
  },
  {
    rollNumber: 'CS24-012',
    name: 'Hannah Lindqvist',
    className: 'Sem 4 - CS-B',
    department: 'Computer Science',
    email: 'hannah.lindqvist@university.edu',
    scores: [83, 80, 85, 84, 79, 87],
    history: [77.0, 79.6, 81.2],
  },
  {
    rollNumber: 'DS23-013',
    name: 'Rohan Deshmukh',
    className: 'Sem 6 - DS-A',
    department: 'Data Science',
    email: 'rohan.deshmukh@university.edu',
    scores: [91, 87, 93, 92, 88, 90],
    history: [85.2, 87.9, 89.1],
  },
  {
    rollNumber: 'DS23-014',
    name: 'Chloe Bennett',
    className: 'Sem 6 - DS-A',
    department: 'Data Science',
    email: 'chloe.bennett@university.edu',
    scores: [67, 71, 64, 72, 68, 74],
    history: [61.5, 65.0, 67.8],
  },
  {
    rollNumber: 'DS23-015',
    name: 'Ibrahim Diallo',
    className: 'Sem 6 - DS-A',
    department: 'Data Science',
    email: 'ibrahim.diallo@university.edu',
    scores: [45, 52, 38, 49, 46, 54],
    history: [55.4, 51.8, 49.0],
  },
  {
    rollNumber: 'DS23-016',
    name: 'Mei-Ling Zhou',
    className: 'Sem 6 - DS-A',
    department: 'Data Science',
    email: 'meiling.zhou@university.edu',
    scores: [88, 85, 91, 89, 86, 92],
    history: [82.0, 84.5, 86.8],
  },
  {
    rollNumber: 'DS23-017',
    name: 'Ethan Brooks',
    className: 'Sem 6 - DS-A',
    department: 'Data Science',
    email: 'ethan.brooks@university.edu',
    scores: [57, 61, 53, 59, 55, 62],
    history: [60.2, 58.9, 58.1],
  },
  {
    rollNumber: 'DS23-018',
    name: 'Nadia Kowalski',
    className: 'Sem 6 - DS-A',
    department: 'Data Science',
    email: 'nadia.kowalski@university.edu',
    scores: [79, 82, 84, 80, 77, 85],
    history: [73.0, 76.4, 79.1],
  },
];

export function seedSampleDataset(forceReset = false): void {
  if (!forceReset) {
    const meta = db.prepare("SELECT value FROM app_meta WHERE key = 'initial_seeded'").get() as
      | { value: string }
      | undefined;
    if (meta?.value === 'true') {
      return;
    }
  }

  const now = new Date().toISOString();
  db.exec('BEGIN TRANSACTION;');
  try {
    if (forceReset) {
      db.exec('DELETE FROM marks; DELETE FROM historical_records; DELETE FROM students; DELETE FROM subjects;');
      db.prepare('UPDATE grading_config SET pass_percentage = ?, scale_json = ? WHERE id = 1').run(
        DEFAULT_PASS_PERCENTAGE,
        JSON.stringify(DEFAULT_GRADING_SCALE)
      );
    }

    const insertSubject = db.prepare(
      'INSERT OR IGNORE INTO subjects (code, name, max_marks, display_order) VALUES (?, ?, ?, ?)'
    );
    for (const subj of SAMPLE_SUBJECTS) {
      insertSubject.run(subj.code, subj.name, subj.maxMarks, subj.displayOrder);
    }

    const subjectRows = db
      .prepare('SELECT id, name FROM subjects ORDER BY display_order ASC, id ASC')
      .all() as { id: number; name: string }[];

    const insertStudent = db.prepare(
      'INSERT OR IGNORE INTO students (roll_number, name, class_name, department, email, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    );
    const getStudentId = db.prepare('SELECT id FROM students WHERE roll_number = ?');
    const insertMark = db.prepare(
      'INSERT OR REPLACE INTO marks (student_id, subject_id, score, updated_at) VALUES (?, ?, ?, ?)'
    );
    const insertHist = db.prepare(
      'INSERT OR REPLACE INTO historical_records (student_id, term_label, term_order, percentage) VALUES (?, ?, ?, ?)'
    );

    const termLabels = ['Term 1', 'Term 2', 'Mid-Term'];
    for (const s of SAMPLE_STUDENTS) {
      insertStudent.run(s.rollNumber, s.name, s.className, s.department, s.email, now, now);
      const row = getStudentId.get(s.rollNumber) as { id: number } | undefined;
      if (!row) continue;

      s.scores.forEach((score, idx) => {
        const subj = subjectRows[idx];
        if (subj) {
          insertMark.run(row.id, subj.id, score, now);
        }
      });

      s.history.forEach((pct, idx) => {
        insertHist.run(row.id, termLabels[idx], idx + 1, pct);
      });
    }

    db.prepare("INSERT OR REPLACE INTO app_meta (key, value) VALUES ('initial_seeded', 'true')").run();
    logActivity(
      forceReset ? 'Reset Sample Dataset' : 'Initialized Sample Dataset',
      `Loaded ${SAMPLE_STUDENTS.length} student records across ${SAMPLE_SUBJECTS.length} subjects.`,
      'system'
    );
    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}
