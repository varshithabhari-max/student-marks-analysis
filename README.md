# EduTrack – Student Performance Analytics Dashboard

EduTrack is a full-stack academic analytics platform built for teachers and educational institutions to analyze student marks, configure grading rules, identify weak subjects and at-risk students, explore interactive charts, and export individual PDF/CSV performance reports.

## Key Features

- **Dashboard Overview**: Live KPIs (Total Students, Average Marks, Highest/Lowest Marks, Pass/Fail Percentage), subject-wise performance chart, grade distribution chart, student comparison chart, top 5 performers, students requiring improvement, and SQLite-backed recent activity feed.
- **Student Management**: Add, edit, and delete students, search by name or roll number, filter by class/grade/pass status, and inspect detailed student profiles.
- **Marks Analysis & Grading**: Interactive spreadsheet marks editor with `0..maxMarks` validation, CSV/Excel (`.csv`, `.xlsx`, `.xls`) upload with preview and row-level error reporting, editable subject max marks, and configurable grading scale & pass percentage.
- **Data Visualizations**: Interactive Recharts bar, pie/donut, multi-term trend line, marks distribution histogram, and dual-student radar/bar comparison charts.
- **Performance Insights**: Deterministic cohort analysis highlighting failing/low-scoring students, weakest subjects, individual vs class average variance, personalized improvement recommendations, and historical trajectory tracking (improving vs declining) based on recorded term snapshots.
- **Individual & Cohort Reports**: Downloadable student performance reports in **PDF** and **CSV**, plus full cohort export in **CSV** and **Excel**.
- **Light & Dark Mode**: Persistent light (white & subtle blue) and dark slate themes.

## Technology Stack

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Recharts, Lucide Icons, SheetJS (`xlsx`), jsPDF + `jspdf-autotable`
- **Backend**: Node.js (v22+), Express, Vite middleware (dev)
- **Database**: SQLite (`node:sqlite` `DatabaseSync` stored at `./data/edutrack.db`)

## Setup & Running Locally

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Start the development server** (runs Express + SQLite + Vite on port `3000`):
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000` in your browser. On first boot, EduTrack initializes `./data/edutrack.db` and seeds 18 realistic sample student records across 6 subjects.

3. **Type-check and build for production**:
   ```bash
   npm run lint
   npm run build
   ```

4. **Run in production mode**:
   ```bash
   NODE_ENV=production npm start
   ```

## API Endpoints

- `GET /api/dashboard` — Computes and returns full cohort analytics, subject statistics, rankings, grade distribution, histogram bins, trends, and activity logs.
- `POST /api/students` — Creates a student record with validated subject marks.
- `PUT /api/students/:id` — Updates student metadata, marks, and optional historical term percentage.
- `DELETE /api/students/:id` — Deletes a student and cascades marks/history.
- `DELETE /api/students` — Clears all student records.
- `POST /api/marks/bulk` — Saves edited cells from the bulk marks matrix.
- `POST /api/subjects` / `PUT /api/subjects/:id` — Adds or updates subjects and max marks.
- `PUT /api/config` — Updates pass percentage threshold and grading scale boundaries.
- `POST /api/import` — Imports validated CSV/Excel rows.
- `POST /api/seed` — Restores the realistic sample dataset.
