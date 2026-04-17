import http from './http'

export interface StudentAnswer {
  id: number; enrollmentId: number; examId: number; studentId: number
  questionId: number; content: string
  autoScore?: number; manualScore?: number; finalScore?: number
  comment?: string; gradeStatus: string
}

export const answerApi = {
  save: (data: { enrollmentId: number; examId: number; questionId: number; content: string }) =>
    http.post<void>('/answers', data),

  list: (enrollmentId: number) =>
    http.get<StudentAnswer[]>(`/answers/enrollment/${enrollmentId}`),

  autoGrade: (enrollmentId: number, correctAnswers: Record<number, string>) =>
    http.post<void>(`/answers/auto-grade/${enrollmentId}`, correctAnswers),

  manualGrade: (data: { answerId: number; score: number; comment: string }) =>
    http.post<void>('/answers/manual-grade', data),

  getByQuestion: (examId: number, questionId: number) =>
    http.get<StudentAnswer[]>(`/answers/exam/${examId}/question/${questionId}`),
}
