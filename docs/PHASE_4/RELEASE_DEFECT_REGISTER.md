# Release Defect Register (Workstream K)

| Defect ID | Severity | Area | Description | Status |
| :--- | :---: | :--- | :--- | :--- |
| `DEF-001` | **Medium** | Browser E2E QA | Playwright cannot be installed in offline sandbox (`403 Forbidden`); live browser DOM & Google OAuth popup flows require online Playwright run before final sign-off. | **Open (Env Blocker)** |
| `DEF-002` | **Medium** | Dependency Audit | `npm audit` returns `ENOLOCK` (`bun.lock` used, offline sandbox). Must run online lockfile audit before release. | **Open (Env Blocker)** |
| `DEF-003` | **Low** | Bundle Chunking | `charts-vendor` (~529 kB) and `firebase-vendor` (~582 kB) exceed Vite's 500 kB chunk warning. Addressed in Workstream L. | **Open (Planned Workstream L)** |
