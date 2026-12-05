import { Link, Navigate, Route, Routes } from 'react-router';
import { PublicOnly } from './auth/PublicOnly';
import { RequireAuth } from './auth/RequireAuth';
import { homePathFor } from './auth/roles';
import { useAuth } from './auth/useAuth';
import { Layout } from './components/Layout';
import { linkClass } from './components/linkStyles';
import { RoleHome } from './components/RoleHome';
import { ResumeDashboardCard } from './components/resume/ResumeDashboardCard';

import { ForbiddenPage } from './pages/ForbiddenPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { LoginPage } from './pages/LoginPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { ProfilePage } from './pages/ProfilePage';
import { ExamCodingAllocation } from './pages/ExamCodingAllocation';
import { AptitudeAttemptPage } from './pages/AptitudeAttemptPage';
import { AptitudePage } from './pages/AptitudePage';
import { AttemptCoding } from './pages/AttemptCoding';
import { PracticePage } from './pages/PracticePage';
import { CodingBank, ProblemEditor } from './pages/CodingBank';
import { RegisterPage } from './pages/RegisterPage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';
import { VerifyEmailPage } from './pages/VerifyEmailPage';
import { ResumePage } from './pages/ResumePage';

function RootRedirect() {
  const { user } = useAuth();

  return (
    <Navigate
      to={user ? homePathFor(user.role) : '/login'}
      replace
    />
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<RootRedirect />} />

      <Route path="/login" element={<LoginPage />} />

      <Route element={<PublicOnly />}>
        <Route
          path="/register"
          element={<RegisterPage />}
        />

        <Route
          path="/verify-email"
          element={<VerifyEmailPage />}
        />

        <Route
          path="/forgot-password"
          element={<ForgotPasswordPage />}
        />

        <Route
          path="/reset-password"
          element={<ResetPasswordPage />}
        />
      </Route>

      <Route
        path="/forbidden"
        element={<ForbiddenPage />}
      />

      {/* Student routes */}

      <Route element={<RequireAuth roles={['STUDENT']} />}>
        <Route element={<Layout />}>
          <Route
            path="/student"
            element={
              <RoleHome
                title="Student dashboard"
                description="Practice coding and aptitude, update your profile and build your resume."
              >
                <div className="flex flex-wrap gap-6">
                  <Link
                    to="/student/practice"
                    className={linkClass}
                  >
                    Start coding practice
                  </Link>

                  <Link
                    to="/student/aptitude"
                    className={linkClass}
                  >
                    Start aptitude practice
                  </Link>

                  <Link
                    to="/student/profile"
                    className={linkClass}
                  >
                    Complete your profile
                  </Link>

                  <Link
                    to="/student/resume"
                    className={linkClass}
                  >
                    Build your resume
                  </Link>
                </div>

                <ResumeDashboardCard />
              </RoleHome>
            }
          />

          <Route
            path="/student/profile"
            element={<ProfilePage />}
          />

          <Route
            path="/student/practice"
            element={<CodingBank />}
          />

          <Route
            path="/student/aptitude"
            element={<AptitudePage />}
          />

          <Route
            path="/student/aptitude/attempts/:attemptId"
            element={<AptitudeAttemptPage />}
          />

          <Route
            path="/student/attempts/:attemptId/coding"
            element={<AttemptCoding />}
          />

          <Route
            path="/student/attempts/:attemptId/coding/:problemId"
            element={<PracticePage />}
          />

          <Route
            path="/student/practice/:problemId"
            element={<PracticePage />}
          />

          <Route
            path="/student/resume"
            element={<ResumePage />}
          />
        </Route>
      </Route>

      {/* Interviewer routes */}

      <Route element={<RequireAuth roles={['INTERVIEWER']} />}>
        <Route element={<Layout />}>
          <Route
            path="/interviewer"
            element={
              <RoleHome
                title="Interviewer dashboard"
                description="Your scheduled interviews and candidate feedback will appear here."
              />
            }
          />
        </Route>
      </Route>

      {/* Admin routes */}

      <Route element={<RequireAuth roles={['ADMIN']} />}>
        <Route element={<Layout />}>
          <Route
            path="/admin"
            element={
              <RoleHome
                title="Admin dashboard"
                description="Manage placement preparation content."
              >
                <Link
                  className={linkClass}
                  to="/admin/coding-problems"
                >
                  Coding problem bank
                </Link>

                <Link
                  className={linkClass + ' ml-4'}
                  to="/admin/coding-exams"
                >
                  Assign coding marks
                </Link>
              </RoleHome>
            }
          />

          <Route
            path="/admin/coding-exams"
            element={<ExamCodingAllocation />}
          />

          <Route
            path="/admin/exams/:examId/coding"
            element={<ExamCodingAllocation />}
          />

          <Route
            path="/admin/coding-problems"
            element={<CodingBank admin />}
          />

          <Route
            path="/admin/coding-problems/new"
            element={<ProblemEditor />}
          />

          <Route
            path="/admin/coding-problems/:id"
            element={<ProblemEditor />}
          />
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}