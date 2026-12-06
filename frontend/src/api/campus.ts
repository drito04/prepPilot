import { request } from './client';

export interface CampusProfile {
  id: string;
  name: string;
  department: string | null;
  rollNumber: string | null;
  cgpa: number | null;
  tenthMarks: number | null;
  twelfthMarks: number | null;
  hasResume: boolean;
  hasPhoto: boolean;
  complete: boolean;
}

interface BankItem { id: string; topic: string; difficulty: string; company: string | null; label: string; assignable: boolean; tags?: string[] }
export interface AssessmentBank {
  aptitude: BankItem[];
  coding: BankItem[];
  topics: { id: string; name: string; category: string }[];
}

export const campusProfile = () => request<CampusProfile>('/api/me/campus-profile');
export const saveCampusProfile = (body: FormData) => request<CampusProfile>('/api/me/campus-profile', { method: 'PUT', body });
export const campusPhoto = () => request<Blob>('/api/me/campus-profile/photo', { responseType: 'blob' });
export const staffStudents = () => request<CampusProfile[]>('/api/staff/students');
export const assessmentBank = () => request<AssessmentBank>('/api/staff/assessments/bank');
export const assignAssessment = (body: unknown) =>
  request<{ id: string; assignedCount: number }>('/api/staff/assessments', { method: 'POST', body });

export async function downloadResume(studentId?: string) {
  const path = studentId ? `/api/staff/students/${studentId}/resume` : '/api/me/campus-profile/resume';
  const documentBlob = await request<Blob>(path, { responseType: 'blob' });
  const url = URL.createObjectURL(documentBlob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'resume.pdf';
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

