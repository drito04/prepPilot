"""Notebook-derived skill/semantic matching; performance weights are explicit heuristics."""
import json
import re
from pathlib import Path

SKILLS = json.loads(Path(__file__).with_name('skill_dictionary.json').read_text())
PATTERNS = {skill: re.compile(r'(?<![\w+#])(?:' + '|'.join(re.escape(a) for a in aliases) + r')(?![\w+#])', re.I)
            for skill, aliases in SKILLS.items()}


def skills(text):
    return {name for name, pattern in PATTERNS.items() if pattern.search(text)}


def requirements(text):
    required, preferred = set(), set()
    mode = required
    # Keep punctuation within technology names such as Node.js intact.
    for block in re.split(r'\n|(?<=[.!?])\s+', text):
        if re.search(r'\b(preferred|nice to have|optional)\b', block, re.I):
            mode = preferred
        elif re.search(r'\b(required|must|minimum|requirements)\b', block, re.I):
            mode = required
        mode.update(skills(block))
    return required, preferred - required


def rank(resume, jobs, performance, similarities):
    resume_skills = skills(resume)
    ranked = []
    for job, similarity in zip(jobs, similarities, strict=True):
        required, preferred = requirements(job['description'])
        all_skills = required | preferred
        overall = len(resume_skills & all_skills) / len(all_skills) if all_skills else None
        must = len(resume_skills & required) / len(required) if required else overall
        skill_score = 100 * (.7 * must + .3 * overall) if overall is not None else None
        semantic = 100 * max(0, min(1, float(similarity)))
        # Preserve the notebook's 40:25 relative weights for role-dependent evidence.
        resume_score = (.4 * skill_score + .25 * semantic) / .65 if skill_score is not None else semantic
        available = [(performance.get('aptitude'), job['aptitudeWeight']),
                     (performance.get('coding'), job['codingWeight'])]
        available = [(v, w) for v, w in available if v is not None and w > 0]
        performance_score = sum(v*w for v, w in available)/sum(w for _, w in available) if available else None
        score = .8 * resume_score + .2 * performance_score if performance_score is not None else resume_score
        ranked.append({**job, 'score': round(score, 2), 'resumeScore': round(resume_score, 2),
                       'semanticScore': round(semantic, 2), 'skillScore': round(skill_score, 2) if skill_score is not None else None,
                       'performanceScore': round(performance_score, 2) if performance_score is not None else None,
                       'matchedSkills': sorted(resume_skills & all_skills),
                       'missingRequiredSkills': sorted(required - resume_skills),
                       'missingPreferredSkills': sorted(preferred - resume_skills)})
    ranked.sort(key=lambda j: (-j['score'], j['company'].casefold(), j['title'].casefold(), j['id']))
    result, seen = [], set()
    for job in ranked:
        company = ' '.join(job['company'].casefold().split())
        if company not in seen:
            seen.add(company)
            result.append(job)
        if len(result) == 5:
            break
    return result
