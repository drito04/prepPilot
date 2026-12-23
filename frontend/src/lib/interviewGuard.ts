export const activeInterviewKey = 'preppilot-active-interview';

export function readActiveInterview(): { id: string; path: string; expiresAt: number } | null {
  try {
    const raw = localStorage.getItem(activeInterviewKey);
    if (!raw) return null;
    const value = JSON.parse(raw) as { id?: unknown; path?: unknown; expiresAt?: unknown };
    if (typeof value.id !== 'string' || !/^[0-9a-f-]{36}$/i.test(value.id)
      || value.path !== `/student/interviews/${value.id}` || typeof value.expiresAt!=='number') return null;
    if(value.expiresAt<=Date.now()){localStorage.removeItem(activeInterviewKey);return null;}
    return { id: value.id, path: value.path, expiresAt:value.expiresAt };
  } catch { return null; }
}

export function saveActiveInterview(id: string, endsAt: string) {
  localStorage.setItem(activeInterviewKey, JSON.stringify({ id, path: `/student/interviews/${id}`, expiresAt:new Date(endsAt).getTime() }));
}

export function clearActiveInterview() {
  localStorage.removeItem(activeInterviewKey);
  window.dispatchEvent(new Event('preppilot:interview-unlocked'));
}
