import { useEffect, useRef } from 'react';
import { Link } from 'react-router';
import { drawHeroSignal } from './heroSignal';
import { passedCodeCases, sampleReport } from './sampleData';
import { heroMotion, useLandingMedia } from './useLandingMedia';

export function LandingHero() {
  const section = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const canAnimate = useLandingMedia(heroMotion);

  useEffect(() => {
    if (canAnimate && section.current && canvas.current) {
      return drawHeroSignal(section.current, canvas.current);
    }
  }, [canAnimate]);

  return (
    <section className={`pp-hero${canAnimate ? ' pp-hero-motion' : ''}`} ref={section} aria-labelledby="hero-title">
      <div className="pp-stage">
        {canAnimate && <canvas className="pp-signal" ref={canvas} aria-hidden="true" />}
        <div className="pp-shell pp-hero-grid">
          <div className="pp-hero-copy prep-hero-in">
            <p className="pp-kicker"><span aria-hidden="true" /> Interview preparation</p>
            <h1 id="hero-title">Practice for the interview you <em>want.</em></h1>
            <p className="pp-lede">Solve coding problems, drill aptitude topics, and see where to focus your next practice session.</p>
            <div className="pp-actions">
              <Link className="pp-button pp-primary" to="/student/practice">Start practicing <span aria-hidden="true">↗</span></Link>
              <a className="pp-button pp-secondary" href="#report">See a sample report <span aria-hidden="true">↓</span></a>
            </div>
          </div>
          <figure className="pp-terminal prep-hero-in">
            <figcaption><span className="pp-terminal-dots" aria-hidden="true"><i /><i /><i /></span> two_sum.py <span>Python</span></figcaption>
            <div className="pp-code" aria-label="Sample Python solution for Two Sum">
              <pre><code><span className="pp-syntax">def</span> two_sum(nums, target):{`\n    seen = {}\n    `}<span className="pp-syntax">for</span>{` i, n in enumerate(nums):\n        need = target - n\n        `}<span className="pp-syntax">if</span>{` need in seen:\n            `}<span className="pp-syntax">return</span>{` [seen[need], i]\n        seen[n] = i`}</code></pre>
            </div>
            <div className="pp-terminal-output"><span><b aria-hidden="true">›</b> run sample tests</span><strong>✓ {passedCodeCases} / {sampleReport.codeCases.length} passed</strong></div>
          </figure>
        </div>
      </div>
    </section>
  );
}
