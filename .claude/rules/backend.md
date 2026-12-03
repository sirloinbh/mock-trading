---
paths:
  - "backend/**"
---

<!-- Managed file. Edit it in sirloinbh/project-standards templates/app/.claude/rules/ -->

# Backend

- Validate input and make decisions on the server too, not only in the browser.
- Change several rows in one transaction.
- Give user-facing validation errors an explicit message in English.
- Describe what a route sends: add `response: ['Name', zodSchema]` to its entry in `backend/src/openapi.ts`, and check real answers in the route's API test with `expectResponse(operations, 'GET /api/x', { status, data })` from `test/standard/response.ts`.
