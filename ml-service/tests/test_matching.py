import os
import unittest
from unittest.mock import patch
from fastapi.testclient import TestClient
from app.main import app
from app.matching import rank, requirements, skills


def job(company='Acme', identity='00000000-0000-0000-0000-000000000001', **extra):
    return dict(id=identity, company=company, title='Developer', description='Required: Python and SQL',
                aptitudeWeight=.5, codingWeight=.5, **extra)


class MatchingTests(unittest.TestCase):
    def test_aliases_and_technology_boundaries(self):
        self.assertIn('JavaScript', skills('JS and C++'))
        self.assertIn('C++', skills('JS and C++'))
        self.assertNotIn('Java', skills('JavaScript'))
        required, preferred = requirements('Required: Node.js and Python. Preferred: SQL')
        self.assertIn('Node.js', required)
        self.assertIn('SQL', preferred)

    def test_top_five_distinct_companies_and_best_role(self):
        jobs = [job('Acme'), job(' acme ', identity='2')] + [job(str(i), identity=str(i+3)) for i in range(6)]
        matches = rank('Python SQL', jobs, {}, [.9, .2] + [.5]*6)
        self.assertEqual(5, len(matches))
        self.assertEqual('Acme', matches[0]['company'])
        self.assertEqual(5, len({m['company'].strip().lower() for m in matches}))

    def test_missing_metrics_do_not_mean_zero(self):
        result = rank('Python SQL', [job()], {}, [.8])[0]
        self.assertIsNone(result['performanceScore'])
        self.assertEqual(result['score'], result['resumeScore'])
        result = rank('Python SQL', [job()], {'coding': 0}, [.8])[0]
        self.assertEqual(0, result['performanceScore'])
        self.assertLess(result['score'], result['resumeScore'])

    def test_role_weights_change_ranking(self):
        coding = job('Coding'); coding.update(codingWeight=1, aptitudeWeight=0)
        aptitude = job('Aptitude'); aptitude.update(codingWeight=0, aptitudeWeight=1)
        matches = rank('Python SQL', [aptitude, coding], {'coding': 100, 'aptitude': 0}, [.5,.5])
        self.assertEqual('Coding', matches[0]['company'])

    def test_no_known_jd_skills_uses_semantics(self):
        j = job(); j['description'] = 'Coordinate the annual community events'
        result = rank('Organized events', [j], {}, [.7])[0]
        self.assertIsNone(result['skillScore'])
        self.assertEqual(70, result['score'])

    @patch.dict(os.environ, {'ML_SERVICE_TOKEN': 'test-secret'})
    def test_api_auth_validation_and_model_failure(self):
        client = TestClient(app)
        body = {'resumeText': 'Python SQL developer with projects', 'jobs': [job()], 'performance': {}}
        self.assertEqual(401, client.post('/internal/company-matches', json=body).status_code)
        headers = {'X-ML-Token': 'test-secret'}
        with patch('app.main.similarities', return_value=[.8]):
            response = client.post('/internal/company-matches', json=body, headers=headers)
            self.assertEqual(200, response.status_code)
            self.assertEqual(1, len(response.json()['matches']))
        with patch('app.main.similarities', side_effect=RuntimeError('private data')):
            response = client.post('/internal/company-matches', json=body, headers=headers)
            self.assertEqual(503, response.status_code)
            self.assertNotIn('private data', response.text)
        body['performance'] = {'coding': 101}
        self.assertEqual(422, client.post('/internal/company-matches', json=body, headers=headers).status_code)


if __name__ == '__main__':
    unittest.main()
