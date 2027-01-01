# GAMEZONE — AI-Assisted Admin Changes Synchronization Workflow

Runtime Admin Panel changes are **never** written silently into tracked project source files. Instead, every Admin Panel edit is recorded persistently and staged cleanly until you explicitly request synchronization.

## How It Works

1. **Change Tracking (Runtime)**
   - Every Admin Panel action (adding/editing/archiving/restoring/permanently deleting clothing items, cards, packs, or pets; uploading/replacing images; changing prices, permissions, global or monster-specific clothing transforms; rearranging catalog items, categories, and pages; editing pet friendship settings) is recorded in SQLite table `admin_change_log` with full **before** and **after** state.
   - The server writes two runtime staging files (ignored by Git until synchronized):
     - `data/admin_sync/adminChangeManifest.json` — ordered change log with before/after diffs, item IDs, categories, operations, related image paths, changed config fields, and sync status.
     - `data/admin_sync/authoritativeSnapshot.json` — complete authoritative desired game state with canonical SHA-256 hash.
   - Runtime image uploads are staged in `data/admin_sync/staged_images/<category>/<filename>` and served immediately at `/images/<category>/<filename>` without modifying `public/images/` until synchronization runs.

2. **Synchronizing Into Tracked Project Files**
   Send this exact instruction to Google AI Studio:

   > `Synchronize all Admin Panel changes into the GAMEZONE project files.`

   When synchronizing, run:
   ```bash
   npm run sync:admin:dry   # inspect diff, validate images & conflict check
   npm run sync:admin       # backup → apply → verify → clean-copy boot test
   ```

3. **What Synchronization Updates**
   - Copies staged images into `public/images/<category>/<filename>`.
   - Updates `src/data/adminCatalogSnapshot.json` atomically.
   - Writes sync audit metadata to `src/data/adminSyncState.json`.
   - Removes permanently deleted items from active/archived arrays, transforms, permissions, pack `cardPool`, and catalog layouts (while retaining deletion tombstones so fresh clones never re-seed deleted built-in items).
   - Creates a timestamped backup in `data/admin_sync/backups/` before modifying any file and automatically rolls back on error or failed verification.
   - Verifies a clean copy boot using an isolated temporary SQLite database (no dependency on `data/gamezone.db`).

4. **GitHub Workflow**
   `Google AI Studio → Update GitHub → Friend opens updated project`

   All tracked catalog data and assets live in `src/data/adminCatalogSnapshot.json`, `src/data/adminSyncState.json`, and `public/images/`. Player accounts, passwords, balances, and sessions are never exported.
