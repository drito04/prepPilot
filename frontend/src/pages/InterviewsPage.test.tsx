import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { InterviewsPage } from './InterviewsPage';
import { interviews } from '../api/interviews';

const auth=vi.hoisted(()=>({user:{id:'staff',role:'INTERVIEWER'}}));
vi.mock('../auth/useAuth',()=>({useAuth:()=>auth}));
vi.mock('../api/interviews',()=>({interviews:{list:vi.fn(),create:vi.fn()}}));
beforeEach(()=>{auth.user.role='INTERVIEWER';vi.mocked(interviews.list).mockResolvedValue([]);vi.mocked(interviews.create).mockResolvedValue({id:'room'});});
describe('interview scheduling',()=>{
  it('shows invitations but no create form for students',async()=>{
    auth.user.role='STUDENT';vi.mocked(interviews.list).mockResolvedValue([{id:'room',title:'Technical round',kind:'INTERVIEW',status:'SCHEDULED',scheduledAt:'2026-12-06T10:00:00Z'}]);
    render(<MemoryRouter><InterviewsPage/></MemoryRouter>);
    expect(await screen.findByText('Technical round')).toBeInTheDocument();
    expect(screen.queryByRole('button',{name:'Schedule session'})).not.toBeInTheDocument();
    expect(screen.getByRole('link')).toHaveAttribute('href','/student/interviews/room');
  });
  it('creates a bounded two-person interview with the local time converted to ISO',async()=>{
    render(<MemoryRouter><InterviewsPage/></MemoryRouter>);
    fireEvent.change(screen.getByLabelText('Session title'),{target:{value:'Technical round'}});
    fireEvent.change(screen.getByLabelText(/Student email/),{target:{value:'student@example.com'}});
    fireEvent.change(screen.getByLabelText('Start (your local time)'),{target:{value:'2026-12-06T18:30'}});
    fireEvent.click(screen.getByRole('button',{name:'Schedule session'}));
    await waitFor(()=>expect(interviews.create).toHaveBeenCalledWith({title:'Technical round',kind:'INTERVIEW',capacity:2,durationSeconds:1800,studentEmail:'student@example.com',scheduledAt:new Date('2026-12-06T18:30').toISOString()}));
  });
});
