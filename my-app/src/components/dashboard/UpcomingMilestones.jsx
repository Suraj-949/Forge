import { Link } from 'react-router-dom'
import { ArrowRight, Target } from 'lucide-react'
import { formatDateKey, toDateInputValue } from '../../utils/dates'

const UpcomingMilestones = ({ goals = [], className = '' }) => {
    const today = formatDateKey(new Date())
    const checkpoints = goals
        .filter((goal) => goal.progress?.nextMilestone)
        .map((goal) => ({ goal, milestone: goal.progress.nextMilestone }))
        .sort((left, right) => {
            const leftDate = left.milestone.dueDate ? toDateInputValue(left.milestone.dueDate) : '9999-12-31'
            const rightDate = right.milestone.dueDate ? toDateInputValue(right.milestone.dueDate) : '9999-12-31'
            return leftDate.localeCompare(rightDate)
        })
        .slice(0, 3)

    return (
        <section aria-label="Next goal checkpoints" className={`flex h-[124px] min-h-0 flex-col overflow-hidden rounded-card border border-border bg-surface px-4 py-3.5 ${className}`}>
            <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-control bg-secondary-soft text-secondary">
                    <Target className="h-3.5 w-3.5" strokeWidth={1.8} />
                </span>
                <div className="min-w-0 flex-1">
                    <h2 className="text-sm font-semibold text-content">Next checkpoints</h2>
                    <p className="text-[10px] text-content-subtle">Keep your goals moving forward</p>
                </div>
                <Link to="/goals" className="text-[11px] font-semibold text-primary hover:underline">Goals</Link>
            </div>

            <div className="mt-3 min-h-0 flex-1 overflow-y-auto overscroll-contain">
            {checkpoints.length ? (
                <ul className="divide-y divide-border">
                    {checkpoints.map(({ goal, milestone }) => {
                        const dueDate = milestone.dueDate ? toDateInputValue(milestone.dueDate) : null
                        const overdue = dueDate && dueDate < today

                        return (
                            <li key={`${goal._id}-${milestone._id ?? milestone.id}`}>
                                <Link to={`/goals/${goal._id}`} className="group flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                                    <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${overdue ? 'bg-danger' : 'bg-primary'}`} />
                                    <span className="min-w-0 flex-1">
                                        <span className="block truncate text-xs font-semibold text-content group-hover:text-primary">
                                            {milestone.title}
                                        </span>
                                        <span className="mt-0.5 block truncate text-[10px] text-content-subtle">{goal.title}</span>
                                    </span>
                                    <span className={`shrink-0 text-[10px] ${overdue ? 'font-semibold text-danger' : 'text-content-subtle'}`}>
                                        {overdue ? 'Overdue' : dueDate ? toDateInputValue(dueDate) : 'No due date'}
                                    </span>
                                    <ArrowRight className="h-3 w-3 shrink-0 text-content-subtle transition group-hover:translate-x-0.5 group-hover:text-primary" />
                                </Link>
                            </li>
                        )
                    })}
                </ul>
            ) : (
                <div className="rounded-control bg-surface-raised px-3 py-2">
                    <p className="text-xs text-content-muted">No open checkpoints yet.</p>
                    <Link to="/goals" className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline">
                        Add a milestone <ArrowRight className="h-3 w-3" />
                    </Link>
                </div>
            )}
            </div>
        </section>
    )
}

export default UpcomingMilestones
