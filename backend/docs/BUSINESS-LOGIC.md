# Backend — Business Logic

Server-enforced domain rules. Every rule here holds at the API boundary regardless of what
the client sends.

Shared vocabulary, principles, and invariants live in [`../../DOMAIN.md`](../../DOMAIN.md).
Architecture is in [`ARCHITECTURE.md`](./ARCHITECTURE.md).

**The backend is authoritative.** Nothing in
[`../../my-app/docs/BUSINESS-LOGIC.md`](../../my-app/docs/BUSINESS-LOGIC.md) can relax a rule here.

---

## 1. Authentication

| Rule | Detail |
|---|---|
| R-AUTH-1 | Access token expires in **15 minutes** |
| R-AUTH-2 | Refresh token expires in **7 days** |
| R-AUTH-3 | Every token carries `{ id, type }` where `type` ∈ `{ access, refresh }` |
| R-AUTH-4 | A token presented as an access token **must** have `type: 'access'`. Refresh tokens are rejected |
| R-AUTH-5 | `req.user` is set only by verified middleware, never from client input |
| R-AUTH-6 | Every ownership-scoped query filters on `req.user` |
| R-AUTH-7 | Login returns one identical error for unknown account and wrong password |
| R-AUTH-8 | Passwords are stored as bcrypt hashes, cost factor 10, and never selected by default |
| R-AUTH-9 | Register trims `username`, and lowercases `email` before uniqueness checks |
| R-AUTH-10 | Logout clears the refresh cookie. Access tokens already issued remain valid until they expire — that is the documented limit of stateless JWT |
| R-AUTH-11 | Email and username are globally unique. A race is resolved by the unique index, not by a prior `findOne` |
| R-AUTH-12 | Register and login are rate limited. Refresh is deliberately excluded — it fires on a normal page load, so limiting it would lock out legitimate users mid-session |

### CSRF

| Rule | Detail |
|---|---|
| R-CSRF-1 | The refresh token is a cookie, so any state-changing request that carries it is checked for origin |
| R-CSRF-2 | If `Origin` is present it must match `CORS_ORIGINS`. Otherwise `Referer` is checked. Neither present → allowed, since a browser always sends `Origin` on a cross-site POST and `sameSite: 'lax'` is the backstop |
| R-CSRF-3 | The check applies only when a `refreshToken` cookie is actually present, so unauthenticated endpoints and cookie-less API clients are unaffected |

R-CSRF-2's third case is a deliberate tradeoff: blocking it would protect against nothing a
browser can produce, while breaking curl, mobile clients, and proxies that strip the header.

---

## 2. Task

| Rule | Detail |
|---|---|
| R-TASK-1 | `title` is required and must be non-empty after trimming |
| R-TASK-2 | `deadline` is required |
| R-TASK-3 | `status` defaults to `pending`; must be one of the three enum values |
| R-TASK-4 | `priority` defaults to `medium`; must be `high`, `medium`, or `low` |
| R-TASK-5 | `category` defaults to `personal`. Free text, not an enum: the form offers the presets (`personal`, `learning`, `office-work`, `side hustle`) plus a **Custom** option that stores the user's own label. Bounded to 40 characters; empty and `null` are rejected |
| R-TASK-6 | `userId` is taken from the token, never from the request body |
| R-TASK-7 | An omitted optional field is left unchanged on update; an empty string is **rejected**, not treated as absent |
| R-TASK-8 | Task writes pass through request validation before Prisma writes to PostgreSQL |
| R-TASK-9 | A task belonging to another user returns `404`, not `403` |
| R-TASK-10 | Deletion is permanent. There is no soft delete in v1 |
| R-TASK-11 | An unknown field is rejected rather than silently dropped, so a typo cannot look like a successful write |
| R-TASK-12 | ~~`context` is the owning project~~ **Removed.** `category` is now the single classification field (see R-TASK-5); the separate `context` enum, its index and its validator rule were deleted rather than left as a second, half-used label |
| R-TASK-13 | `estimateMinutes` is stored as whole minutes in `0…1440`, never as a formatted `"1h 30m"` string. A stringified duration cannot be sorted, summed or aggregated, so the dashboard's time-total footer would have to be rebuilt client-side. Fractions and blanks are rejected; `null` clears the field |
| R-TASK-14 | `tags` are free-text keywords backing dashboard search: trimmed, lowercased, de-duplicated, blanks dropped, at most 20 of 50 characters. Normalising on write means search matching never depends on how the user capitalised a word |
| R-TASK-15 | `subtasks` are a checklist of `{ title, completed }`, capped at 50, and are **distinct from `tags`**. The UI previously fed checklist items into `tags`, conflating the two. A bare string is accepted as `{ title, completed: false }` because the dashboard panel still holds plain strings |
| R-TASK-16 | An explicitly `null`ed optional field is **cleared**, via `$unset`. Prisma updates persist cleared optional fields as SQL NULL |

---

## 3. Dates & Timezones

**This is the highest-risk area in the codebase.** The rule is unintuitive and will be
accidentally reverted otherwise.

| Rule | Detail |
|---|---|
| R-DATE-1 | `<input type="date">` submits `YYYY-MM-DD`, which JavaScript parses as **UTC** midnight |
| R-DATE-2 | Deadlines are stored anchored at **local noon** on the submitted calendar date |
| R-DATE-3 | Noon anchors a date-based value so no timezone conversion — server or client — can shift it across a day boundary |
| R-DATE-4 | Day comparisons operate on **local** calendar days, never UTC days |
| R-DATE-5 | `YYYY-MM-DD` strings are parsed as **local** dates, never `new Date(string)` |
| R-DATE-6 | Day differences are computed as whole local days, not as `millisecond / 86400000` across offsets |
| R-DATE-7 | `dateCreated` is a true instant and stays UTC. Only deadlines get the noon anchor |

**Why noon:** storing midnight means the instant sits exactly on a day boundary, so a user
in UTC−5 viewing it as local time sees the previous day. Noon sits in the middle of the
day, so every timezone from UTC−12 to UTC+12 still lands on the same calendar date.

**Verified.** A deadline of `2026-10-26` stored on a UTC+5:30 server reads back as
`06:30Z` — local noon — confirming the anchor survives the round trip.

---

## 4. Streak

The streak is computed on read, never stored. These rules are what
`services/streak.service.js` implements; they are recorded here so a second
implementation cannot invent different ones by accident.

| Rule | Detail |
|---|---|
| R-STREAK-1 | A streak increments **only** on a genuine transition into `completed` |
| R-STREAK-2 | Re-saving a task that is already `completed` does **not** increment. Transition is `oldStatus !== 'completed' && newStatus === 'completed'` |
| R-STREAK-3 | Completing a second task on the same day does **not** increment. One day can count once |
| R-STREAK-4 | Last completion was exactly yesterday → increment |
| R-STREAK-5 | Last completion was 2+ days ago → reset to `1` |
| R-STREAK-6 | Clock skew producing a negative gap → reset to `1`, never decrement |
| R-STREAK-7 | Streak state is **per user** and lives in the database ✅ |
| R-STREAK-8 | Un-completing a task does **not** decrement the streak. A streak measures days active, not current status |

**The streak is derived, never stored.** `services/streak.service.js` walks the distinct
local day keys of `Task.completedAt` for one user, newest first, and counts the run that
includes today or yesterday. There is no counter to drift, and R-STREAK-7 holds by
construction because the query is always scoped to `req.user`. The old client-side
`localStorage` counter — unscoped, unlogoutable, and non-recomputable — was deleted along
with the pre-redesign timer route.

---

## 5. Progress & Statistics

| Rule | Detail |
|---|---|
| R-STAT-1 | Completion rate = `completed ÷ total × 100`, rounded to an integer |
| R-STAT-2 | An empty task list yields `0`, not `NaN` |
| R-STAT-3 | Status buckets are exactly `completed`, `in-progress`, `pending` |
| R-STAT-4 | A task with a status outside the enum belongs to no bucket and is excluded rather than silently counted as pending |
| R-STAT-5 | Statistics are window-scoped: `from` / `to` bound the deadline, so "this month" means "due this month". Left unset the aggregate covers everything, which is the lifetime figure ✅ |

R-STAT-4 is a direct consequence of the `runValidators` hole fixed in Phase 1 — while it
existed, invalid statuses could reach the database and vanish from every aggregate.

---

## 6. Reminders & Overdue

| Rule | Detail |
|---|---|
| R-REM-1 | Days remaining = local day difference from today to deadline |
| R-REM-2 | `< 0` → **Overdue** |
| R-REM-3 | `= 0` → **Due Today** |
| R-REM-4 | `= 1` → **Due Tomorrow** |
| R-REM-5 | Reminders are suppressed entirely when `status === 'completed'` |
| R-REM-6 | A completed task is never labelled Overdue, even with a long-past deadline |
| R-REM-7 | Reminders are **display-only**. They are not notifications and do not use the Notification API — still true, and still deliberate |

---

## 7. Phase 2 Rules

| Rule | Domain | Statement | Schema | Behaviour |
|---|---|---|---|---|
| R-RECUR-1 | Recurring tasks | Completing a recurring task creates the next occurrence with an advanced deadline | ✅ 2.1 | ✅ 2.2 — `materialiseNextOccurrence` in `recurrence.service.js` |
| R-RECUR-2 | Recurring tasks | Missed occurrences collapse into one instance, never a backlog of stale duplicates | ✅ 2.1 | ✅ 2.2 — `nextFutureDeadline` compares day keys |
| R-SUB-1 | Subtasks | A task is `completed` only when its subtasks are all complete, unless explicitly overridden | ✅ 2.1 | ⬜ not implemented — the "unless overridden" half was never specified, so enforcing the first half would make some legitimate completions impossible |
| R-HAB-1 | Habits | A habit's streak counts consecutive *scheduled* occurrences met, not consecutive calendar days | ✅ 2.1 | ✅ 2.2 — `habit.service.js` `computeStreak` |
| R-HAB-2 | Habits | A habit with cadence "3× per week" is not broken by a missed Monday | ✅ 2.1 | ✅ 2.2 — consequence of R-HAB-1's scheduled-occurrence walk |
| R-FOCUS-10 | Focus | A focus session with no task link still counts toward total time but not toward task effort | ⬜ later | ⬜ later |
| R-RANK-1 | Scoring ⬜ | Rank is 1 + count of strictly higher scores. Ties share a rank | ⬜ later | ⬜ later |
| R-GOAL-1 | Goals | A goal's progress is completed milestones / all milestones; milestones with tasks derive completion from those tasks, otherwise completion is manual | ✅ | `goal.service.js` derives milestone and goal progress from PostgreSQL rows |
| R-ENTITLE-1 | Billing ⬜ | Plan limits are enforced server-side. The client hides features but never gates them | ⬜ later | ⬜ later |

**"Schema" means the storage exists and is enforced by the database. "Behaviour" means a
service actually applies the rule on read or on write.** Every rule above now has both
halves except R-SUB-1, whose override semantics need a decision before it can be
implemented honestly.

---

## 8. Data Model — Phase 2 Storage

What 2.1 put in the database, and the reasoning behind the shapes that are not obvious.

### Shared enums

`src/constants/index.js` is now the single definition of `TASK_STATUSES`,
`TASK_CATEGORIES`, `TASK_PRIORITIES`, `TASK_CONTEXTS`, `GOAL_STATUSES`,
`RECURRENCE_FREQUENCIES` and `HABIT_CADENCES`, plus the length and range limits.

Before this the same four task enums were written out in the schema *and* the validator.
That duplication is why `runValidators` felt unreliable: the two copies could disagree, and
nothing failed until a document reached the database. Both now import the module, and
`Prisma schema` asserts the schema's enums are literally the shared arrays,
so a hand-written copy reintroduced anywhere fails the suite.

### Task additions

| Field | Shape | Why |
|---|---|---|
| `projectId` | UUID → Project, optional | No meaningful default; guessing one would file a task under the wrong project |
| `goalId` | UUID → Goal, optional | Direct optional association; inferred from the selected Milestone or Goal-linked Project when omitted |
| `milestoneId` | UUID → Milestone, optional | Milestone task link; the milestone's Goal must match the Task's Goal |
| `recurrence` | Subdocument, absent when not repeating | No `never` sentinel, so "is this recurring" is a presence check and cannot be contradicted |
| `actualMinutes` | Integer `0…43200` | Logged time accumulates across sessions, so it is not capped at the estimate's 1440 |
| `notes` | String ≤ 2000 | Working notes, kept separate from `description` (the brief) |

`recurrence.freq` is `daily`, `weekly` or `monthly`, with `interval` defaulting to `1` and
`daysOfWeek` (0 = Sunday) accepted **only** on a weekly rule. A day list on a daily rule is
rejected rather than stored, because the scheduler would never read it and the document
would be asserting something false.

### Derive, never store

**R-GOAL-1 has no counterpart field anywhere.** A Goal has no `progress`, no `completedCount`
and no `totalCount`; `Prisma schema` asserts the path does not exist. Progress
is completed milestones ÷ all milestones, computed on read. A milestone with tasks is
complete when all its tasks are complete; a milestone without tasks uses its manual
`completedAt` state. A stored number is a second source of truth free to disagree, and nothing in
the schema would stop it.

The same reasoning gives HabitCompletion its own collection rather than a counter or a
bitmask on Habit. Un-ticking a day means deleting a row, which is correct by construction;
decrementing a counter is logic that can be wrong. A unique index on
`{ habitId, date }` makes the load-bearing invariant the database's problem: without it a
double-tap stores two rows, the streak counts both, and the number is quietly inflated.

### Tenancy

`userId` is required on Goal, Project and HabitCompletion, and Milestone has none — it
reaches its owner through `goalId`. Tenancy lives in exactly one place per document, and
`Prisma schema` asserts the absence rather than leaving it to review.

HabitCompletion's `userId` is the one deliberate denormalisation: a streak query reads every
completion for a user across a date range, and the alternative is a join on every read. The
cost is that the service layer must restate it when a habit is reassigned.

### Derived dates

`HabitCompletion.date` is a local calendar date, anchored to local noon by the same helper
as a task deadline (§3). The *model* does no coercion — anchoring is a validation-layer
responsibility, so the schema stays a description of storage and not of timing.
