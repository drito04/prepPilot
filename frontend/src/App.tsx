import { Navigate, Route, Routes } from 'react-router';
import { PublicOnly } from './auth/PublicOnly';
import { RequireAuth } from './auth/RequireAuth';
import { Layout } from './components/Layout';
import { DashboardCard, RoleHome } from './components/RoleHome';
import { ResumePage } from './pages/ResumePage';
import { ForbiddenPage } from './pages/ForbiddenPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { LoginPage } from './pages/LoginPage';
import { ClerkAuthPage } from './pages/ClerkAuthPage';
import { LandingPage } from './pages/LandingPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { ProfilePage } from './pages/ProfilePage';
import { CampusProfilePage } from './pages/CampusProfilePage';
import { StaffAssessmentsPage } from './pages/StaffAssessmentsPage';
import { StudentDashboard } from './pages/StudentDashboard';
import { ExamCodingAllocation } from './pages/ExamCodingAllocation';
import { AptitudeAttemptPage } from './pages/AptitudeAttemptPage';
import { AptitudePage } from './pages/AptitudePage';
import { AttemptCoding } from './pages/AttemptCoding';
import { PracticePage } from './pages/PracticePage';
import { DsaPracticePage } from './pages/DsaPracticePage';
import { dsaPath } from './lib/codingPaths';
import { CodingBank, ProblemEditor } from './pages/CodingBank';
import { RegisterPage } from './pages/RegisterPage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';
import { VerifyEmailPage } from './pages/VerifyEmailPage';

export default function App({ clerkKey }: { clerkKey?: string } = {}) {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={clerkKey ? <ClerkAuthPage publishableKey={clerkKey} /> : <LoginPage />} />

      <Route element={<PublicOnly />}>
        <Route path="/register" element={clerkKey ? <ClerkAuthPage publishableKey={clerkKey} register /> : <RegisterPage />} />
        <Route path="/verify-email" element={clerkKey ? <Navigate to="/login" replace /> : <VerifyEmailPage />} />
        <Route path="/forgot-password" element={clerkKey ? <Navigate to="/login" replace /> : <ForgotPasswordPage />} />
        <Route path="/reset-password" element={clerkKey ? <Navigate to="/login" replace /> : <ResetPasswordPage />} />
      </Route>

      <Route path="/forbidden" element={<ForbiddenPage />} />

      {/* Every signed-in page goes INSIDE its <Layout /> route, or it gets no header. */}
      <Route element={<RequireAuth roles={['STUDENT']} />}>
        <Route element={<Layout />}>
          <Route path="/student" element={<StudentDashboard />} />
          <Route path="/student/resume" element={<ResumePage />} />
          <Route path="/student/profile" element={<CampusProfilePage />} />
          <Route path="/student/profile/preferences" element={<ProfilePage />} />
          <Route path="/student/practice" element={<CodingBank />} />
          <Route path="/student/aptitude" element={<AptitudePage />} />
          <Route path="/student/aptitude/attempts/:attemptId" element={<AptitudeAttemptPage />} />
          <Route path="/student/attempts/:attemptId/coding" element={<AttemptCoding />} />
          <Route path="/student/attempts/:attemptId/coding/:problemId" element={<PracticePage />} />
          <Route path="/student/practice/:problemId" element={<PracticePage />} />
          <Route path={`${dsaPath}/:slug`} element={<DsaPracticePage />} />
        </Route>
      </Route>

      <Route element={<RequireAuth roles={['INTERVIEWER']} />}>
        <Route element={<Layout />}>
          <Route path="/interviewer/assessments" element={<StaffAssessmentsPage />} />
          <Route
            path="/interviewer"
            element={
              <RoleHome
                title="Interviewer dashboard"
                description="Create assessments for students and choose the questions they’ll answer."
              >
                <DashboardCard to="/interviewer/assessments" title="Assessments" icon="▤"
                  description="Choose questions and assign an assessment." />
              </RoleHome>
            }
          />
        </Route>
      </Route>

      <Route element={<RequireAuth roles={['ADMIN']} />}>
        <Route element={<Layout />}>
          <Route
            path="/admin"
            element={
              <RoleHome
                title="Admin dashboard"
                description="Manage placement preparation content."
              >
                <DashboardCard to="/admin/coding-problems" title="Coding problem bank" icon="</>"
                  description="Manage coding problems and test cases." />
                <DashboardCard to="/admin/assessments" title="Assessments" icon="▤"
                  description="Build and assign assessments to students." />
                <DashboardCard to="/admin/coding-exams" title="Assign coding marks" icon="∑"
                  description="Allocate coding marks across exam problems." />
              </RoleHome>
            }
          />
          <Route path="/admin/assessments" element={<StaffAssessmentsPage />} />
          <Route path="/admin/coding-exams" element={<ExamCodingAllocation />} />
          <Route path="/admin/exams/:examId/coding" element={<ExamCodingAllocation />} />
          <Route path="/admin/coding-problems" element={<CodingBank admin />} />
          <Route path="/admin/coding-problems/new" element={<ProblemEditor />} />
          <Route path="/admin/coding-problems/:id" element={<ProblemEditor />} />
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
