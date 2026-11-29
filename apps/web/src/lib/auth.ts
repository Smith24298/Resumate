import { apiRequest } from './api'

export interface AuthUser {
  id: string
  email: string
  full_name: string
}

export interface RegisterData {
  full_name: string
  email: string
  password: string
}

export interface LoginData {
  email: string
  password: string
}

interface MessageResponse {
  message: string
}

export function register(data: RegisterData) {
  return apiRequest<AuthUser>('/auth/register', {
    method: 'POST',
    body: data,
  })
}

export function login(data: LoginData) {
  return apiRequest<AuthUser>('/auth/login', {
    method: 'POST',
    body: data,
  })
}

export function getCurrentUser() {
  return apiRequest<AuthUser>('/users/me')
}

export function refreshSession() {
  return apiRequest<AuthUser>('/auth/refresh-token', {
    method: 'POST',
  })
}

export function logout() {
  return apiRequest<MessageResponse>('/auth/logout', {
    method: 'POST',
  })
}
