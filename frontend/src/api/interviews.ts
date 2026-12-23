import { request } from './client';
export type InterviewParticipant = { userId:string; name:string; role:'MODERATOR'|'PARTICIPANT';
  status:'INVITED'|'WAITING'|'ADMITTED'|'REMOVED';canEdit:boolean;canPublish:boolean;recordingConsent:boolean };
export type InterviewSummary = {id:string;title:string;kind:'INTERVIEW'|'GD';status:string;scheduledAt:string};
export type InterviewSession = InterviewSummary & {capacity:number;durationSeconds:number;endsAt:string|null;serverTime:string;
  invitations:{id:string;email:string;deliveryStatus:'PENDING'|'SENT'|'FAILED';sentAt:string|null;claimedUserId:string|null}[];
  questions:{id:string;prompt:string;position:number;createdAt:string;assignedBy:string}[];
  proctorEvents:{id:string;userId:string;name:string;eventType:string;signals:string[];detail:Record<string,unknown>;startedAt:string;endedAt:string|null;durationMs:number|null;violationCount:number}[];
  proctorWarnings:{id:string;message:string;issuedAt:string}[];
  codingEnabled:boolean;language:'PYTHON'|'JAVA'|'CPP';document:string|null;recordingStatus:string;executionRunning?:boolean;
  execution:{stdout:string;stderr:string;status:string|null;code:number|null;runtimeMs:number|null;language:string;sourceCode:string;stdin:string;executedAt:string}|null;
  participants:InterviewParticipant[];chat:{id:string;userId:string;name:string;body:string;createdAt:string}[]};
const base='/realtime-api/interviews';
export const interviews = {
  list:()=>request<InterviewSummary[]>(base),
  create:(body:unknown)=>request<{id:string}>(base,{method:'POST',body}),
  get:(id:string)=>request<InterviewSession>(`${base}/${id}`),
  command:(id:string,body:unknown)=>request(`${base}/${id}/commands`,{method:'POST',body}),
  media:(id:string)=>request<{token:string;url:string}>(`${base}/${id}/media`,{method:'POST'}),
  run:(id:string,stdin:string)=>request(`${base}/${id}/run`,{method:'POST',body:{stdin}}),
  proctorEvent:(id:string,body:unknown)=>request(`${base}/${id}/proctor-events`,{method:'POST',body}),
};
