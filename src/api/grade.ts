import http from './http'

export interface ExamResult {
  id: number; enrollmentId: number; examId: number; studentId: number
  totalScore: number; passScore: number; score?: number
  status: string; blockchainTx?: string; finishedAt: string
}

export interface QuestionStat {
  seq: number
  questionId: number
  type?: string
  avgScore: number
  maxScore: number
  difficulty: number
  discrimination: number
  answerCount: number
}

export interface ExamStats {
  total: number; avg: number; max: number; passRate: number
  distribution: Record<string, number>
  questionStats?: QuestionStat[]
}

export const gradeApi = {
  submit: (data: { enrollmentId: number; examId: number; totalScore: number; passScore: number; score: number }) =>
    http.post<ExamResult>('/grades/submit', data),

  myGrades: () =>
    http.get<ExamResult[]>('/grades/my'),

  byExam: (examId: number) =>
    http.get<ExamResult[]>(`/grades/exam/${examId}`),

  stats: (examId: number) =>
    http.get<ExamStats>(`/grades/exam/${examId}/stats`),

  finalize: (data: { enrollmentId: number; finalScore: number; blockchainTx: string }) =>
    http.post<void>('/grades/finalize', data),
}
