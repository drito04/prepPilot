import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { request } from '../api/client';
import { AssessmentGuard } from './AssessmentGuard';

vi.mock('../api/client', () => ({ request: vi.fn() }));

// jsdom does not implement native modal dialogs.
Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
  configurable: true,
  value(this: HTMLDialogElement) { this.open = true; },
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

it('counts blur and visibility loss once per interruption, and warns before unloading', async () => {
  const visible = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
  vi.spyOn(document, 'hasFocus').mockReturnValue(true);
  vi.mocked(request).mockResolvedValue(undefined);

  const { unmount } = render(<AssessmentGuard attemptId="attempt-1" />);

  act(() => {
    fireEvent(window, new Event('blur'));
    visible.mockReturnValue('hidden');
    fireEvent(document, new Event('visibilitychange'));
    fireEvent(window, new Event('pagehide'));
  });

  expect(screen.getByRole('heading', { name: 'Assessment window left' })).toBeInTheDocument();
  await waitFor(() => expect(request).toHaveBeenCalledTimes(1));
  expect(request).toHaveBeenCalledWith(expect.stringMatching(/^\/api\/attempts\/attempt-1\/tab-switches\//),
    { method: 'PUT', keepalive: true });

  act(() => {
    visible.mockReturnValue('visible');
    fireEvent(document, new Event('visibilitychange'));
    fireEvent(window, new Event('focus'));
    fireEvent(window, new Event('blur'));
  });
  await waitFor(() => expect(request).toHaveBeenCalledTimes(2));

  const beforeUnload = new Event('beforeunload', { cancelable: true });
  fireEvent(window, beforeUnload);
  expect(beforeUnload.defaultPrevented).toBe(true);

  unmount();
  const afterTest = new Event('beforeunload', { cancelable: true });
  fireEvent(window, afterTest);
  expect(afterTest.defaultPrevented).toBe(false);
});
