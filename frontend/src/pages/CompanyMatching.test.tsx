import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, expect, it, vi } from 'vitest';
import { CompanyMatchesPage } from './CompanyMatchesPage';
import { CompanyJobsPage } from './CompanyJobsPage';
import { listCompanyJobs, matchCompanies, saveCompanyJob } from '../api/companyMatching';
vi.mock('../api/companyMatching', () => ({ listCompanyJobs: vi.fn(), matchCompanies: vi.fn(), saveCompanyJob: vi.fn() }));
beforeEach(() => vi.resetAllMocks());

it('shows empty catalog and missing assessment evidence honestly', async () => {
  vi.mocked(matchCompanies).mockResolvedValue({ matches: [], performance: { aptitude: null, coding: null, assessmentCount: 0 }, resumeVersion: 1 });
  render(<MemoryRouter><CompanyMatchesPage /></MemoryRouter>);
  await userEvent.click(screen.getByRole('button', { name: 'Find my matches' }));
  expect(await screen.findByText(/No active job descriptions/)).toBeInTheDocument();
  expect(screen.getByText(/No assessment evidence yet/)).toBeInTheDocument();
});

it('shows errors and permits retry', async () => {
  vi.mocked(matchCompanies).mockRejectedValue(new Error('Save a resume first'));
  render(<MemoryRouter><CompanyMatchesPage /></MemoryRouter>);
  await userEvent.click(screen.getByRole('button', { name: 'Find my matches' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Save a resume first');
  expect(screen.getByRole('button', { name: 'Find my matches' })).toBeEnabled();
});

it('lets administrators add a job', async () => {
  vi.mocked(listCompanyJobs).mockResolvedValue([]);
  vi.mocked(saveCompanyJob).mockImplementation(async input => ({ ...input, id: 'job-1' }));
  render(<CompanyJobsPage />);
  await screen.findByText('No roles added yet.');
  await userEvent.type(screen.getByLabelText('Company'), 'Acme');
  await userEvent.type(screen.getByLabelText('Role title'), 'Developer');
  await userEvent.type(screen.getByLabelText('Job description'), 'Required: Python and SQL development experience');
  await userEvent.click(screen.getByRole('button', { name: 'Save role' }));
  expect(await screen.findByText('Acme · Developer')).toBeInTheDocument();
  expect(saveCompanyJob).toHaveBeenCalledWith(expect.objectContaining({ company: 'Acme', active: true }), undefined);
});
