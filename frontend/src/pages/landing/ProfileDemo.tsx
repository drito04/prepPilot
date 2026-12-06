import { useState } from 'react';
import { PanelTabs } from '../../components/PanelTabs';
import { sampleProfile } from './sampleData';

const steps = [
  {
    label: 'Résumé',
    content: <>
      <h3>{sampleProfile.name}</h3>
      <p className="pp-panel-meta">Computer science student · Fictional candidate</p>
      <p className="pp-panel-label">Project · {sampleProfile.project}</p>
      <p className="pp-evidence"><mark>{sampleProfile.bullet}</mark></p>
    </>,
  },
  {
    label: 'Extracted skills',
    content: <>
      <h3>Skills from {sampleProfile.name}’s project</h3>
      <p className="pp-panel-meta">Each skill points back to evidence in the résumé.</p>
      <p className="pp-evidence"><mark>{sampleProfile.bullet}</mark></p>
      <ul className="pp-skill-list">
        {sampleProfile.skills.map(({ name, evidence }) => <li key={name}><strong>{name}</strong><span>{evidence}</span></li>)}
      </ul>
    </>,
  },
  {
    label: 'Role match',
    content: <>
      <h3>{sampleProfile.role}</h3>
      <p className="pp-panel-meta">{sampleProfile.company} · Fictional job description</p>
      <table className="pp-role-table">
        <thead><tr><th scope="col">Role requirement</th><th scope="col">Résumé skill</th><th scope="col">Suggested practice</th></tr></thead>
        <tbody>{sampleProfile.skills.map(({ name, requirement, practice }) => (
          <tr key={name}><td>{requirement}</td><td>{name}</td><td>{practice}</td></tr>
        ))}</tbody>
      </table>
    </>,
  },
];

export function ProfileDemo() {
  const [selected, setSelected] = useState(0);

  return (
    <section className="pp-section pp-shell pp-profile" id="profile" aria-labelledby="profile-title">
      <div data-reveal>
        <h2 id="profile-title">See what your résumé says about you.</h2>
        <p className="pp-lede">Follow one project from résumé bullet to interview practice topics.</p>
      </div>
      <div className="pp-demo" data-reveal data-reveal-delay="75">
        <div className="pp-demo-head"><span>Sample profile</span></div>
        <PanelTabs name="pp-profile" label="Profile analysis steps" tabs={steps} selected={selected} onSelect={setSelected} />
      </div>
    </section>
  );
}
