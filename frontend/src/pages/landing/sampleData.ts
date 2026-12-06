export const sampleProfile = {
  name: 'Maya Sen',
  project: 'Campus event tracker',
  bullet: 'Built a Python REST API and wrote SQL queries to summarize event registrations.',
  role: 'Junior Software Engineer',
  company: 'Northline Labs',
  skills: [
    { name: 'Python', evidence: 'Built a Python REST API', requirement: 'Write Python services', practice: 'Dictionaries and sets' },
    { name: 'REST APIs', evidence: 'Built a Python REST API', requirement: 'Explain API design', practice: 'Request validation' },
    { name: 'SQL', evidence: 'Wrote SQL queries', requirement: 'Query relational data', practice: 'GROUP BY and joins' },
  ],
};

export const sampleReport = {
  topics: [{ name: 'Quantitative reasoning', correct: 7, total: 10 }, { name: 'Logical reasoning', correct: 8, total: 10 }],
  codeCases: [
    { name: 'Pair in the middle', passed: true },
    { name: 'Negative numbers', passed: true },
    { name: 'Duplicate values', passed: true },
    { name: 'Pair at the ends', passed: true },
    { name: 'No valid pair', passed: false },
  ],
  transcript: [
    { time: '00:18', speaker: 'Prompt', text: 'How would you find two values that add up to a target?' },
    { time: '00:34', speaker: 'Maya', text: 'I store each value and its index. For every number, I check whether its complement is already in the map.' },
    { time: '01:08', speaker: 'Prompt', text: 'What does your function return when no pair exists?' },
  ],
};

export const passedCodeCases = sampleReport.codeCases.filter((test) => test.passed).length;
