import { request } from './client';
import type {
  ResumeData,
  ResumeRequest,
  ResumeResponse,
} from './resumeTypes';

const RESUME_ENDPOINT = '/api/me/resume';

export function getResume(): Promise<ResumeResponse> {
  return request<ResumeResponse>(RESUME_ENDPOINT);
}

export function saveResume(
  resumeData: ResumeData
): Promise<ResumeResponse> {
  const body: ResumeRequest = { resumeData };

  return request<ResumeResponse>(RESUME_ENDPOINT, {
    method: 'PUT',
    body,
  });
}

export function deleteResume(): Promise<void> {
  return request<void>(RESUME_ENDPOINT, {
    method: 'DELETE',
  });
}
