# Full test merge guide

The full test feature is integrated into `develop`. This guide covers the local rollout and review checks for profile completion, selective assessment assignment, and separately timed aptitude and coding sections. See the [staff assessment API](assessments-api.md) and the [student attempt lifecycle](aptitude-api.md#attempt-lifecycle) for the live contracts.

## What changes

- Students complete their department, roll number, CGPA, Class 10 and 12 percentages, PDF résumé, and PNG or JPEG photo before starting new tests. Self-directed practice stays available.
- Admins and interviewers can filter eligible students and assign a combined assessment to selected students. Staff can choose from the database or author MCQs, fill-in questions, and coding problems in forms. Pickers show topic, difficulty, and company.
- Students finish aptitude before opening coding. The coding timer starts when the student clicks **Start coding**. Staff configure each section’s duration and the maximum marks per coding problem. The judge awards coding marks from test-case results. The final score combines aptitude and the best coding score for each problem.
- Signed-in navigation uses role-specific sidebars and includes a saved light or dark theme preference.

## Database and local rollout

- V12 adds profile uploads and exam assignments.
- V13 adds typed aptitude answers and company metadata.
- V14 seeds 20 coding problems, each with a visible sample and two hidden cases.
- V15 adds independent coding timers. Existing completed attempts retain their scores. Existing combined exams default to 30 minutes for coding.

Keep the PostgreSQL volume. Rebuild from the repository root with the team’s local `.env` configured.

```powershell
docker compose up -d --build --wait gateway mailpit
docker compose logs --tail 100 core-service
docker compose -f infra/piston/compose.yaml up -d piston
```

Confirm Flyway reaches V15. The app is available at `http://localhost:8088/login` by default. Code execution requires Piston and the selected language runtime. See [Coding API and judge setup](api-coding.md).

## Review checks

1. Sign in as a student with an incomplete profile. Confirm new tests are locked. Complete the profile and check that tests unlock.
2. Sign in as an admin or interviewer. From **Assessments**, filter students, select one, and create a test with one aptitude question and a coding problem. Give the sections different durations and the coding problem a distinctive mark allocation.
3. Confirm the selected student can see the assigned test and an unassigned student cannot. Confirm the question pickers omit prompts.
4. Start the test. Confirm coding is locked until aptitude is finished or expires. Start coding and refresh to verify the deadline stays fixed.
5. Run and submit a coding solution, then finish the assessment. Verify that the result includes both sections and that the built-in test cannot be attempted again.

