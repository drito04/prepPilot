import { useEffect, useState } from 'react';
import { campusProfile } from '../api/campus';
import { DashboardCard, RoleHome } from '../components/RoleHome';

export function StudentDashboard() {
  const [profileStatus, setProfileStatus] = useState('Checking profile…');

  useEffect(() => {
    let active = true;
    campusProfile().then(
      (profile) => {
        if (active) setProfileStatus(profile.complete ? 'Profile complete' : 'Profile incomplete');
      },
      () => {
        if (active) setProfileStatus('Profile status unavailable');
      },
    );
    return () => { active = false; };
  }, []);

  return (
    <RoleHome title="Student dashboard" description="Choose a practice mode or update your campus profile.">
      <DashboardCard to="/student/practice" title="Coding practice" icon="</>"
        description="Browse problems, run sample tests, and review your submissions." />
      <DashboardCard to="/student/aptitude" title="Aptitude" icon="∑"
        description="Build a timed practice quiz or open an assigned assessment." />
      <DashboardCard to="/student/profile" title="Campus profile" icon="▤"
        description="Update your details, résumé, and photo." status={profileStatus} />
    </RoleHome>
  );
}
