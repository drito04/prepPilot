# Aptitude feature merge guide

## Scope

Students can build timed quizzes in Practice by filtering the question bank by company or topic. Test includes ten built-in exams with 25 questions and a 30-minute timer each. Each student gets one attempt per built-in exam, and submitted scores are visible on the test cards.

The attempt screen supports question navigation, answer saving, review flags, clearing selections, a server-controlled timer, and a calculator. Student responses omit the answer key. Practice and Test scores carry distinct attempt types for future ML integration. Proctoring and ML are future work. Both sections currently use the same question bank.

## Merge and rollout

Review the feature branch against develop. Keep the existing PostgreSQL volume. On startup Flyway applies V6 for aptitude tables, V7 for question progress, V8 for the 250 questions and ten exams, and V9 for private practice ownership.

Run these commands from the repository root.

```powershell
docker compose up -d --build --wait gateway mailpit
docker compose logs --tail 100 core-service
```

## Review checks

1. Sign in as a student and open `http://localhost:8088/student/aptitude`.
2. In Practice, filter by company and topic, select two questions, set a short timer, and start. Check the question order and timer.
3. In Test, confirm ten exams are listed. Start a fresh exam, save an answer, mark it for review, then clear it. Refresh and check that the review flag remains.
4. Submit and return to the Test tab. The card should show the score and offer View result. Repeating the start API should return the same completed attempt.

See [Aptitude student API](aptitude-api.md) for endpoints and request bodies.
