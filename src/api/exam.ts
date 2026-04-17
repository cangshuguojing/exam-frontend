import http from './http'

export interface Exam {
  id: number; name: string; courseName: string
  startTime: string; duration: number; totalScore: number; passScore: number
  proctorEnabled: boolean; status: string; composeType: string
}

export interface ExamQuestion {
  id: number; examId: number; questionId: number; seq: number; score: number
}

export interface ExamEnrollment {
  id: number; examId: number; studentId: number
  status: string; startedAt?: string; submittedAt?: string
}

export const examApi = {
  list: (params?: Record<string, any>) =>
    http.get<{ records: Exam[]; total: number }>('/exams', { params }),

  get: (id: number) =>
    http.get<Exam>(`/exams/${id}`),

  create: (data: Partial<Exam>) =>
    http.post<Exam>('/exams', data),

  update: (id: number, data: Partial<Exam>) =>
    http.put<void>(`/exams/${id}`, data),

  delete: (id: number) =>
    http.delete<void>(`/exams/${id}`),

  getQuestions: (id: number) =>
    http.get<ExamQuestion[]>(`/exams/${id}/questions`),

  enroll: (id: number) =>
    http.post<ExamEnrollment>(`/exams/${id}/enroll`),

  getEnrollment: (id: number) =>
    http.get<ExamEnrollment>(`/exams/${id}/enrollment`),

  getEnrollments: (id: number) =>
    http.get<ExamEnrollment[]>(`/exams/${id}/enrollments`),
}
