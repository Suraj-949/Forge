import Badge from '../ui/Badge'
import Checkbox from '../ui/Checkbox'
import { STATUS_LABELS, TASK_STATUSES } from '../../constants/taskMeta'
import { CATEGORY_LABELS } from '../../constants/taskMeta'
import { Link } from 'react-router-dom'
import { Pencil, Play, Trash2 } from 'lucide-react'

const TaskBoard = ({ tasks, onToggle, onStartFocus, onEdit, onDelete, canMutate = true }) => (
    <div className="grid gap-3 xl:grid-cols-3">
        {TASK_STATUSES.map((status) => {
            const columnTasks = tasks.filter((task) => task.status === status)

            return (
                <section key={status} className="min-w-0 overflow-hidden rounded-card border border-border bg-surface">
                    <header className="flex items-center justify-between border-b border-border bg-surface-raised px-3 py-2.5">
                        <h2 className="text-xs font-semibold text-content">{STATUS_LABELS[status]}</h2>
                        <span className="rounded-pill bg-surface-overlay px-2 py-0.5 text-[10px] tabular-nums text-content-muted">
                            {columnTasks.length}
                        </span>
                    </header>
                    <div className="max-h-[65vh] min-h-24 space-y-2 overflow-y-auto p-2">
                        {columnTasks.length === 0 ? (
                            <p className="px-2 py-6 text-center text-xs text-content-subtle">No tasks</p>
                        ) : columnTasks.map((task) => (
                            <article key={task.id} className="rounded-control border border-border bg-surface-raised p-2.5">
                                <div className="flex items-start gap-2">
                                    <Checkbox
                                        checked={status === 'completed'}
                                        onChange={() => onToggle(task.id)}
                                        aria-label={`Mark “${task.title}” as ${status === 'completed' ? 'incomplete' : 'complete'}`}
                                    />
                                    <Link to={`/tasks/${task.id}`} className={`min-w-0 flex-1 text-xs font-medium hover:underline ${status === 'completed' ? 'text-content-subtle line-through' : 'text-content'}`}>
                                        {task.title}
                                    </Link>
                                    {canMutate && (
                                        <div className="flex shrink-0 items-center">
                                            <button type="button" onClick={() => onEdit(task)} aria-label={`Edit “${task.title}”`} className="rounded-control p-1 text-content-subtle hover:bg-surface-overlay hover:text-content">
                                                <Pencil className="h-3 w-3" />
                                            </button>
                                            <button type="button" onClick={() => onDelete(task)} aria-label={`Delete “${task.title}”`} className="rounded-control p-1 text-content-subtle hover:bg-danger-soft hover:text-danger">
                                                <Trash2 className="h-3 w-3" />
                                            </button>
                                        </div>
                                    )}
                                </div>
                                <div className="mt-2 flex flex-wrap items-center gap-1.5 pl-6">
                                    <Badge variant={task.priority} square>{task.priority}</Badge>
                                    <span className="truncate text-[10px] text-content-subtle">{CATEGORY_LABELS[task.category] ?? task.category}</span>
                                    <span className="ml-auto text-[10px] text-content-muted">{task.due}</span>
                                </div>
                                {status !== 'completed' && onStartFocus && (
                                    <button type="button" onClick={() => onStartFocus(task.id)} className="ml-6 mt-2 inline-flex items-center gap-1 text-[10px] font-semibold text-primary hover:text-primary-hover">
                                        <Play className="h-2.5 w-2.5 fill-current" /> Start Focus
                                    </button>
                                )}
                            </article>
                        ))}
                    </div>
                </section>
            )
        })}
    </div>
)

export default TaskBoard
