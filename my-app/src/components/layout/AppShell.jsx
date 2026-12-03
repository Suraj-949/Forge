import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'
import TopBar from './TopBar'
import Sidebar from './Sidebar'
import { titleForPath } from '../../constants/navigation'
import { useStats, useStreak } from '../../hooks/useTasks'
import { useTasks } from '../../hooks/useTasks'
import { formatDateKey } from '../../utils/dates'

/*
 * The authenticated frame: thin top bar, sidebar, scrollable workspace, status strip.
 *
 * Previously every page re-implemented this block, so adding a ninth page meant a ninth
 * copy of the drawer's open state, the desktop/mobile split and the active-item bookkeeping
 * — and each copy drifted slightly from the others. One shell means a page renders only its
 * own content.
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

    const { stats } = useStats()
    const { streak } = useStreak()
    const todayKey = useMemo(() => formatDateKey(new Date()), [])
    const dueQuery = useMemo(() => ({ to: todayKey, limit: 100 }), [todayKey])
    const completedQuery = useMemo(() => ({ status: 'completed', sort: 'completed', order: 'desc', limit: 100 }), [])
    const dueTasks = useTasks(dueQuery)
    const completedTasks = useTasks(completedQuery)
    const refetchDueTasks = dueTasks.refetch
    const refetchCompletedTasks = completedTasks.refetch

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

    const refreshNotifications = useCallback(() => {
        refetchDueTasks()
        refetchCompletedTasks()
    }, [refetchDueTasks, refetchCompletedTasks])

    useEffect(() => {
        const timer = window.setInterval(refreshNotifications, 60_000)
        window.addEventListener('forge:tasks-updated', refreshNotifications)
        return () => {
            window.clearInterval(timer)
            window.removeEventListener('forge:tasks-updated', refreshNotifications)
        }
    }, [refreshNotifications])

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

    return (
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
                    key={location.pathname}
                    className="page-enter min-h-0 flex-1 overflow-y-auto px-3 py-3 sm:px-4 sm:py-4"
                >
                    {children}
                </main>
            </div>
        </div>
    )
}

export default AppShell
