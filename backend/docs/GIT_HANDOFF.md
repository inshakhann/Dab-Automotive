# Git handoff

This ZIP contains integrated source snapshots, not Git history. The remote repository and teammates' branches have not been modified.

1. First verify this ZIP in a new folder/database using START_HERE.md.
2. Preserve your existing repository and integration worktree. In the worktree run `git status` and check whether a merge is in progress. Do not paste repeated merge commands or use `git reset --hard`.
3. The shared-file resolutions in this ZIP include `backend/package.json`, `backend/package-lock.json`, `backend/src/app.js`, `backend/src/server.js`, email/reminder adapters and migrations. A later merge can replace these if blindly accepted. Review them against the final integration branch.
4. Integrate on a dedicated branch, preserving each teammate's original branch. Commit the reviewed combined result, then run all suites against a disposable test database before opening a pull request to main.
5. Stage only reviewed source, migrations, tests, docs and the lockfile. Never stage `.env`, `node_modules`, uploads, WhatsApp authentication/session caches, AI model weights or database exports with private data.

Because your earlier local merge state is not available here, an exact commit/merge command sequence must be based on a fresh `git status` from that worktree. Do not overwrite a paused merge without that check. No force push is needed.
