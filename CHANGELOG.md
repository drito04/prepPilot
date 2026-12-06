# Changelog

All notable repository and documentation changes are recorded here.

## 2026-12-06

### Added
- Draggable coding-workspace layout with:
  - resizable problem/solution split
  - resizable editor/test-case split
  - keyboard arrow-key adjustment
  - localStorage persistence
- Comprehensive repository handover documentation set.

### Verified
- Frontend: 21 test files / 86 tests passed.
- Realtime: 3 test files / 32 tests passed.
- Core: 50 tests passed in Maven 21 Docker against PostgreSQL test database.
- Frontend production build passed.
- Docker stack main services reached healthy state; gateway/core/realtime/ML health checks returned 200.

### Working-tree note
- The repository is on `develop` at checked-in HEAD `82a89f7`, with pre-existing uncommitted changes. This changelog does not imply those changes are committed.

## 2026-12-05

- Merged pull request #7 from `feature/fulltest`.
- Merged student profiles and timed combined assessment support (`c090dc8`).

## 2026-12-04

- Integrated aptitude and coding sections on shared exam attempts.
- Added basic coding platform support.
- Fixed frontend lockfile/emnapi dependencies.
- Fixed exam finalization visibility.

## 2026-12-03

- Added coding question, test-case and student-view content support.

## 2026-11-25

- Added content schema for topics, questions and coding problems.

## 2026-11-24

- Added initial tests.

## Uncommitted implementation areas observed on 2026-12-06

The following areas are present in the working tree but are not a checked-in commit:

- Clerk browser/core/realtime integration and Clerk linking migration V16.
- Clerk and landing-page/dashboard components.
- Updated assessment and coding UI.
- Two Sum problem seed migration V17.
- Resizable coding layout added during the latest implementation session.
- Documentation and test updates.

These entries should be converted into normal commit history after repository review and approval.
