export interface GradeRule {
  grade: string;
  minPercentage: number;
  maxPercentage: number;
  label: string;
  gpa: number;
}

export interface GradingConfig {
  passPercentage: number;
  scale: GradeRule[];
}

export interface Subject {
  id: number;
  code: string;
  name: string;
  maxMarks: number;
  displayOrder: number;
}

export interface HistoricalRecord {
  termLabel: string;
  termOrder: number;
  percentage: number;
}

export interface StudentRaw {
  id: number;
  rollNumber: string;
  name: string;
  className: string;
  department: string;
  email: string;
  marks: Record<number, number>; // subjectId -> score
  history: HistoricalRecord[];
  createdAt: string;
  updatedAt: string;
}

export interface StudentAnalyzed extends StudentRaw {
  totalMarks: number;
  totalMaxMarks: number;
  averageMarks: number;
  percentage: number;
  grade: string;
  gradeLabel: string;
  gpa: number;
  passed: boolean;
  failedSubjects: { subjectId: number; subjectName: string; score: number; passThreshold: number }[];
  rank: number;
  strengths: { subjectId: number; subjectName: string; score: number; percentage: number; diffFromAvg: number }[];
  weaknesses: { subjectId: number; subjectName: string; score: number; percentage: number; diffFromAvg: number }[];
  suggestions: string[];
  trendStatus: 'improving' | 'declining' | 'stable' | 'insufficient';
  trendDelta: number | null; // change from earliest/previous term to current percentage
}

export interface SubjectStats {
  subjectId: number;
  code: string;
  name: string;
  maxMarks: number;
  averageScore: number;
  averagePercentage: number;
  highestScore: number;
  highestStudentName: string;
  lowestScore: number;
  lowestStudentName: string;
  passCount: number;
  failCount: number;
  passRate: number;
}

export interface GradeDistributionItem {
  grade: string;
  label: string;
  count: number;
  percentage: number;
}

export interface HistogramBin {
  range: string;
  min: number;
  max: number;
  count: number;
}

export interface ActivityItem {
  id: number;
  action: string;
  details: string;
  category: 'student' | 'marks' | 'import' | 'config' | 'system';
  createdAt: string;
}

export interface CohortSummary {
  totalStudents: number;
  averageMarks: number;
  averagePercentage: number;
  highestMarks: number;
  highestPercentage: number;
  highestStudentName: string;
  lowestMarks: number;
  lowestPercentage: number;
  lowestStudentName: string;
  passCount: number;
  failCount: number;
  passPercentage: number;
  failPercentage: number;
}

export interface ClassTrendPoint {
  termLabel: string;
  termOrder: number;
  overallAverage: number;
  byClass: Record<string, number>;
}

export interface DashboardPayload {
  summary: CohortSummary;
  subjects: Subject[];
  subjectStats: SubjectStats[];
  students: StudentAnalyzed[];
  topStudents: StudentAnalyzed[];
  studentsNeedingImprovement: StudentAnalyzed[];
  weakestSubjects: SubjectStats[];
  gradeDistribution: GradeDistributionItem[];
  histogram: HistogramBin[];
  classTrends: ClassTrendPoint[];
  gradingConfig: GradingConfig;
  activities: ActivityItem[];
  classes: string[];
  departments: string[];
}
