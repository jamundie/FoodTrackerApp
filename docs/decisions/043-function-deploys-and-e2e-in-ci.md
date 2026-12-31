## TDR-043: Automated Function Deploys and E2E in CI

**Date**: 2026-12-31
**Status**: Accepted

**Context**: CI deployed migrations but not edge functions, so production ran a health report function without the code-enforced blood call-out (TDR-038) after it had merged. Only the Jest job was a required check, and the e2e flows ran on one laptop (issue #47, epic #48).

**Decision**:
- A push to `main` that touches `supabase/functions/`, `supabase/config.toml` or a shared module deploys every function. A test keeps the path list in step with the functions' imports.
- All four jobs in `test.yml` are required checks.
- `e2e.yml` builds the debug APK and runs the Maestro flows on an emulator for pull requests, against a local Supabase with no hosted secrets. It is not required until it has proved reliable.
- Results go in one pull request comment with a link to an artifact holding the screenshots, report and logs.

Alternatives rejected: deploying by hand (what failed); inline screenshots, which would mean committing images to a branch because GitHub has no API to attach them to a comment; EAS builds for e2e (needs a token and queue time).

**Consequences**: Merging to `main` now changes production functions as well as the schema. The e2e run adds a long, non-blocking check to each pull request. Screenshots expire after 14 days.
