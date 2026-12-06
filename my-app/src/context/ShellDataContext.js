import { createContext } from 'react';

/*
 * Data AppShell fetches once and lends to the pages it wraps.
 *
 * The shell is mounted for every authenticated route, so anything it already holds —
 * the due-tasks list behind the sidebar badge, stats, streak — would otherwise be
 * fetched a second time by a page that needs the same rows.
 *
 * Shape: `{ dueTasks, completedTasks, stats, streak }`, where the first two are
 * `useTasks` resources and the last two are the `useStats` / `useStreak` resources.
 */
const ShellDataContext = createContext(null);

export default ShellDataContext;
