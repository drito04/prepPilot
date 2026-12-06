import { useEffect, useRef, useState } from 'react';
import { PanelTabs } from '../../components/PanelTabs';
import { passedCodeCases, sampleProfile, sampleReport } from './sampleData';
import { useLandingMedia } from './useLandingMedia';

const duration = 4500;

const tabs = [
  {
    label: 'Skill breakdown',
    content: <>
      <h3>Aptitude accuracy by topic</h3>
      <p className="pp-panel-meta">{sampleProfile.name} · Practice session</p>
      <ul className="pp-metrics">
        {sampleReport.topics.map(({ name, correct, total }) => (
          <li key={name}>
            <div><span>{name}</span><strong>{correct} / {total} · {Math.round(correct / total * 100)}%</strong></div>
            <meter min={0} max={total} value={correct} aria-label={name} />
          </li>
        ))}
      </ul>
    </>,
  },
  {
    label: 'Answer feedback',
    content: <>
      <h3>Explain your Two Sum approach</h3>
      <blockquote className="pp-evidence">“{sampleReport.transcript[1].text}”</blockquote>
      <p className="pp-feedback"><strong>What worked</strong> You explained both the lookup and what the map stores.</p>
      <p className="pp-feedback"><strong>Try next</strong> State the O(n) time and space costs, then describe the no-pair case.</p>
    </>,
  },
  {
    label: 'Code results',
    content: <>
      <h3>Two Sum · {passedCodeCases} / {sampleReport.codeCases.length} tests passed</h3>
      <ul className="pp-cases">
        {sampleReport.codeCases.map(({ name, passed }) => (
          <li key={name}><span>{name}</span><strong data-passed={passed}>{passed ? 'Passed' : 'Failed'}</strong></li>
        ))}
      </ul>
      <p className="pp-panel-meta">Expected an empty list for “No valid pair.” The function returned None.</p>
    </>,
  },
  {
    label: 'Session replay',
    content: <>
      <h3>Transcript preview</h3>
      <ol className="pp-transcript">
        {sampleReport.transcript.map(({ time, speaker, text }) => (
          <li key={time}><span>{time}</span><p><strong>{speaker}</strong><br />{text}</p></li>
        ))}
      </ol>
    </>,
  },
];

export function SampleReport() {
  const [selected, setSelected] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [visible, setVisible] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const canAnimate = useLandingMedia();
  const demo = useRef<HTMLDivElement>(null);
  const progress = useRef<HTMLSpanElement>(null);
  const elapsed = useRef(0);

  useEffect(() => {
    if (!canAnimate || !demo.current || !('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.intersectionRatio >= 0.5), { threshold: 0.5 });
    observer.observe(demo.current);
    return () => observer.disconnect();
  }, [canAnimate]);

  useEffect(() => {
    if (!canAnimate || !playing || !visible || hovered || focused) return;
    let previous = performance.now();
    let frame: number;

    function advance(now: number) {
      elapsed.current += Math.max(0, now - previous);
      previous = now;
      if (elapsed.current >= duration) {
        elapsed.current = 0;
        if (progress.current) progress.current.style.transform = 'scaleX(0)';
        setSelected((index) => (index + 1) % tabs.length);
        return;
      }
      if (progress.current) progress.current.style.transform = `scaleX(${elapsed.current / duration})`;
      frame = requestAnimationFrame(advance);
    }

    function syncPageVisibility() {
      cancelAnimationFrame(frame);
      if (document.hidden) return;
      previous = performance.now();
      frame = requestAnimationFrame(advance);
    }

    syncPageVisibility();
    document.addEventListener('visibilitychange', syncPageVisibility);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange', syncPageVisibility);
    };
  }, [canAnimate, playing, visible, hovered, focused, selected]);

  function selectTab(index: number) {
    elapsed.current = 0;
    if (progress.current) progress.current.style.transform = 'scaleX(0)';
    setSelected(index);
  }

  return (
    <section className="pp-section pp-shell pp-report" id="report" aria-labelledby="report-title">
      <div data-reveal>
        <h2 id="report-title">Know what to work on next.</h2>
        <p className="pp-lede">Review a practice session and see what to revisit, from a missed test case to an incomplete explanation.</p>
      </div>
      <div className="pp-demo" ref={demo} data-reveal data-reveal-delay="75"
        onPointerEnter={(event) => { if (event.pointerType === 'mouse') setHovered(true); }}
        onPointerLeave={() => setHovered(false)}
        onFocus={() => setFocused(true)}
        onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}>
        <div className="pp-demo-head">
          <span>Sample report · Fictional data</span>
          {canAnimate && (
            <button className="pp-autoplay" type="button" onClick={() => setPlaying((value) => !value)}
              aria-label={playing ? 'Pause report autoplay' : 'Play report autoplay'}>
              {playing ? 'Pause autoplay' : 'Play autoplay'}
            </button>
          )}
        </div>
        {canAnimate && <div className="pp-progress" aria-hidden="true"><span ref={progress} /></div>}
        <PanelTabs name="pp-report" label="Sample report views" tabs={tabs} selected={selected} onSelect={selectTab} />
      </div>
    </section>
  );
}
