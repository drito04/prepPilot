import { Link } from 'react-router';
import { homePathFor } from '../auth/roles';
import { useAuth } from '../auth/useAuth';
import { Logo } from '../components/Logo';
import { useViewportReveal } from '../hooks/useViewportReveal';
import { LandingHero } from './landing/LandingHero';
import { PracticeModeRail } from './landing/PracticeModeRail';
import { ProfileDemo } from './landing/ProfileDemo';
import { SampleReport } from './landing/SampleReport';
import './landing/landing.css';

export function LandingPage() {
  const { user } = useAuth();
  const content = useViewportReveal<HTMLElement>();
  const accountPath = user ? homePathFor(user.role) : '/login';
  const accountLabel = user ? 'Dashboard' : 'Log in';

  return (
    <div className="pp-landing" id="top">
      <a className="pp-skip" href="#main-content">Skip to content</a>
      <header className="pp-header pp-shell">
        <a className="pp-wordmark" href="#top" aria-label="PrepPilot home"><Logo /></a>
        <nav className="pp-nav" aria-label="Landing">
          <a href="#profile">Profile demo</a>
          <a href="#practice">Practice modes</a>
          <a href="#report">Sample report</a>
        </nav>
        <Link className="pp-account" to={accountPath}>{accountLabel} <span aria-hidden="true">↗</span></Link>
      </header>
      <main id="main-content" tabIndex={-1} ref={content}>
        <LandingHero />
        <ProfileDemo />
        <PracticeModeRail />
        <SampleReport />
        <section className="pp-close" aria-labelledby="close-title">
          <div className="pp-shell" data-reveal>
            <h2 id="close-title">Ready for your next interview?</h2>
            <Link className="pp-button pp-primary" to="/student/practice">Start practicing <span aria-hidden="true">↗</span></Link>
          </div>
        </section>
      </main>
      <footer className="pp-footer pp-shell">
        <a className="pp-wordmark" href="#top" aria-label="PrepPilot home"><Logo /></a>
        <nav aria-label="Footer">
          <Link to="/student/practice">Coding</Link>
          <Link to="/student/aptitude">Aptitude</Link>
          <Link to={accountPath}>{accountLabel}</Link>
        </nav>
      </footer>
    </div>
  );
}
