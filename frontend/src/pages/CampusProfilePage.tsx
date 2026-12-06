import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { campusPhoto, campusProfile, downloadResume, saveCampusProfile, type CampusProfile } from '../api/campus';
import { Alert } from '../components/Alert';
import { Button } from '../components/Button';
import { FormField } from '../components/FormField';
import { PageTitle } from '../components/PageTitle';

export function CampusProfilePage() {
  const [profile, setProfile] = useState<CampusProfile>();
  const [photoUrl, setPhotoUrl] = useState<string>();
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let active = true;
    campusProfile().then(
      (result) => { if (active) setProfile(result); },
      (failure: Error) => { if (active) setError(failure.message); },
    );
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!profile?.hasPhoto) return;
    let active = true;
    let url: string | undefined;
    campusPhoto().then((blob) => {
      if (active) {
        url = URL.createObjectURL(blob);
        setPhotoUrl(url);
      }
    }).catch(() => {});
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [profile]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError('');
    setSaved(false);
    try {
      const body = new FormData(event.currentTarget);
      for (const key of ['resume', 'photo']) {
        const value = body.get(key);
        if (value instanceof File && value.size === 0) body.delete(key);
      }
      setProfile(await saveCampusProfile(body));
      setSaved(true);
    } catch (failure) {
      setError((failure as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="max-w-3xl space-y-5">
      <PageTitle title="Your student profile" description="Complete your academic details and upload both files to unlock tests." />
      {error && <Alert variant="error">{error}</Alert>}
      {!profile && !error && <p role="status">Loading profile…</p>}
      {profile && (
        <form onSubmit={(event) => void save(event)} className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 sm:p-7">
          <div className="flex items-center gap-4">
            {photoUrl ? <img src={photoUrl} alt="Your profile photo" className="size-16 rounded-full object-cover" />
              : <span aria-hidden="true" className="grid size-16 place-items-center rounded-full bg-brand-50 text-xl font-bold text-brand-700">{profile.name.slice(0, 1)}</span>}
            <div><h2 className="text-xl font-semibold">{profile.name}</h2>
              <p className="text-sm text-slate-600">{profile.complete ? 'Profile complete' : 'Profile incomplete'}</p></div>
          </div>
          {saved && <Alert variant="success">Profile saved.</Alert>}
          <fieldset disabled={saving} className="grid gap-4 sm:grid-cols-2">
            <FormField label="Department" name="department" required maxLength={80} defaultValue={profile.department ?? ''} />
            <FormField label="Roll number" name="rollNumber" required maxLength={64} defaultValue={profile.rollNumber ?? ''} />
            <FormField label="CGPA" name="cgpa" type="number" min={0} max={10} step="0.01" required defaultValue={profile.cgpa ?? ''} />
            <FormField label="Class 10 marks (%)" name="tenthMarks" type="number" min={0} max={100} step="0.01" required defaultValue={profile.tenthMarks ?? ''} />
            <FormField label="Class 12 marks (%)" name="twelfthMarks" type="number" min={0} max={100} step="0.01" required defaultValue={profile.twelfthMarks ?? ''} />
            <FormField label="Profile photo" name="photo" type="file" accept="image/png,image/jpeg" required={!profile.hasPhoto}
              hint={profile.hasPhoto ? 'Photo saved. Choose a file to replace it.' : 'PNG or JPEG, up to 1 MB.'} />
            <FormField label="Resume" name="resume" type="file" accept="application/pdf" required={!profile.hasResume}
              hint={profile.hasResume ? 'Resume saved. Choose a file to replace it.' : 'PDF, up to 3 MB.'} />
          </fieldset>
          <p className="text-sm text-slate-600">Need a resume? <Link className="text-brand-700 underline" to="/student/resume">Build and download your resume</Link>, then upload the PDF here to complete your profile.</p>
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" disabled={saving} className="w-auto!">{saving ? 'Saving…' : 'Save profile'}</Button>
            {profile.hasResume && <Button variant="secondary" className="w-auto!" onClick={() => void downloadResume().catch((failure: Error) => setError(failure.message))}>Download resume</Button>}
            {profile.complete && <Link className="text-sm font-medium text-brand-700 underline" to="/student/aptitude?section=test">Go to tests</Link>}
          </div>
        </form>
      )}
    </section>
  );
}
