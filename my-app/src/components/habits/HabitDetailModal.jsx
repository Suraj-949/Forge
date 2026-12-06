import Modal from '../ui/Modal'
import { CheckCircle2, Circle, X } from 'lucide-react'

const HabitDetailModal = ({ open, habit, onClose }) => {
    const subtasks = (habit?.subtasks ?? []).map((item) =>
        typeof item === 'string' ? { title: item, completed: false } : item
    )

    if (!habit) return null

    return (
        <Modal open={open} onClose={onClose} labelledBy="habit-detail-title">
            <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
                <h2 id="habit-detail-title" className="truncate text-sm font-semibold text-content">
                    {habit.title}
                </h2>
                <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close habit subtasks"
                    className="rounded-control p-1 text-content-subtle transition hover:bg-surface-overlay hover:text-content"
                >
                    <X className="h-4 w-4" strokeWidth={1.8} />
                </button>
            </div>

            <div className="p-4">
                <h3 className="label-xs text-content-subtle">Subtasks</h3>
                {subtasks.length === 0 ? (
                    <p className="mt-2 text-xs text-content-subtle">No subtasks added.</p>
                ) : (
                    <ul className="mt-2 divide-y divide-border rounded-control border border-border">
                        {subtasks.map((item, index) => {
                            const Icon = item.completed ? CheckCircle2 : Circle

                            return (
                                <li key={`${item.title}-${index}`} className="flex items-center gap-2 px-3 py-2 text-xs">
                                    <Icon
                                        className={`h-3.5 w-3.5 shrink-0 ${
                                            item.completed ? 'text-secondary' : 'text-content-subtle'
                                        }`}
                                        aria-hidden="true"
                                    />
                                    <span className={item.completed ? 'text-content-subtle line-through' : 'text-content'}>
                                        {item.title}
                                    </span>
                                    <span className="sr-only">
                                        {item.completed ? 'Completed' : 'Not completed'}
                                    </span>
                                </li>
                            )
                        })}
                    </ul>
                )}
            </div>
        </Modal>
    )
}

export default HabitDetailModal
