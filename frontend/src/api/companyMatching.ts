import { request } from './client';
export interface CompanyJob {
  id: string; company: string; title: string; description: string;
  aptitudeWeight: number; codingWeight: number; active: boolean;
}
export interface CompanyMatch extends CompanyJob {
  score: number; resumeScore: number; semanticScore: number;
  skillScore: number | null; performanceScore: number | null;
  matchedSkills: string[]; missingRequiredSkills: string[]; missingPreferredSkills: string[];
}
export interface MatchingResult {
  matches: CompanyMatch[];
  performance: { aptitude: number | null; coding: number | null; assessmentCount: number };
  resumeVersion: number; model?: string;
}
export const matchCompanies = () => request<MatchingResult>('/api/me/company-matches', { method: 'POST' });
export const listCompanyJobs = () => request<CompanyJob[]>('/api/admin/company-jobs');
export const saveCompanyJob = (job: Omit<CompanyJob, 'id'>, id?: string) =>
  request<CompanyJob>(`/api/admin/company-jobs${id ? `/${id}` : ''}`, { method: id ? 'PUT' : 'POST', body: job });
