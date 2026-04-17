import http from './http'

export interface ProctorEvent {
  id: number; enrollmentId: number; examId: number; studentId: number
  eventType: string; description?: string
  evidenceUrl?: string; blockchainTx?: string; createdAt: string
}

export const proctorApi = {
  snapshot: (enrollmentId: number, examId: number, file: File) => {
    const fd = new FormData()
    fd.append('enrollmentId', String(enrollmentId))
    fd.append('examId', String(examId))
    fd.append('file', file)
    return http.post<string>('/proctor/snapshot', fd, {
      headers: { 'Content-Type': 'multipart/form-data' }
    })
  },

  verify: (data: { enrollmentId: number; examId: number; passed: boolean; evidenceUrl?: string }) =>
    http.post<void>('/proctor/verify', data),

  anomaly: (data: { enrollmentId: number; examId: number; description: string; evidenceUrl?: string }) =>
    http.post<void>('/proctor/anomaly', data),

  anchor: (data: { enrollmentId: number; examId: number; dataHash: string; blockchainTx: string }) =>
    http.post<void>('/proctor/anchor', data),

  getEvents: (enrollmentId: number) =>
    http.get<ProctorEvent[]>(`/proctor/events/${enrollmentId}`),

  getAnomalies: (examId: number, limit = 50) =>
    http.get<ProctorEvent[]>(`/proctor/anomalies/${examId}`, { params: { limit } }),

  getBlockchain: (enrollmentId: number) =>
    http.get<ProctorEvent[]>(`/proctor/blockchain/${enrollmentId}`),
}
