import http from './http'

export interface Question {
  id: number; type: string; content: string; options?: string
  answer?: string; refAnswer?: string; difficulty: string
  category?: string; score: number; usedCount: number
}

export const questionApi = {
  list: (params?: Record<string, any>) =>
    http.get<{ records: Question[]; total: number }>('/questions', { params }),

  get: (id: number) =>
    http.get<Question>(`/questions/${id}`),

  create: (data: Partial<Question>) =>
    http.post<void>('/questions', data),

  update: (id: number, data: Partial<Question>) =>
    http.put<void>(`/questions/${id}`, data),

  delete: (id: number) =>
    http.delete<void>(`/questions/${id}`),

  importFile: (file: File) => {
    const fd = new FormData()
    fd.append('file', file)
    return http.post<{ successCount: number; failCount: number }>(
      '/questions/import', fd,
      { headers: { 'Content-Type': 'multipart/form-data' } }
    )
  },
}
