import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { GradingConfig, StudentAnalyzed, Subject, SubjectStats } from '../types/academic';

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function escapeCsvCell(val: unknown): string {
  const str = String(val ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportCohortToCsv(students: StudentAnalyzed[], subjects: Subject[]) {
  const headers = [
    'Rank',
    'Roll Number',
    'Student Name',
    'Class / Semester',
    'Department',
    'Email',
    ...subjects.map((s) => `${s.name} (/${s.maxMarks})`),
    'Total Marks',
    'Max Marks',
    'Average Marks',
    'Percentage (%)',
    'Grade',
    'Status',
  ];

  const rows = students.map((st) => [
    st.rank,
    st.rollNumber,
    st.name,
    st.className,
    st.department,
    st.email,
    ...subjects.map((s) => st.marks[s.id] ?? ''),
    st.totalMarks,
    st.totalMaxMarks,
    st.averageMarks,
    st.percentage,
    st.grade,
    st.passed ? 'Pass' : 'Fail',
  ]);

  const csvContent = [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, `edutrack_cohort_analysis_${new Date().toISOString().slice(0, 10)}.csv`);
}

export function exportCohortToExcel(students: StudentAnalyzed[], subjects: Subject[]) {
  const sheetData = students.map((st) => {
    const obj: Record<string, unknown> = {
      Rank: st.rank,
      'Roll Number': st.rollNumber,
      'Student Name': st.name,
      'Class / Semester': st.className,
      Department: st.department,
      Email: st.email,
    };
    for (const s of subjects) {
      obj[`${s.name} (/${s.maxMarks})`] = st.marks[s.id] ?? 0;
    }
    obj['Total Marks'] = st.totalMarks;
    obj['Max Marks'] = st.totalMaxMarks;
    obj['Average Marks'] = st.averageMarks;
    obj['Percentage (%)'] = st.percentage;
    obj['Grade'] = st.grade;
    obj['Status'] = st.passed ? 'Pass' : 'Fail';
    return obj;
  });

  const ws = XLSX.utils.json_to_sheet(sheetData);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Student Analytics');
  XLSX.writeFile(wb, `edutrack_cohort_analysis_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export function downloadImportTemplateCsv(subjects: Subject[]) {
  const headers = ['Roll Number', 'Student Name', 'Class', 'Department', 'Email', ...subjects.map((s) => s.name)];
  const sampleRow = [
    'CS24-099',
    'Sample Student',
    'Sem 4 - CS-A',
    'Computer Science',
    'student@university.edu',
    ...subjects.map((s) => Math.round(s.maxMarks * 0.78)),
  ];
  const csvContent = [headers, sampleRow].map((row) => row.map(escapeCsvCell).join(',')).join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, 'edutrack_import_template.csv');
}

export function exportStudentReportCsv(
  student: StudentAnalyzed,
  subjects: Subject[],
  subjectStats: SubjectStats[]
) {
  const statMap = new Map(subjectStats.map((st) => [st.subjectId, st]));
  const lines: string[][] = [
    ['EduTrack Individual Academic Performance Report'],
    ['Generated At', new Date().toLocaleString()],
    [],
    ['Student Name', student.name],
    ['Roll Number', student.rollNumber],
    ['Class / Semester', student.className],
    ['Department', student.department],
    ['Email', student.email || 'N/A'],
    ['Class Rank', `#${student.rank}`],
    ['Total Marks', `${student.totalMarks} / ${student.totalMaxMarks}`],
    ['Percentage', `${student.percentage}%`],
    ['Grade', `${student.grade} (${student.gradeLabel})`],
    ['Result Status', student.passed ? 'Pass' : 'Needs Improvement'],
    [],
    ['Subject', 'Code', 'Score', 'Max Marks', 'Percentage (%)', 'Class Average (%)', 'Difference'],
  ];

  for (const subj of subjects) {
    const score = student.marks[subj.id];
    const pct = typeof score === 'number' && subj.maxMarks > 0 ? Math.round((score / subj.maxMarks) * 10000) / 100 : 0;
    const avgPct = statMap.get(subj.id)?.averagePercentage ?? 0;
    const diff = Math.round((pct - avgPct) * 100) / 100;
    lines.push([
      subj.name,
      subj.code,
      typeof score === 'number' ? String(score) : 'N/A',
      String(subj.maxMarks),
      `${pct}%`,
      `${avgPct}%`,
      `${diff >= 0 ? '+' : ''}${diff}%`,
    ]);
  }

  lines.push([]);
  lines.push(['Strengths', student.strengths.map((s) => `${s.subjectName} (${s.percentage}%)`).join('; ') || 'N/A']);
  lines.push([
    'Areas Requiring Focus',
    student.weaknesses.map((w) => `${w.subjectName} (${w.percentage}%)`).join('; ') || 'None identified',
  ]);
  lines.push([]);
  lines.push(['Personalized Improvement Suggestions']);
  student.suggestions.forEach((s, idx) => {
    lines.push([`${idx + 1}.`, s]);
  });

  const csvContent = lines.map((row) => row.map(escapeCsvCell).join(',')).join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, `${student.rollNumber}_${student.name.replace(/\s+/g, '_')}_report.csv`);
}

export function exportStudentReportPdf(
  student: StudentAnalyzed,
  subjects: Subject[],
  subjectStats: SubjectStats[],
  gradingConfig: GradingConfig
) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const statMap = new Map(subjectStats.map((st) => [st.subjectId, st]));

  // Header band
  doc.setFillColor(29, 78, 216);
  doc.rect(0, 0, 210, 32, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('EduTrack Academic Performance Report', 14, 15);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(`Generated ${new Date().toLocaleDateString()} · Pass Threshold: ${gradingConfig.passPercentage}%`, 14, 23);

  // Student summary box
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(student.name, 14, 43);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  doc.text(`Roll No: ${student.rollNumber}   |   Class: ${student.className}   |   Department: ${student.department}`, 14, 49);
  if (student.email) {
    doc.text(`Email: ${student.email}`, 14, 55);
  }

  // Metric summary row
  const metricsY = student.email ? 61 : 56;
  doc.setFillColor(239, 246, 255);
  doc.roundedRect(14, metricsY, 182, 20, 2, 2, 'F');
  doc.setTextColor(30, 58, 138);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(`Total: ${student.totalMarks} / ${student.totalMaxMarks}`, 20, metricsY + 8);
  doc.text(`Percentage: ${student.percentage}%`, 70, metricsY + 8);
  doc.text(`Grade: ${student.grade} (${student.gradeLabel})`, 115, metricsY + 8);
  doc.text(`Class Rank: #${student.rank}`, 162, metricsY + 8);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(student.passed ? 22 : 185, student.passed ? 163 : 28, student.passed ? 74 : 28);
  doc.text(
    `Result Status: ${student.passed ? 'PASSED' : 'NEEDS IMPROVEMENT'}   |   GPA Equivalent: ${student.gpa.toFixed(1)}`,
    20,
    metricsY + 15
  );

  // Subject marks table
  const tableRows = subjects.map((subj) => {
    const score = student.marks[subj.id];
    const pct = typeof score === 'number' && subj.maxMarks > 0 ? Math.round((score / subj.maxMarks) * 10000) / 100 : 0;
    const avgPct = statMap.get(subj.id)?.averagePercentage ?? 0;
    const diff = Math.round((pct - avgPct) * 100) / 100;
    const passMark = Math.round((gradingConfig.passPercentage / 100) * subj.maxMarks * 100) / 100;
    const subjPass = typeof score === 'number' && score >= passMark;

    return [
      subj.code,
      subj.name,
      typeof score === 'number' ? `${score} / ${subj.maxMarks}` : 'N/A',
      `${pct}%`,
      `${avgPct}%`,
      `${diff >= 0 ? '+' : ''}${diff}%`,
      subjPass ? 'Pass' : 'Below Min',
    ];
  });

  autoTable(doc, {
    startY: metricsY + 26,
    head: [['Code', 'Subject', 'Score', 'Student %', 'Class Avg %', 'Vs Avg', 'Status']],
    body: tableRows,
    theme: 'grid',
    headStyles: { fillColor: [37, 99, 235], textColor: 255, fontSize: 9 },
    bodyStyles: { fontSize: 9, textColor: [30, 41, 59] },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    margin: { left: 14, right: 14 },
  });

  const finalY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? 150;
  let cursorY = finalY + 10;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('Strengths & Weaknesses', 14, cursorY);
  cursorY += 6;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(51, 65, 85);
  const strengthText =
    student.strengths.length > 0
      ? student.strengths.map((s) => `${s.subjectName} (${s.percentage}%)`).join(', ')
      : 'Balanced across subjects';
  const weaknessText =
    student.weaknesses.length > 0
      ? student.weaknesses.map((w) => `${w.subjectName} (${w.percentage}%, ${w.diffFromAvg}% vs avg)`).join(', ')
      : 'No critical weaknesses detected';

  doc.text(`Key Strengths: ${strengthText}`, 14, cursorY);
  cursorY += 6;
  doc.text(`Focus Areas: ${weaknessText}`, 14, cursorY);
  cursorY += 10;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('Personalized Improvement Suggestions', 14, cursorY);
  cursorY += 6;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(51, 65, 85);
  student.suggestions.forEach((suggestion, index) => {
    const wrapped = doc.splitTextToSize(`${index + 1}. ${suggestion}`, 180) as string[];
    doc.text(wrapped, 14, cursorY);
    cursorY += wrapped.length * 5 + 2;
  });

  doc.save(`${student.rollNumber}_${student.name.replace(/\s+/g, '_')}_Report.pdf`);
}
