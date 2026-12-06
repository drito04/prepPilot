import { useEffect, useRef, useState } from 'react';
import { ApiError, request } from '../api/client';
import { enterAssessmentFullscreen } from '../lib/assessmentFullscreen';
import { Button } from './Button';

export function AssessmentGuard({ attemptId }: { attemptId: string }) {
  const [fullscreen, setFullscreen] = useState(document.fullscreenElement === document.documentElement);
  const warningKey = 'preppilot.assessment-warning.' + attemptId;
  const [warning, setWarning] = useState(() => sessionStorage.getItem(warningKey) === '1');
  const [fullscreenError, setFullscreenError] = useState(false);
  const [reportError, setReportError] = useState(false);
  const away = useRef(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const blocked = !fullscreen || warning;

  useEffect(() => {
    const pending = new Set<string>();
    const sending = new Set<string>();
    let mounted = true;
    let wasFullscreen = document.fullscreenElement === document.documentElement;
    let observedFocus = document.hasFocus();
    const channel = typeof BroadcastChannel === 'function'
      ? new BroadcastChannel('preppilot.assessment.' + attemptId)
      : null;

    function flush() {
      for (const id of pending) {
        if (sending.has(id)) continue;
        sending.add(id);
        request<void>(`/api/attempts/${attemptId}/tab-switches/${id}`, { method: 'PUT', keepalive: true })
          .then(() => { pending.delete(id); })
          .catch((error: ApiError) => {
            if (error.status >= 400 && error.status < 500 && error.status !== 429) pending.delete(id);
            if (mounted) setReportError(true);
          })
          .finally(() => {
            sending.delete(id);
            if (mounted && pending.size === 0) setReportError(false);
          });
      }
    }

    function reportInterruption() {
      if (away.current) return;
      away.current = true;
      sessionStorage.setItem(warningKey, '1');
      setWarning(true);
      pending.add(crypto.randomUUID());
      flush();
    }

    function onReturn() {
      if (document.visibilityState === 'visible' && document.hasFocus()) {
        away.current = false;
        observedFocus = true;
      }
      flush();
    }

    function onFocus() {
      onReturn();
      if (document.hasFocus()) channel?.postMessage('assessment-focused');
    }

    function onOtherTab(event: MessageEvent) {
      if (event.data === 'assessment-focused') reportInterruption();
    }

    function onVisibility() {
      if (document.visibilityState === 'hidden') reportInterruption();
      else onReturn();
    }

    function preventLeaving(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = '';
    }

    function onFullscreen() {
      const active = document.fullscreenElement === document.documentElement;
      if (wasFullscreen && !active) reportInterruption();
      wasFullscreen = active;
      setFullscreen(active);
    }

    const monitor = window.setInterval(() => {
      const focused = document.hasFocus();
      if (!focused && observedFocus) reportInterruption();
      observedFocus = focused;
      onFullscreen();
    }, 500);
    const retry = window.setInterval(flush, 4000);
    document.addEventListener('visibilitychange', onVisibility);
    document.addEventListener('fullscreenchange', onFullscreen);
    window.addEventListener('blur', reportInterruption);
    window.addEventListener('focus', onFocus);
    channel?.addEventListener('message', onOtherTab);
    channel?.postMessage('assessment-focused');
    window.addEventListener('pageshow', onReturn);
    window.addEventListener('pagehide', reportInterruption);
    window.addEventListener('beforeunload', preventLeaving);
    window.addEventListener('online', flush);
    return () => {
      mounted = false;
      window.clearInterval(retry);
      window.clearInterval(monitor);
      document.removeEventListener('visibilitychange', onVisibility);
      document.removeEventListener('fullscreenchange', onFullscreen);
      window.removeEventListener('blur', reportInterruption);
      window.removeEventListener('focus', onFocus);
      channel?.close();
      window.removeEventListener('pageshow', onReturn);
      window.removeEventListener('pagehide', reportInterruption);
      window.removeEventListener('beforeunload', preventLeaving);
      window.removeEventListener('online', flush);
    };
  }, [attemptId, warningKey]);

  useEffect(() => {
    const popup = dialog.current;
    if (blocked && popup && !popup.open) popup.showModal();
    if (!blocked && popup?.open) popup.close();
  }, [blocked]);

  async function resume() {
    setFullscreenError(false);
    try {
      await enterAssessmentFullscreen();
      setFullscreen(true);
      away.current = false;
      sessionStorage.removeItem(warningKey);
      setWarning(false);
    } catch {
      setFullscreenError(true);
    }
  }

  return <dialog ref={dialog} aria-labelledby="assessment-warning-title" onCancel={(event) => event.preventDefault()}
    className="m-auto w-[min(90vw,28rem)] space-y-3 rounded-xl border border-slate-300 bg-white p-6 text-slate-900 shadow-xl backdrop:bg-slate-950/75">
    <h2 id="assessment-warning-title" className="text-lg font-semibold">
      {warning ? 'Assessment window left' : 'Fullscreen required'}
    </h2>
    <p>{warning
      ? 'Leaving fullscreen or switching away from this window is recorded for admin review and may affect your marks. Your timer keeps running.'
      : 'Stay in this tab and use fullscreen for the assigned assessment. Your timer keeps running.'}</p>
    {reportError && <p role="status">The report could not be sent yet. Reconnect so the assessment can retry.</p>}
    {fullscreenError && <p role="alert">Fullscreen could not open. Try again in a browser tab that allows fullscreen.</p>}
    <Button type="button" onClick={() => void resume()}>{fullscreen ? 'Return to assessment' : 'Enter fullscreen'}</Button>
  </dialog>;
}
