import http from './http'

export interface LoginRequest { username: string; password: string }
export interface UserInfo {
  id: number; username: string; realName: string
  studentNo: string; email: string; role: string
  faceRegistered: boolean; avatar?: string
}
export interface LoginResponse { token: string; userInfo: UserInfo }

export const authApi = {
  login: (data: LoginRequest) =>
    http.post<LoginResponse>('/auth/login', data),

  getMe: () =>
    http.get<UserInfo>('/auth/me'),
}
