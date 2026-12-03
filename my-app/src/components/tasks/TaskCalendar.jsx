import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { formatDateKey, parseDateValue, toDateInputValue } from '../../utils/dates'
import { CATEGORY_LABELS } from '../../constants/taskMeta'

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const monthLabel = (date) => date.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })

const TaskCalendar = ({ tasks, dueDate = '' }) => {
    const [month, setMonth] = useState(() => {
        const initial = parseDateValue(dueDate) ?? new Date()
        return new Date(initial.getFullYear(), initial.getMonth(), 1)
    })

    const { days, tasksByDay, undatedTasks } = useMemo(() => {
        const firstDay = new Date(month.getFullYear(), month.getMonth(), 1).getDay()
        const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
        const tasksByDay = new Map()
        const undatedTasks = []

        for (const task of tasks) {
            const key = formatDateKey(task.deadline)
            if (!key) {
                undatedTasks.push(task)
                continue
            }
            const list = tasksByDay.get(key) ?? []
            list.push(task)
            tasksByDay.set(key, list)
        }

        return {
            days: [...Array(firstDay).fill(null), ...Array.from({ length: daysInMonth }, (_, index) => index + 1)],
            tasksByDay,
            undatedTasks,
        }
    }, [month, tasks])

    const shiftMonth = (amount) => setMonth((current) => new Date(current.getFullYear(), current.getMonth() + amount, 1))

    return (
        <div className="overflow-hidden rounded-card border border-border bg-surface">
            <header className="flex items-center justify-between border-b border-border bg-surface-raised px-3 py-2">
                <h2 className="text-sm font-semibold text-content">{monthLabel(month)}</h2>
                <div className="flex items-center gap-1">
                    <button type="button" onClick={() => shiftMonth(-1)} aria-label="Previous month" className="rounded-control p-1.5 text-content-muted hover:bg-surface-overlay hover:text-content"><ChevronLeft className="h-4 w-4" /></button>
                    <button type="button" onClick={() => setMonth(new Date())} className="rounded-control px-2 py-1 text-xs text-content-muted hover:bg-surface-overlay hover:text-content">Today</button>
                    <button type="button" onClick={() => shiftMonth(1)} aria-label="Next month" className="rounded-control p-1.5 text-content-muted hover:bg-surface-overlay hover:text-content"><ChevronRight className="h-4 w-4" /></button>
                </div>
            </header>
            <div className="grid grid-cols-7 border-b border-border bg-surface-raised">
                {WEEKDAYS.map((day) => <div key={day} className="px-1 py-2 text-center text-[10px] font-semibold text-content-subtle sm:text-xs">{day}</div>)}
            </div>
            <div className="grid grid-cols-7">
                {days.map((day, index) => {
                    const key = day ? formatDateKey(new Date(month.getFullYear(), month.getMonth(), day)) : ''
                    const dayTasks = tasksByDay.get(key) ?? []
                    const today = key === toDateInputValue(new Date())

                    return (
                        <div key={key || `blank-${index}`} className={`min-h-24 min-w-0 border-b border-r border-border p-1.5 sm:min-h-28 sm:p-2 ${day ? 'bg-surface' : 'bg-surface-raised/50'}`}>
                            {day && <span className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[10px] ${today ? 'bg-primary text-primary-contrast' : 'text-content-subtle'}`}>{day}</span>}
                            <div className="mt-1 space-y-1">
                                {dayTasks.slice(0, 3).map((task) => (
                                    <Link key={task.id} to={`/tasks/${task.id}`} title={`${task.title} · ${CATEGORY_LABELS[task.category] ?? task.category}`} className={`block truncate rounded px-1 py-0.5 text-[9px] sm:text-[10px] ${task.status === 'completed' ? 'bg-secondary-soft text-secondary' : 'bg-primary-soft text-primary'}`}>
                                        {task.title}
                                    </Link>
                                ))}
                                {dayTasks.length > 3 && <span className="block px-1 text-[9px] text-content-subtle">+{dayTasks.length - 3} more</span>}
                            </div>
                        </div>
                    )
                })}
            </div>
            {undatedTasks.length > 0 && (
                <section className="border-t border-border p-3">
                    <h3 className="mb-2 text-xs font-semibold text-content-muted">No due date ({undatedTasks.length})</h3>
                    <div className="flex flex-wrap gap-2">
                        {undatedTasks.map((task) => <Link key={task.id} to={`/tasks/${task.id}`} className="max-w-full truncate rounded-control border border-border bg-surface-raised px-2 py-1 text-xs text-content-muted hover:text-content">{task.title}</Link>)}
                    </div>
                </section>
            )}
        </div>
    )
}

export default TaskCalendar
