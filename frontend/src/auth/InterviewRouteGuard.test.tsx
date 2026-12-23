import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router';
import { InterviewRouteGuard } from './InterviewRouteGuard';
import { saveActiveInterview, clearActiveInterview } from '../lib/interviewGuard';

afterEach(()=>{cleanup();clearActiveInterview();});

describe('active interview route guard',()=>{
  it('returns a student to the active interview after attempted in-app navigation',async()=>{
    const id='61616161-6161-4161-8161-616161616161';saveActiveInterview(id,new Date(Date.now()+60000).toISOString());
    render(<MemoryRouter initialEntries={['/student/profile']}><InterviewRouteGuard><Routes>
      <Route path="/student/profile" element={<p>Profile</p>}/><Route path={`/student/interviews/${id}`} element={<p>Active interview</p>}/>
    </Routes></InterviewRouteGuard></MemoryRouter>);
    expect(await screen.findByText('Active interview')).toBeInTheDocument();
    expect(screen.queryByText('Profile')).not.toBeInTheDocument();
  });
  it('allows navigation after the active session marker is cleared',()=>{
    render(<MemoryRouter initialEntries={['/student/profile']}><InterviewRouteGuard><Routes>
      <Route path="/student/profile" element={<p>Profile</p>}/>
    </Routes></InterviewRouteGuard></MemoryRouter>);
    expect(screen.getByText('Profile')).toBeInTheDocument();
  });
  it('allows the login route so an expired student can restore their session',()=>{
    const id='61616161-6161-4161-8161-616161616161';saveActiveInterview(id,new Date(Date.now()+60000).toISOString());
    render(<MemoryRouter initialEntries={['/login']}><InterviewRouteGuard><Routes>
      <Route path="/login" element={<p>Sign in to resume</p>}/>
    </Routes></InterviewRouteGuard></MemoryRouter>);
    expect(screen.getByText('Sign in to resume')).toBeInTheDocument();
  });
});
