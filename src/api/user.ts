import http from './http'

export interface User {
  id: number; username: string; realName: string
  studentNo?: string; email?: string; role: string
  enabled: boolean; faceRegistered: boolean; avatar?: string
}

export const userApi = {
  list: (params?: Record<string, any>) =>
    http.get<{ records: User[]; total: number }>('/users', { params }),

  create: (data: Partial<User> & { password: string }) =>
    http.post<void>('/users', data),

  update: (id: number, data: Partial<User>) =>
    http.put<void>(`/users/${id}`, data),

  resetPassword: (id: number) =>
    http.post<void>(`/users/${id}/reset-password`),

  toggleEnabled: (id: number) =>
    http.patch<void>(`/users/${id}/toggle-enabled`),

  faceRegister: (id: number, featureJson: string) =>
    http.post<void>(`/users/${id}/face-register`, featureJson, {
      headers: { 'Content-Type': 'text/plain' }
    }),

  importFile: (file: File) => {
    const fd = new FormData()
    fd.append('file', file)
    return http.post<{ successCount: number; failCount: number }>(
      '/users/import', fd,
      { headers: { 'Content-Type': 'multipart/form-data' } }
    )
  },
}
