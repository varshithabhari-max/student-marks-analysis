import { db, getGradingConfig } from './db.ts';
import type {
  ActivityItem,
  ClassTrendPoint,
  CohortSummary,
  DashboardPayload,
  GradeDistributionItem,
  GradeRule,
  HistogramBin,
  HistoricalRecord,
  StudentAnalyzed,
  Subject,
  SubjectStats,
} from '../src/types/academic.ts';

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function resolveGrade(percentage: number, scale: GradeRule[]): GradeRule {
  const sorted = [...scale].sort((a, b) => b.minPercentage - a.minPercentage);
  for (const rule of sorted) {
    if (percentage >= rule.minPercentage) {
      return rule;
    }
  }
  return (
    sorted[sorted.length - 1] ?? {
      grade: 'F',
      minPercentage: 0,
      maxPercentage: 39.99,
      label: 'Needs Improvement',
      gpa: 0,
    }
  );
}

function buildSuggestions(
  percentage: number,
  passPercentage: number,
  failedSubjects: { subjectName: string; score: number; passThreshold: number }[],
  weaknesses: { subjectName: string; percentage: number; diffFromAvg: number }[],
  strengths: { subjectName: string; percentage: number }[],
  trendStatus: string
): string[] {
  const suggestions: string[] = [];

  if (failedSubjects.length > 0) {
    const names = failedSubjects.map((f) => `${f.subjectName} (${round2(f.score)} / min ${round2(f.passThreshold)})`);
    suggestions.push(
      `Immediate remedial focus required in ${names.join(', ')} to clear the ${passPercentage}% minimum threshold.`
    );
  }

  if (weaknesses.length > 0) {
    const primaryWeak = weaknesses[0];
    suggestions.push(
      `Schedule targeted practice and weekly diagnostic quizzes in ${primaryWeak.subjectName}, currently ${Math.abs(round2(primaryWeak.diffFromAvg))}% below the cohort average.`
    );
  }

  if (trendStatus === 'declining') {
    suggestions.push(
      'Performance has declined compared to earlier assessments; arrange a 1-on-1 faculty mentoring check-in to address recent concept gaps.'
    );
  } else if (trendStatus === 'improving') {
    suggestions.push(
      'Positive upward trajectory across recorded terms; maintain current study cadence and attempt higher-difficulty problem sets.'
    );
  }

  if (strengths.length > 0 && percentage >= 75) {
    suggestions.push(
      `Strong mastery demonstrated in ${strengths[0].subjectName} (${round2(strengths[0].percentage)}%). Consider peer tutoring or advanced elective projects.`
    );
  } else if (suggestions.length === 0) {
    suggestions.push(
      'Consistent balanced performance across subjects. Focus on timed mock tests to push borderline subjects into the next grade tier.'
    );
  }

  return suggestions;
}

export function computeDashboardPayload(): DashboardPayload {
  const gradingConfig = getGradingConfig();

  const subjectRows = db
    .prepare('SELECT id, code, name, max_marks, display_order FROM subjects ORDER BY display_order ASC, id ASC')
    .all() as { id: number; code: string; name: string; max_marks: number; display_order: number }[];

  const subjects: Subject[] = subjectRows.map((r) => ({
    id: r.id,
    code: r.code,
    name: r.name,
    maxMarks: r.max_marks,
    displayOrder: r.display_order,
  }));

  const studentRows = db
    .prepare(
      'SELECT id, roll_number, name, class_name, department, email, created_at, updated_at FROM students ORDER BY id ASC'
    )
    .all() as {
    id: number;
    roll_number: string;
    name: string;
    class_name: string;
    department: string;
    email: string;
    created_at: string;
    updated_at: string;
  }[];

  const markRows = db
    .prepare('SELECT student_id, subject_id, score FROM marks')
    .all() as { student_id: number; subject_id: number; score: number }[];

  const historyRows = db
    .prepare('SELECT student_id, term_label, term_order, percentage FROM historical_records ORDER BY term_order ASC')
    .all() as { student_id: number; term_label: string; term_order: number; percentage: number }[];

  const activityRows = db
    .prepare('SELECT id, action, details, category, created_at FROM activities ORDER BY id DESC LIMIT 20')
    .all() as { id: number; action: string; details: string; category: ActivityItem['category']; created_at: string }[];

  const marksByStudent = new Map<number, Record<number, number>>();
  for (const m of markRows) {
    let map = marksByStudent.get(m.student_id);
    if (!map) {
      map = {};
      marksByStudent.set(m.student_id, map);
    }
    map[m.subject_id] = m.score;
  }

  const historyByStudent = new Map<number, HistoricalRecord[]>();
  for (const h of historyRows) {
    let arr = historyByStudent.get(h.student_id);
    if (!arr) {
      arr = [];
      historyByStudent.set(h.student_id, arr);
    }
    arr.push({ termLabel: h.term_label, termOrder: h.term_order, percentage: h.percentage });
  }

  // First pass: compute subject-level averages so we can compare each student against class average
  const subjectTotals = new Map<number, { sum: number; count: number; max: number; maxName: string; min: number; minName: string; passCount: number }>();
  for (const subj of subjects) {
    subjectTotals.set(subj.id, {
      sum: 0,
      count: 0,
      max: -Infinity,
      maxName: '—',
      min: Infinity,
      minName: '—',
      passCount: 0,
    });
  }

  for (const s of studentRows) {
    const smarks = marksByStudent.get(s.id) ?? {};
    for (const subj of subjects) {
      const score = smarks[subj.id];
      if (typeof score === 'number' && !Number.isNaN(score)) {
        const agg = subjectTotals.get(subj.id)!;
        agg.sum += score;
        agg.count += 1;
        if (score > agg.max) {
          agg.max = score;
          agg.maxName = s.name;
        }
        if (score < agg.min) {
          agg.min = score;
          agg.minName = s.name;
        }
        const passThreshold = (gradingConfig.passPercentage / 100) * subj.maxMarks;
        if (score >= passThreshold) {
          agg.passCount += 1;
        }
      }
    }
  }

  const subjectStats: SubjectStats[] = subjects.map((subj) => {
    const agg = subjectTotals.get(subj.id)!;
    const avgScore = agg.count > 0 ? round2(agg.sum / agg.count) : 0;
    const avgPct = subj.maxMarks > 0 && agg.count > 0 ? round2((avgScore / subj.maxMarks) * 100) : 0;
    const failCount = Math.max(0, agg.count - agg.passCount);
    return {
      subjectId: subj.id,
      code: subj.code,
      name: subj.name,
      maxMarks: subj.maxMarks,
      averageScore: avgScore,
      averagePercentage: avgPct,
      highestScore: agg.count > 0 ? round2(agg.max) : 0,
      highestStudentName: agg.count > 0 ? agg.maxName : '—',
      lowestScore: agg.count > 0 ? round2(agg.min) : 0,
      lowestStudentName: agg.count > 0 ? agg.minName : '—',
      passCount: agg.passCount,
      failCount,
      passRate: agg.count > 0 ? round2((agg.passCount / agg.count) * 100) : 0,
    };
  });

  const subjectAvgPctMap = new Map<number, number>(subjectStats.map((st) => [st.subjectId, st.averagePercentage]));

  // Second pass: analyze each student
  const rawAnalyzed: StudentAnalyzed[] = studentRows.map((s) => {
    const smarks = marksByStudent.get(s.id) ?? {};
    const history = historyByStudent.get(s.id) ?? [];

    let totalMarks = 0;
    let totalMaxMarks = 0;
    let scoredSubjects = 0;
    const failedSubjects: StudentAnalyzed['failedSubjects'] = [];
    const subjectComparisons: {
      subjectId: number;
      subjectName: string;
      score: number;
      percentage: number;
      diffFromAvg: number;
    }[] = [];

    for (const subj of subjects) {
      const score = smarks[subj.id];
      if (typeof score === 'number' && !Number.isNaN(score)) {
        totalMarks += score;
        totalMaxMarks += subj.maxMarks;
        scoredSubjects += 1;

        const pct = subj.maxMarks > 0 ? (score / subj.maxMarks) * 100 : 0;
        const passThreshold = round2((gradingConfig.passPercentage / 100) * subj.maxMarks);
        if (score < passThreshold) {
          failedSubjects.push({
            subjectId: subj.id,
            subjectName: subj.name,
            score: round2(score),
            passThreshold,
          });
        }

        const classAvgPct = subjectAvgPctMap.get(subj.id) ?? 0;
        subjectComparisons.push({
          subjectId: subj.id,
          subjectName: subj.name,
          score: round2(score),
          percentage: round2(pct),
          diffFromAvg: round2(pct - classAvgPct),
        });
      }
    }

    const averageMarks = scoredSubjects > 0 ? round2(totalMarks / scoredSubjects) : 0;
    const percentage = totalMaxMarks > 0 ? round2((totalMarks / totalMaxMarks) * 100) : 0;
    const gradeRule = resolveGrade(percentage, gradingConfig.scale);
    const passed = scoredSubjects > 0 && percentage >= gradingConfig.passPercentage && failedSubjects.length === 0;

    const strengths = [...subjectComparisons]
      .sort((a, b) => b.percentage - a.percentage)
      .filter((x) => x.percentage >= gradingConfig.passPercentage)
      .slice(0, 2);

    const weaknesses = [...subjectComparisons]
      .sort((a, b) => a.diffFromAvg - b.diffFromAvg)
      .filter((x) => x.diffFromAvg < 0 || x.percentage < gradingConfig.passPercentage)
      .slice(0, 2);

    let trendStatus: StudentAnalyzed['trendStatus'] = 'insufficient';
    let trendDelta: number | null = null;
    if (history.length > 0) {
      const prev = history[history.length - 1].percentage;
      trendDelta = round2(percentage - prev);
      if (trendDelta >= 2) trendStatus = 'improving';
      else if (trendDelta <= -2) trendStatus = 'declining';
      else trendStatus = 'stable';
    }

    const suggestions = buildSuggestions(
      percentage,
      gradingConfig.passPercentage,
      failedSubjects,
      weaknesses,
      strengths,
      trendStatus
    );

    return {
      id: s.id,
      rollNumber: s.roll_number,
      name: s.name,
      className: s.class_name,
      department: s.department,
      email: s.email,
      marks: smarks,
      history,
      createdAt: s.created_at,
      updatedAt: s.updated_at,
      totalMarks: round2(totalMarks),
      totalMaxMarks: round2(totalMaxMarks),
      averageMarks,
      percentage,
      grade: gradeRule.grade,
      gradeLabel: gradeRule.label,
      gpa: gradeRule.gpa,
      passed,
      failedSubjects,
      rank: 0,
      strengths,
      weaknesses,
      suggestions,
      trendStatus,
      trendDelta,
    };
  });

  // Sort by percentage desc, then totalMarks desc, assign dense/standard competition rank
  const sortedByPerf = [...rawAnalyzed].sort((a, b) => b.percentage - a.percentage || b.totalMarks - a.totalMarks);
  let currentRank = 0;
  let lastPct = -1;
  sortedByPerf.forEach((student, idx) => {
    if (student.percentage !== lastPct) {
      currentRank = idx + 1;
      lastPct = student.percentage;
    }
    student.rank = currentRank;
  });

  // Summary metrics
  const totalStudents = sortedByPerf.length;
  let sumTotalMarks = 0;
  let sumPct = 0;
  let passCount = 0;
  for (const s of sortedByPerf) {
    sumTotalMarks += s.totalMarks;
    sumPct += s.percentage;
    if (s.passed) passCount += 1;
  }

  const highestStudent = sortedByPerf[0];
  const lowestStudent = sortedByPerf[sortedByPerf.length - 1];
  const failCount = totalStudents - passCount;

  const summary: CohortSummary = {
    totalStudents,
    averageMarks: totalStudents > 0 ? round2(sumTotalMarks / totalStudents) : 0,
    averagePercentage: totalStudents > 0 ? round2(sumPct / totalStudents) : 0,
    highestMarks: highestStudent ? highestStudent.totalMarks : 0,
    highestPercentage: highestStudent ? highestStudent.percentage : 0,
    highestStudentName: highestStudent ? highestStudent.name : '—',
    lowestMarks: lowestStudent ? lowestStudent.totalMarks : 0,
    lowestPercentage: lowestStudent ? lowestStudent.percentage : 0,
    lowestStudentName: lowestStudent ? lowestStudent.name : '—',
    passCount,
    failCount,
    passPercentage: totalStudents > 0 ? round2((passCount / totalStudents) * 100) : 0,
    failPercentage: totalStudents > 0 ? round2((failCount / totalStudents) * 100) : 0,
  };

  // Grade distribution ordered by scale
  const orderedScale = [...gradingConfig.scale].sort((a, b) => b.minPercentage - a.minPercentage);
  const gradeCounts = new Map<string, number>();
  for (const s of sortedByPerf) {
    gradeCounts.set(s.grade, (gradeCounts.get(s.grade) ?? 0) + 1);
  }
  const gradeDistribution: GradeDistributionItem[] = orderedScale.map((rule) => {
    const count = gradeCounts.get(rule.grade) ?? 0;
    return {
      grade: rule.grade,
      label: rule.label,
      count,
      percentage: totalStudents > 0 ? round2((count / totalStudents) * 100) : 0,
    };
  });

  // Histogram bins (0-20, 20-40, 40-60, 60-75, 75-90, 90-100)
  const bins = [
    { range: '0–39%', min: 0, max: 39.99 },
    { range: '40–49%', min: 40, max: 49.99 },
    { range: '50–59%', min: 50, max: 59.99 },
    { range: '60–69%', min: 60, max: 69.99 },
    { range: '70–79%', min: 70, max: 79.99 },
    { range: '80–89%', min: 80, max: 89.99 },
    { range: '90–100%', min: 90, max: 100.01 },
  ];
  const histogram: HistogramBin[] = bins.map((b) => ({
    range: b.range,
    min: b.min,
    max: b.max,
    count: sortedByPerf.filter((s) => s.percentage >= b.min && s.percentage <= b.max).length,
  }));

  // Class trends across historical terms + Current term
  const termMap = new Map<number, { label: string; sum: number; count: number; byClass: Map<string, { sum: number; count: number }> }>();
  const studentClassById = new Map<number, string>(sortedByPerf.map((s) => [s.id, s.className]));

  for (const h of historyRows) {
    const cls = studentClassById.get(h.student_id);
    if (!cls) continue;
    let entry = termMap.get(h.term_order);
    if (!entry) {
      entry = { label: h.term_label, sum: 0, count: 0, byClass: new Map() };
      termMap.set(h.term_order, entry);
    }
    entry.sum += h.percentage;
    entry.count += 1;
    const cAgg = entry.byClass.get(cls) ?? { sum: 0, count: 0 };
    cAgg.sum += h.percentage;
    cAgg.count += 1;
    entry.byClass.set(cls, cAgg);
  }

  const classTrends: ClassTrendPoint[] = [...termMap.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([order, entry]) => {
      const byClass: Record<string, number> = {};
      for (const [cls, agg] of entry.byClass.entries()) {
        byClass[cls] = round2(agg.sum / agg.count);
      }
      return {
        termLabel: entry.label,
        termOrder: order,
        overallAverage: entry.count > 0 ? round2(entry.sum / entry.count) : 0,
        byClass,
      };
    });

  if (sortedByPerf.length > 0) {
    const currentByClass: Record<string, number> = {};
    const classAgg = new Map<string, { sum: number; count: number }>();
    for (const s of sortedByPerf) {
      const agg = classAgg.get(s.className) ?? { sum: 0, count: 0 };
      agg.sum += s.percentage;
      agg.count += 1;
      classAgg.set(s.className, agg);
    }
    for (const [cls, agg] of classAgg.entries()) {
      currentByClass[cls] = round2(agg.sum / agg.count);
    }
    const nextOrder = classTrends.length > 0 ? classTrends[classTrends.length - 1].termOrder + 1 : 1;
    classTrends.push({
      termLabel: 'Current',
      termOrder: nextOrder,
      overallAverage: summary.averagePercentage,
      byClass: currentByClass,
    });
  }

  const topStudents = sortedByPerf.slice(0, 5);
  const studentsNeedingImprovement = [...sortedByPerf]
    .filter((s) => !s.passed || s.percentage < 60)
    .sort((a, b) => a.percentage - b.percentage);

  const weakestSubjects = [...subjectStats]
    .sort((a, b) => a.averagePercentage - b.averagePercentage);

  const classes = Array.from(new Set(sortedByPerf.map((s) => s.className))).sort();
  const departments = Array.from(new Set(sortedByPerf.map((s) => s.department))).sort();

  return {
    summary,
    subjects,
    subjectStats,
    students: sortedByPerf,
    topStudents,
    studentsNeedingImprovement,
    weakestSubjects,
    gradeDistribution,
    histogram,
    classTrends,
    gradingConfig,
    activities: activityRows.map((a) => ({
      id: a.id,
      action: a.action,
      details: a.details,
      category: a.category,
      createdAt: a.created_at,
    })),
    classes,
    departments,
  };
}
