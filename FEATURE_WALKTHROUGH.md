# PrepPilot feature walkthrough for a mentor

## What the project does

PrepPilot brings placement preparation into one application: students practise aptitude and coding, take assigned assessments, build a resume, compare it with company roles, and join live interviews. Interviewers create assessments and conduct sessions; administrators review results and manage job descriptions.

## Features to explain

| Feature | What happens |
| --- | --- |
| Accounts and roles | Users sign in through local email/password with email verification and password reset, or through Clerk when configured. The server assigns `STUDENT`, `INTERVIEWER`, or `ADMIN` access; protected pages and APIs check the role. |
| Campus profile | A student enters academic details and uploads a photo and PDF resume. The complete profile is required for assigned assessments. This uploaded PDF is separate from the Resume Builder data used for company matching. |
| Resume Builder | A student fills structured sections such as education, projects, experience, and skills. The saved version can be previewed and downloaded as a PDF. |
| Aptitude practice | Students filter questions, choose a set and timer, answer them, and see the result. The server owns attempt timing and scoring. |
| Coding practice | Students browse problems by title, tag, and difficulty. The editor supports Python, Java, and C++. **Run** checks visible samples; **Submit** also checks hidden cases and saves the verdict. Piston executes code with limits. Drafts are saved on that browser for each problem and language. |
| Assigned assessments | An interviewer or admin selects students and aptitude/coding questions, can add custom questions, assigns coding marks, and sets opening, closing, and section time limits. Students see assigned tests when available, complete aptitude first, then coding. Full-screen exits and tab/window interruptions are recorded for review; the timer continues. |
| Assessment review | An admin sees submitted answers, coding output, and recorded interruptions; assigns coding marks and feedback; may apply an interruption deduction; then releases the final score to the student. |
| Company matching | An admin adds active company job descriptions and role-specific aptitude/coding weights. A student clicks **Find my matches**. The service compares the saved Resume Builder data with each role using skill coverage and MiniLM semantic similarity, then combines resume alignment (80%) with available completed-assessment performance (20%). It shows up to five distinct companies and skill gaps. This is a relative match score, not a hiring probability. |
| Live interviews and group discussions | Staff schedule a session and invite participants by email. A student joins the waiting room; the moderator starts the session and admits them. LiveKit carries camera, microphone, and screen sharing. Socket.IO keeps room state, chat, questions, and permissions updated. Both sides can use the shared Yjs code editor; allowed users run code through Piston. The moderator can control editing/publishing, send warnings, and end the session. Candidate focus/full-screen changes are shown as contextual events, not automatic cheating verdicts. Recording requires participant consent and configured private storage. |

## A simple demo order

1. Sign in as a student and show the campus profile, Resume Builder PDF preview, aptitude practice, and one coding problem. Use **Run** to explain visible tests and **Submit** to explain hidden tests.
2. Sign in as an interviewer or admin and create an assigned assessment. Show how a student starts it, then show the admin review and mark-release screen.
3. As admin, add a real company role. As student, run **Company matches** and explain the matched/missing skills and score components.
4. As staff, schedule an interview and invite a student. Show waiting-room admission, live media, chat, shared code, and moderator controls. Use two browser profiles for two accounts.

## How the parts connect

The React frontend talks through the Nginx gateway. Spring Boot handles identity, profiles, resumes, assessments, grading, and the Piston execution boundary. PostgreSQL stores durable data; Flyway applies schema changes. The Node realtime service uses Socket.IO and Redis for interview updates, PostgreSQL for interview records, and LiveKit Cloud for media. The Python ML service handles company-role matching. Mailpit catches local verification and invitation emails.

## Honest limits to mention

- Company matching needs an admin-populated job catalog and `ML_SERVICE_TOKEN`; the first model request may download MiniLM. It is a recommendation aid, not a predictor trained on hiring outcomes.
- Video needs LiveKit credentials. Recording additionally needs storage credentials and participant consent. Another computer needs an HTTPS application URL for camera access.
- The landing page may show illustrative content. The candidate monitoring signals provide context for human review and do not prove misconduct.

For startup commands, see [RUN_AND_CHECK.md](RUN_AND_CHECK.md).
