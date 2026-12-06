import { useCallback, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTasks, useTaskActions } from '../hooks/useTasks'
import { useGoals } from '../hooks/useGoals'
import { useShellData } from '../hooks/useShellData'
import DashboardHeader from '../components/dashboard/DashboardHeader'
import TodayProgress from '../components/dashboard/TodayProgress'
import MetricCard from '../components/dashboard/MetricCard'
import WeeklyProductivityChart from '../components/dashboard/WeeklyProductivityChart'
import ProductivityInsight from '../components/dashboard/ProductivityInsight'
import ActiveGoals from '../components/dashboard/ActiveGoals'
import UpcomingMilestones from '../components/dashboard/UpcomingMilestones'
import TodayTaskRow from '../components/dashboard/TodayTaskRow'
import LoadingRow from '../components/ui/LoadingRow'
import EmptyState from '../components/ui/EmptyState'
import Notice from '../components/ui/Notice'
import Button from '../components/ui/Button'
import { addLocalDaysKey, formatDateKey } from '../utils/dates'
import { focusMinutesFor, focusMinutesForDays } from '../utils/focusStore'
import { formatEstimate, hasTaskResponse, toViewTask } from '../utils/taskAdapter'
import { CheckCircle2, Timer, Flame, Target } from 'lucide-react'

const DAILY_FOCUS_TARGET_MINUTES = 240
const WEEK_DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

const TODAY_TABS = [
    { id: 'all', label: 'All' },
    { id: 'high', label: 'High Priority' },
    { id: 'in-progress', label: 'In Progress' },
    { id: 'finished', label: 'Finished' },
]

// A completed overdue task contributes to today's completion count only on its completion
// day. The Finished tab uses a separate query for tasks completed and due today.
const finishedOn = (task, dayKey) =>
    task.status === 'completed' &&
    Boolean(task.completedAt) &&
    formatDateKey(task.completedAt) === dayKey

/*
 * Forge dashboard — the execution console.
 *
 * Every number is derived from a real source: the due-window list, the recently-completed
 * list and the streak are owned by AppShell and read from context, while this page adds
 * the "completed and due today" query for the Finished tab, active goals, and the local
 * focus log the timer writes. Completed tasks with future deadlines would be invisible to
 * a deadline-windowed query alone. There is no seeded or placeholder figure anywhere on
 * this page.
 */
const DashboardPage = () => {
    const navigate = useNavigate()
    const todayKey = useMemo(() => formatDateKey(new Date()), [])

    // Monday-start week containing today, as local day keys.
    const weekKeys = useMemo(() => {
        const day = new Date().getDay() // 0 Sun … 6 Sat
        const offsetToMonday = day === 0 ? -6 : 1 - day

        return Array.from({ length: 7 }, (_, index) =>
            addLocalDaysKey(todayKey, offsetToMonday + index)
        )
    }, [todayKey])

    const finishedTodayQuery = useMemo(
        () => ({ status: 'completed', from: todayKey, to: todayKey, limit: 100 }),
        [todayKey]
    )

    /*
     * The due list, the completed list and the streak belong to AppShell, which fetches
     * them for the sidebar badge and lends them here through context. Holding second
     * copies issued a duplicate of `/tasks/fetch?to=today` and `/tasks/streak` on every
     * dashboard load — and the stats copy was worse than duplicate: its value was never
     * read, only its loading flag.
     *
     * The shell's completed list is sorted by completedAt desc, so it is also the right
     * source for the week chart: the newest completions are guaranteed to be inside the
     * limit, where a dateCreated-sorted copy could push this week's rows out.
     */
    const {
        dueTasks: due,
        completedTasks: completedResource,
        streak: streakResource,
    } = useShellData()
    const { streak, longestStreak, isLoading: streakLoading } = streakResource

    const {
        data: finishedTodayData,
        isLoading: finishedTodayLoading,
        refetch: refetchFinishedToday,
        setData: setFinishedTodayData,
    } = useTasks(finishedTodayQuery)
    const { goals, isLoading: goalsLoading } = useGoals({ status: 'active' })
    const { update } = useTaskActions()

    const [actionError, setActionError] = useState(null)
    const [taskSearch, setTaskSearch] = useState('')
    const [todayTab, setTodayTab] = useState('all')

    const tasks = useMemo(
        () =>
            (due.data?.tasks ?? []).filter(
                (task) => task.status !== 'completed' || finishedOn(task, todayKey)
            ),
        [due.data, todayKey]
    )
    const completedTasks = useMemo(
        () => completedResource.data?.tasks ?? [],
        [completedResource.data]
    )
    const finishedTodayTasks = useMemo(
        () => finishedTodayData?.tasks ?? [],
        [finishedTodayData]
    )

    /* ---- derived counts ---- */

    const windowCounts = useMemo(() => {
        let completed = 0
        let pending = 0
        let inProgress = 0

        for (const task of tasks) {
            if (task.status === 'completed') completed += 1
            else if (task.status === 'in-progress') inProgress += 1
            else pending += 1
        }

        return { completed, pending, inProgress, total: tasks.length }
    }, [tasks])

    const activeTasks = useMemo(
        () => tasks.filter((task) => task.status !== 'completed'),
        [tasks]
    )

    const weekCompletedCount = useMemo(() => {
        const keys = new Set(weekKeys)

        return completedTasks.reduce(
            (sum, task) =>
                task.completedAt && keys.has(formatDateKey(task.completedAt))
                    ? sum + 1
                    : sum,
            0
        )
    }, [completedTasks, weekKeys])

    const todayFocusMinutes = useMemo(
        () => focusMinutesFor(todayKey),
        [todayKey]
    )

    const weekFocusMinutes = useMemo(
        () => focusMinutesForDays(weekKeys),
        [weekKeys]
    )

    const weekData = useMemo(() => {
        const completedByDay = Object.fromEntries(weekKeys.map((key) => [key, 0]))

        for (const task of completedTasks) {
            if (!task.completedAt) continue
            const key = formatDateKey(task.completedAt)
            if (key in completedByDay) completedByDay[key] += 1
        }

        return weekKeys.map((key, index) => ({
            day: WEEK_DAY_NAMES[index],
            key,
            completed: completedByDay[key],
            focus: Number((weekFocusMinutes[index] / 60).toFixed(1)),
        }))
    }, [weekKeys, completedTasks, weekFocusMinutes])

    const bestDay = useMemo(() => {
        const peak = weekData.reduce(
            (best, day) => (day.completed > (best?.completed ?? -1) ? day : best),
            null
        )

        return peak && peak.completed > 0 ? peak : null
    }, [weekData])

    const goalAggregate = useMemo(() => {
        const total = goals.reduce((sum, goal) => sum + (goal.progress?.total ?? 0), 0)
        const done = goals.reduce((sum, goal) => sum + (goal.progress?.completed ?? 0), 0)

        return total > 0 ? Math.round((done / total) * 100) : 0
    }, [goals])

    const visibleTasks = useMemo(() => {
        const query = taskSearch.trim().toLowerCase()

        const sourceTasks = todayTab === 'finished' ? finishedTodayTasks : tasks

        return sourceTasks.filter((task) => {
            // Finished is the only tab that lists completed rows. All, High Priority,
            // and In Progress are the work still left for today.
            if (todayTab === 'finished' && task.status !== 'completed') return false
            if (todayTab !== 'finished' && task.status === 'completed') {
                return false
            }

            if (todayTab === 'high' && task.priority !== 'high') return false
            if (todayTab === 'in-progress' && task.status !== 'in-progress') return false

            if (query) {
                const match =
                    task.title.toLowerCase().includes(query) ||
                    String(task.category ?? '').toLowerCase().includes(query)
                if (!match) return false
            }

            return true
        })
    }, [tasks, finishedTodayTasks, taskSearch, todayTab])

    const visibleCounts = useMemo(
        () => ({
            all: activeTasks.length,
            high: activeTasks.filter((task) => task.priority === 'high').length,
            'in-progress': activeTasks.filter((task) => task.status === 'in-progress').length,
            finished: finishedTodayTasks.length,
        }),
        [activeTasks, finishedTodayTasks.length]
    )

    /* ---- mutations ---- */

    const syncFinishedToday = useCallback(
        (updatedTask) => {
            const taskId = updatedTask?._id ?? updatedTask?.id
            const current = finishedTodayData

            if (!hasTaskResponse(updatedTask) || !Array.isArray(current?.tasks)) {
                return false
            }

            const viewTask = toViewTask(updatedTask)
            const belongsInFinishedToday =
                viewTask.status === 'completed' &&
                Boolean(viewTask.deadline) &&
                formatDateKey(viewTask.deadline) === todayKey
            const alreadyListed = current.tasks.some(
                (row) => String(row.id) === String(taskId)
            )

            if (belongsInFinishedToday && !alreadyListed && current.tasks.length >= 100) {
                return false
            }

            setFinishedTodayData((state) => {
                if (!Array.isArray(state?.tasks)) return state

                const tasks = state.tasks.filter((row) => String(row.id) !== String(taskId))
                if (belongsInFinishedToday) {
                    tasks.push(viewTask)
                    tasks.sort((left, right) =>
                        (new Date(right.dateCreated ?? 0).getTime() || 0) -
                        (new Date(left.dateCreated ?? 0).getTime() || 0)
                    )
                }

                return { ...state, tasks }
            })

            return true
        },
        [finishedTodayData, setFinishedTodayData, todayKey]
    )

    const toggle = useCallback(
        async (task) => {
            const next = task.status === 'completed' ? 'pending' : 'completed'

            // Optimistic so the checkbox responds on the same frame; the response below
            // reconciles it with the server. Without it the row flips and then flips back.
            due.setData((state) => ({
                ...state,
                tasks: (state?.tasks ?? []).map((row) =>
                    row.id === task.id
                        ? {
                              ...row,
                              status: next,
                              // Stamp the day on the first completion so the row stays in
                              // today's finished set until the refetch returns the server stamp.
                              completedAt:
                                  next === 'completed'
                                      ? (row.completedAt ?? new Date().toISOString())
                                      : row.completedAt,
                          }
                        : row
                ),
            }))

            try {
                const result = await update(task.id, { status: next }, task)
                if (!syncFinishedToday(result?.task)) await refetchFinishedToday()
            } catch (error) {
                // Not rolled back by hand: reloading restores whatever the server actually
                // holds, which by definition cannot disagree with reality.
                await refetchFinishedToday()
                setActionError(error.message)
            }
        },
        [update, due, refetchFinishedToday, syncFinishedToday]
    )

    const dueLoading = due.isLoading && !due.data
    const loading = todayTab === 'finished'
        ? finishedTodayLoading && !finishedTodayData
        : dueLoading
    // All, with no search, is the day's own list. An empty result there means nothing
    // is still due — not that a High Priority, In Progress, Finished, or search filter
    // failed to match.
    const nothingDueToday =
        !loading && todayTab === 'all' && !taskSearch.trim() && visibleTasks.length === 0

    return (
        <>
            <div className="space-y-4">
                {actionError && (
                    <Notice
                        tone="danger"
                        title="Could not save that change"
                        onDismiss={() => setActionError(null)}
                    >
                        {actionError}
                    </Notice>
                )}

                <DashboardHeader
                    search={{ value: taskSearch, onChange: setTaskSearch }}
                />

                {/* Progress line bar */}
                <TodayProgress
                    completed={windowCounts.completed}
                    total={windowCounts.total}
                    pending={windowCounts.pending}
                    inProgress={windowCounts.inProgress}
                />

                {/* KPI strip — Focus Time is the actual logged value, not an estimate. */}
                <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                    <MetricCard
                        icon={CheckCircle2}
                        accent="secondary"
                        value={dueLoading ? '—' : String(windowCounts.completed)}
                        label="Tasks Completed"
                        badge={`+${weekCompletedCount}`}
                        badgeTone="secondary"
                        hint="this week"
                    />
                    <MetricCard
                        icon={Timer}
                        accent="primary"
                        value={formatEstimate(todayFocusMinutes)}
                        label="Focus Time"
                        hint={`Daily target ${formatEstimate(DAILY_FOCUS_TARGET_MINUTES)}`}
                        progress={
                            (todayFocusMinutes / DAILY_FOCUS_TARGET_MINUTES) * 100
                        }
                    />
                    <MetricCard
                        icon={Flame}
                        accent="primary"
                        value={streakLoading ? '—' : `${streak}d`}
                        label="Current Streak"
                        hint={
                            longestStreak > 0
                                ? `Best: ${longestStreak} days`
                                : 'Complete a task today'
                        }
                    />
                    <MetricCard
                        icon={Target}
                        accent="secondary"
                        value={goalsLoading ? '—' : `${goalAggregate}%`}
                        label="Goal Progress"
                        hint={`${goals.length} active goal${goals.length === 1 ? '' : 's'}`}
                        progress={goalAggregate}
                    />
                </div>

                {/* Main column + right rail */}
                <div className="grid grid-cols-1 gap-3 xl:grid-cols-3">
                    <div className="space-y-3 xl:col-span-2">
                        <section
                            aria-label="Today's tasks"
                            className="flex h-[360px] min-h-0 flex-col overflow-hidden rounded-card border border-border bg-surface"
                        >
                            <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-3">
                                <h2 className="text-sm font-semibold text-content">
                                    Today&rsquo;s Tasks
                                </h2>
                                <span className="rounded-pill bg-surface-overlay px-2 py-0.5 text-[11px] font-bold tabular-nums text-content-muted">
                                    {visibleCounts.all}
                                </span>

                                <button
                                    type="button"
                                    onClick={() => navigate('/tasks')}
                                    className="ml-auto text-[11px] font-semibold text-content-muted transition hover:text-content"
                                >
                                    View All →
                                </button>
                            </div>

                            <div className="flex flex-wrap gap-1 border-b border-border px-4 py-2">
                                {TODAY_TABS.map((tab) => {
                                    const active = todayTab === tab.id

                                    return (
                                        <button
                                            key={tab.id}
                                            type="button"
                                            onClick={() => setTodayTab(tab.id)}
                                            aria-pressed={active}
                                            className={`rounded-control border px-2 py-1 text-[11px] font-semibold transition-colors duration-100 ${active
                                                ? 'border-primary bg-primary text-primary-contrast'
                                                : 'border-border bg-surface-input text-content-subtle hover:border-border-strong hover:text-content-muted'
                                                }`}
                                        >
                                            {tab.label}{' '}
                                            <span className="tabular-nums opacity-80">
                                                {visibleCounts[tab.id]}
                                            </span>
                                        </button>
                                    )
                                })}
                            </div>

                            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
                                {loading ? (
                                    <div className="flex h-full items-center justify-center">
                                        <LoadingRow label="Loading today's tasks…" />
                                    </div>
                                ) : nothingDueToday ? (
                                    <div className="flex h-full items-center justify-center px-4 py-4">
                                        <EmptyState
                                            title="Nothing due today"
                                            body="No open task has a deadline on or before today. Anything you finished today is on the Finished tab."
                                        />
                                    </div>
                                ) : visibleTasks.length === 0 ? (
                                    <div className="flex h-full flex-col items-center justify-center px-4 text-center">
                                        <p className="text-xs text-content-subtle">
                                            {todayTab === 'finished' ? 'No completed tasks are due today.' : 'No tasks match this filter.'}
                                        </p>
                                        <Button
                                            size="sm"
                                            onClick={() => {
                                                setTodayTab('all')
                                                setTaskSearch('')
                                            }}
                                            className="mt-2"
                                        >
                                            Clear filters
                                        </Button>
                                    </div>
                                ) : (
                                    <ul className="px-4">
                                        {visibleTasks.map((task) => (
                                            <TodayTaskRow key={task.id} task={task} onToggle={toggle} />
                                        ))}
                                    </ul>
                                )}
                            </div>
                        </section>

                        <ActiveGoals goals={goals} />
                    </div>

                    <div className="space-y-3 xl:flex xl:h-full xl:min-h-0 xl:flex-col xl:gap-3 xl:space-y-0">

                        <WeeklyProductivityChart week={weekData} />
                        <ProductivityInsight
                            bestDay={bestDay?.day ?? null}
                            bestDayCount={bestDay?.completed ?? 0}
                        />
                        <UpcomingMilestones goals={goals} className="xl:h-auto xl:min-h-[124px] xl:flex-1" />
                    </div>
                </div>
            </div>

        </>
    )
}

export default DashboardPage
