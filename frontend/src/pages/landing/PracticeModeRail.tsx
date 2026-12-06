import { Link } from 'react-router';

const practiceModes = [
  { name: 'Coding', icon: '</>', description: 'Solve programming problems and check your solution against test cases.', to: '/student/practice', action: 'Practice coding' },
  { name: 'Aptitude', icon: '∑', description: 'Build speed and accuracy in quantitative, logical, and verbal questions.', to: '/student/aptitude', action: 'Practice aptitude' },
  { name: 'CS Fundamentals', icon: '▦', description: 'Review operating systems, networking, databases, and object-oriented programming.' },
  { name: 'Résumé Interview', icon: '▤', description: 'Practice explaining the projects and decisions behind your résumé.' },
];

export function PracticeModeRail() {
  return (
    <section className="pp-section pp-shell" id="practice" aria-labelledby="practice-title">
      <h2 id="practice-title" data-reveal>Choose what to practice.</h2>
      <ul className="pp-mode-grid">
        {practiceModes.map(({ name, icon, description, to, action }, index) => (
          <li className="pp-mode-card prep-lift" key={name} data-reveal data-reveal-delay={index * 45}>
            <span className="pp-mode-icon" aria-hidden="true">{icon}</span>
            <h3>{name}</h3>
            <p>{description}</p>
            {to ? <Link to={to}>{action} <span aria-hidden="true">↗</span></Link> : <span className="pp-coming">Coming soon</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}
