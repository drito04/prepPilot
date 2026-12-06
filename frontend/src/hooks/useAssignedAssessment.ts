import { useEffect, useRef, useState } from 'react';
import { matchPath, useLocation, useNavigate } from 'react-router';
import { activeAssessment, attemptChangedEvent, getAttempt, type AptitudeAttempt } from '../api/aptitude';
import { ApiError } from '../api/client';

function attemptAt(path: string) {
  return (matchPath('/student/aptitude/attempts/:attemptId', path)
    ?? matchPath('/student/attempts/:attemptId/coding', path)
    ?? matchPath('/student/attempts/:attemptId/coding/:problemId', path))?.params.attemptId;
}

export function useAssignedAssessment(studentId?: string) {
  const key = studentId ? `preppilot.active-assessment.${studentId}` : '';
  const [lock, setLock] = useState(() => ({ key, id: key ? sessionStorage.getItem(key) : null }));
  const attemptId = lock.key === key && key ? lock.id : null;
  const finished = useRef(new Set<string>());
  const { pathname } = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (!key) return;
    function onAttempt(event: Event) {
      const attempt = (event as CustomEvent<AptitudeAttempt>).detail;
      if (!attempt.assigned || finished.current.has(attempt.attemptId)) return;
      const stored = sessionStorage.getItem(key);
      if (attempt.phase === 'FINISHED') {
        finished.current.add(attempt.attemptId);
        if (stored !== attempt.attemptId) return;
        sessionStorage.removeItem(key);
        setLock({ key, id: null });
      } else if (!stored || stored === attempt.attemptId) {
        sessionStorage.setItem(key, attempt.attemptId);
        setLock((current) => current.key === key && current.id === attempt.attemptId
          ? current : { key, id: attempt.attemptId });
      }
    }
    window.addEventListener(attemptChangedEvent, onAttempt);
    return () => window.removeEventListener(attemptChangedEvent, onAttempt);
  }, [key]);

  useEffect(() => {
    if (!key || attemptId) return;
    let mounted = true;
    let checking = false;
    async function check() {
      if (checking) return;
      checking = true;
      try {
        const { attemptId: active } = await activeAssessment();
        if (mounted && active && !sessionStorage.getItem(key) && !finished.current.has(active)) {
          sessionStorage.setItem(key, active);
          setLock({ key, id: active });
        }
      } catch {
        // The attempt page can still restore the lock when it loads.
      } finally {
        checking = false;
      }
    }
    void check();
    window.addEventListener('focus', check);
    return () => {
      mounted = false;
      window.removeEventListener('focus', check);
    };
  }, [key, attemptId]);

  useEffect(() => {
    if (!attemptId) return;
    let mounted = true;
    const refresh = () => {
      void getAttempt(attemptId).catch((error: ApiError) => {
        if (!mounted || ![403, 404].includes(error.status)) return;
        if (sessionStorage.getItem(key) !== attemptId) return;
        sessionStorage.removeItem(key);
        setLock({ key, id: null });
      });
    };
    const interval = window.setInterval(refresh, 15000);
    if (attemptAt(window.location.pathname) !== attemptId) refresh();
    return () => {
      mounted = false;
      window.clearInterval(interval);
    };
  }, [attemptId, key]);

  useEffect(() => {
    if (attemptId && attemptAt(pathname) !== attemptId) {
      navigate(`/student/aptitude/attempts/${attemptId}`, { replace: true });
    }
  }, [attemptId, navigate, pathname]);

  return { attemptId, canShowPage: !attemptId || attemptAt(pathname) === attemptId };
}
