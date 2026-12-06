import { Link, useSearchParams } from 'react-router';
import { AptitudeExamsPage } from './AptitudeExamsPage';
import { AptitudePracticePage } from './AptitudePracticePage';

export function AptitudePage() {
  const [params] = useSearchParams();
  const test = params.get('section') === 'test';

  return (
    <div className="space-y-5">
      <nav aria-label="Aptitude sections" className="flex w-fit max-w-full gap-1 rounded-xl border border-slate-200 bg-white p-1">
        <Link to="/student/aptitude" aria-current={!test ? 'page' : undefined}
          className={`rounded-lg px-4 py-2 text-sm font-semibold ${!test ? 'bg-brand-50 text-brand-700' : 'hover:bg-slate-100'}`}>
          Practice
        </Link>
        <Link to="/student/aptitude?section=test" aria-current={test ? 'page' : undefined}
          className={`rounded-lg px-4 py-2 text-sm font-semibold ${test ? 'bg-brand-50 text-brand-700' : 'hover:bg-slate-100'}`}>
          Test
        </Link>
      </nav>
      <div key={test ? 'test' : 'practice'} className="prep-enter">
        {test ? <AptitudeExamsPage /> : <AptitudePracticePage />}
      </div>
    </div>
  );
}
