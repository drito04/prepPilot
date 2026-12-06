import { request } from './client';

export interface AptitudeExam {
  id: string;
  title: string;
  durationSeconds: number;
  questionCount: number;
  assigned: boolean;
  scheduledAt: string | null;
  closesAt: string | null;
  notificationUnread: boolean;
  maxScore: number;
  codingDurationSeconds: number;
  attempt: { id: string; status: AptitudeAttempt['status']; score: number | null } | null;
}

export type QuestionStatus = 'UNSEEN' | 'UNANSWERED' | 'ANSWERED' | 'MARKED_FOR_REVIEW';

export interface AptitudeAttempt {
  assigned: boolean;
  codingMax: number;
  codingDurationSeconds: number;
  phase: 'APTITUDE' | 'CODING_READY' | 'CODING' | 'FINISHED';
  examType: 'TEST' | 'PRACTICE';
  attemptId: string;
  status: 'IN_PROGRESS' | 'SUBMITTED' | 'EXPIRED';
  expiresAt: string;
  serverTime: string;
  candidateName: string;
  score: number | null;
  maxScore: number;
  questions: {
    id: string;
    statement: string;
    difficulty: string;
    questionType: 'MCQ' | 'FILL_IN';
    options: { id: string; body: string }[];
  }[];
  progress: {
    number: number;
    questionId: string;
    status: QuestionStatus;
    selectedOptionId: string | null;
    answerText: string | null;
    markedForReview: boolean;
  }[];
}

export type QuestionAction =
  | { action: 'SAVE'; optionId: string }
  | { action: 'SAVE'; answerText: string }
  | { action: 'VISIT' | 'CLEAR' | 'MARK_FOR_REVIEW' | 'UNMARK_FOR_REVIEW' };

const base = '/api/aptitude';

export interface PracticeQuestion {
  id: string;
  topic: string;
  difficulty: string;
  companies: string[];
}

export const listPracticeQuestions = () => request<PracticeQuestion[]>(`${base}/practice/questions`);
export const createPractice = (questionIds: string[], durationMinutes: number) =>
  request<AptitudeAttempt>(`${base}/practice/attempts`, { method: 'POST', body: { questionIds, durationMinutes } });

export const listExams = () => request<AptitudeExam[]>(`${base}/exams`);
export const unreadAssignments = () => request<number>(`${base}/assigned/unread`);
export const markAssignmentRead = (id: string) =>
  request<void>(`${base}/assigned/${id}/read`, { method: 'PUT' });
export const activeAssessment = () =>
  request<{ attemptId: string | null }>('/api/attempts/active-assessment');
export const attemptChangedEvent = 'preppilot:attempt-changed';

async function trackAttempt(response: Promise<AptitudeAttempt>) {
  const attempt = await response;
  window.dispatchEvent(new CustomEvent(attemptChangedEvent, { detail: attempt }));
  return attempt;
}

export const startExam = (id: string) =>
  trackAttempt(request<AptitudeAttempt>(`${base}/exams/${id}/attempts`, { method: 'POST' }));
export const getAttempt = (id: string) => trackAttempt(request<AptitudeAttempt>(`${base}/attempts/${id}`));
export const submitAttempt = (id: string) =>
  trackAttempt(request<AptitudeAttempt>(`${base}/attempts/${id}/submit`, { method: 'POST' }));
export const startCoding = (id: string) =>
  trackAttempt(request<AptitudeAttempt>(`${base}/attempts/${id}/start-coding`, { method: 'POST' }));
export const finishCoding = (id: string) =>
  trackAttempt(request<AptitudeAttempt>(`${base}/attempts/${id}/finish-coding`, { method: 'POST' }));
export const updateQuestion = (id: string, questionId: string, body: QuestionAction) =>
  trackAttempt(request<AptitudeAttempt>(`${base}/attempts/${id}/questions/${questionId}`, { method: 'PUT', body }));

