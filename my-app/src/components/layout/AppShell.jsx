import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import TopBar from './TopBar'
import Sidebar from './Sidebar'
import { titleForPath } from '../../constants/navigation'
import { useStats, useStreak, useTasks } from '../../hooks/useTasks'
import ShellDataContext from '../../context/ShellDataContext'
import { formatDateKey } from '../../utils/dates'

/*
 * The authenticated frame: thin top bar, sidebar, scrollable workspace, status strip.
 *
 * Previously every page re-implemented this block, so adding a ninth page meant a ninth
 * copy of the drawer's open state, the desktop/mobile split and the active-item bookkeeping
 * — and each copy drifted slightly from the others. One shell means a page renders only its
 * own content.
 *
 * It is now rendered once by the layout route in App.jsx rather than by each page, so it
 * outlives navigation. That is what keeps the sidebar badge, the notification poll and the
 * task-mutation listener mounted instead of being torn down and rebuilt — and their four
 * requests reissued — on every route change.
 *
 * The workspace column owns the only scroll region (`overflow-y-auto`) so the top bar and
 * status strip stay pinned while content moves — the reference layout's behaviour.
 *
 * The sidebar's live counts come from the same endpoints the dashboard reads, so the badge
 * and the page it points at can never disagree about how many tasks are open.
 */
const AppShell = ({ children }) => {
    const [navOpen, setNavOpen] = useState(false)
    const location = useLocation()
    const mainRef = useRef(null)

    const statsResource = useStats()
    const streakResource = useStreak()
    const { stats } = statsResource
    const { streak } = streakResource

    const todayKey = useMemo(() => formatDateKey(new Date()), [])
    const dueQuery = useMemo(() => ({ to: todayKey, limit: 100 }), [todayKey])
    const completedQuery = useMemo(() => ({ status: 'completed', sort: 'completed', order: 'desc', limit: 100 }), [])
    const dueTasks = useTasks(dueQuery)
    const completedTasks = useTasks(completedQuery)
    const refetchDueTasks = dueTasks.refetch
    const refetchCompletedTasks = completedTasks.refetch
    const refetchStats = statsResource.refetch
    const refetchStreak = streakResource.refetch

    const notifications = useMemo(() => {
        const items = []
        const dueRows = dueTasks.data?.tasks ?? []
        const completedRows = completedTasks.data?.tasks ?? []

        for (const task of dueRows) {
            if (task.status === 'completed' || !task.deadline) continue
            const dueKey = formatDateKey(task.deadline)
            if (dueKey < todayKey) {
                items.push({ id: `overdue-${task.id}`, title: task.title, body: 'Overdue', tone: 'danger', to: '/tasks' })
            } else if (dueKey === todayKey) {
                items.push({ id: `due-${task.id}`, title: task.title, body: 'Due today', tone: 'primary', to: '/tasks' })
            }
        }

        for (const task of completedRows) {
            if (task.status !== 'completed' || !task.completedAt || formatDateKey(task.completedAt) !== todayKey) continue
            items.push({ id: `completed-${task.id}`, title: task.title, body: 'Completed today', tone: 'primary', to: '/tasks' })
        }

        return items.slice(0, 20)
    }, [dueTasks.data, completedTasks.data, todayKey])

    // The 60-second poll only keeps the notification list fresh. Badges read stats and
    // streak, which move on a mutation rather than on a timer — see refreshShell below.
    const pollNotifications = useCallback(() => {
        refetchDueTasks()
        refetchCompletedTasks()
    }, [refetchDueTasks, refetchCompletedTasks])

    /*
     * The task mutation event carries the updated record and changed fields, so only
     * shell data that can be affected by that mutation is reloaded.
     */
    const refreshShell = useCallback((event) => {
        const mutation = event?.detail
        const refreshAll = () => {
            refetchDueTasks()
            refetchCompletedTasks()
            refetchStats()
            refetchStreak()
        }

        if (!mutation?.type || mutation.type === 'unknown') {
            refreshAll()
            return
        }

        const isDue = (task) =>
            Boolean(task?.deadline && formatDateKey(task.deadline) <= todayKey)
        const isOpen = (task) => task?.status !== 'completed'
        const isCompleted = (task) => task?.status === 'completed'
        const isCompletedToday = (task) =>
            Boolean(task?.completedAt && formatDateKey(task.completedAt) === todayKey)

        let refreshDue
        let refreshCompleted
        let refreshTaskStats
        let refreshTaskStreak

        if (mutation.type === 'created' || mutation.type === 'deleted') {
            const task = mutation.task

            refreshDue = isDue(task)
            refreshCompleted = isCompleted(task)
            refreshTaskStats = isOpen(task)
            refreshTaskStreak = Boolean(task?.completedAt)
        } else if (mutation.type === 'updated' && Array.isArray(mutation.changedFields)) {
            const { task, previousTask, nextTask } = mutation
            const changed = new Set(mutation.changedFields)
            const dueFields = ['status', 'deadline', 'completedAt', 'title', 'category', 'priority']
            const dueFieldsChanged = dueFields.some((field) => changed.has(field))

            refreshDue =
                dueFieldsChanged && (isDue(previousTask) || isDue(task))

            const completionStatusChanged =
                changed.has('status') &&
                (isCompleted(previousTask) || isCompleted(task))
            const completionDateChanged =
                changed.has('completedAt') &&
                (isCompleted(previousTask) || isCompleted(task))
            const completedTitleChanged =
                changed.has('title') &&
                (isCompletedToday(previousTask) || isCompletedToday(task))

            refreshCompleted =
                completionStatusChanged || completionDateChanged || completedTitleChanged
            refreshTaskStats =
                isOpen(previousTask) !== isOpen(task)
            refreshTaskStreak = changed.has('completedAt')

            if (nextTask) {
                refreshDue = refreshDue || isDue(nextTask)
                refreshTaskStats = refreshTaskStats || isOpen(nextTask)
            }
        } else {
            refreshAll()
            return
        }

        if (refreshDue) refetchDueTasks()
        if (refreshCompleted) refetchCompletedTasks()
        if (refreshTaskStats) refetchStats()
        if (refreshTaskStreak) refetchStreak()
    }, [refetchDueTasks, refetchCompletedTasks, refetchStats, refetchStreak, todayKey])

    useEffect(() => {
        const timer = window.setInterval(pollNotifications, 60_000)
        window.addEventListener('forge:tasks-updated', refreshShell)
        return () => {
            window.clearInterval(timer)
            window.removeEventListener('forge:tasks-updated', refreshShell)
        }
    }, [pollNotifications, refreshShell])

    /*
     * The shell outlives navigation now, so `<main>` is no longer remounted per route —
     * it used to carry `key={location.pathname}`, which took the whole page subtree with
     * it on every path change. Three things relied on that remount and are reset here
     * instead: the scroll position, the enter fade, and the mobile drawer (which closed
     * because a fresh mount always starts with `navOpen` false).
     */
    useEffect(() => {
        const node = mainRef.current
        if (!node) return

        node.scrollTo({ top: 0 })
        setNavOpen(false)

        // Restarting a CSS animation needs the class removed, one forced reflow, then
        // re-added — otherwise the browser coalesces it into no change and the fade
        // never plays again.
        node.classList.remove('page-enter')
        void node.offsetWidth
        node.classList.add('page-enter')
    }, [location.pathname])

    const heading = titleForPath(location.pathname)

    /*
     * Derived from the stats the shell already fetched, rather than a second request per
     * badge. `open` is everything not completed — the number a user means when they ask
     * how much is left.
     */
    const badges = useMemo(() => {
        if (!stats) return {}

        const open = (stats.pending ?? 0) + (stats['in-progress'] ?? 0)

        return {
            tasks: open || undefined,
            habits: streak > 0 ? `${streak}d` : undefined,
        }
    }, [stats, streak])

    /*
     * What this shell already fetched, shared with its pages. Dashboard reads the due
     * list and the streak from here rather than issuing a second copy of the same query.
     *
     * Deliberately not memoised: the resources are new objects each render, so a memo
     * would recompute every time anyway, and a fresh value here simply means "the shell
     * re-rendered, re-render your badges too" — which is what a consumer showing this
     * data wants.
     */
    const shellData = { dueTasks, completedTasks, stats: statsResource, streak: streakResource }

    return (
        <ShellDataContext.Provider value={shellData}>
            <div className="flex h-screen overflow-hidden bg-background text-content">
                {/* Sidebar runs the full height of the viewport, flush with the top. */}
                <div className="hidden h-full lg:block">
                    <Sidebar badges={badges} />
                </div>

                {navOpen && (
                    <div className="fixed inset-0 z-40 flex lg:hidden">
                        <button
                            type="button"
                            aria-label="Close navigation"
                            onClick={() => setNavOpen(false)}
                            className="mobile-nav-backdrop-enter absolute inset-0 bg-black/60"
                        />
                        <div className="mobile-nav-panel-enter relative z-10">
                            <Sidebar
                                badges={badges}
                                onClose={() => setNavOpen(false)}
                            />
                        </div>
                    </div>
                )}

                {/* Right column: top bar, scrollable main, status strip. */}
                <div className="flex min-w-0 flex-1 flex-col">
                    <TopBar
                        title={heading.title}
                        subtitle={heading.subtitle}
                        onOpenNav={() => setNavOpen(true)}
                        notifications={notifications}
                    />

                    <main
                        ref={mainRef}
                        className="page-enter min-h-0 flex-1 overflow-y-auto px-3 py-3 sm:px-4 sm:py-4"
                    >
                        {children}
                    </main>
                </div>
            </div>
        </ShellDataContext.Provider>
    )
}

export default AppShell
