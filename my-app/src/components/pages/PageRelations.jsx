import { useCallback } from 'react'
import { Link } from 'react-router-dom'
import { FileText, FolderKanban, ListTodo, Target } from 'lucide-react'
import LoadingRow from '../ui/LoadingRow'
import { errorMessage, useResource } from '../../hooks/useResource'
import * as pagesApi from '../../services/pages'

const PageRelations = ({ pageId, initialData }) => {
    const loader = useCallback(() => pagesApi.links(pageId), [pageId])
    const { data, isLoading, error, refetch } = useResource(loader, {
        enabled: Boolean(pageId && !initialData),
        initial: initialData,
    })
    const tasks = data?.tasks ?? []
    const projects = data?.projects ?? []
    const goals = data?.goals ?? []
    const hasLinks = tasks.length + projects.length + goals.length > 0

    return (
        <section className="rounded-card border border-border bg-surface px-3 py-3">
            <div className="flex items-center gap-2">
                <FileText className="h-3.5 w-3.5 text-content-subtle" strokeWidth={1.8} />
                <h2 className="label-xs text-content-subtle">Related work</h2>
            </div>
            {isLoading ? (
                <LoadingRow label="Loading linked items…" className="mt-2" />
            ) : error ? (
                <div className="mt-2 flex items-center justify-between gap-2 text-xs text-danger">
                    <span>{errorMessage(error, 'Could not load linked items.')}</span>
                    <button type="button" className="underline" onClick={refetch}>Retry</button>
                </div>
            ) : !hasLinks ? (
                <p className="mt-2 text-xs text-content-subtle">Link tasks, projects, or goals from their detail pages.</p>
            ) : (
                <ul className="mt-2 space-y-1.5">
                    {tasks.map((task) => (
                        <li key={`task-${task.id}`}>
                            <Link to={`/tasks/${task.id}`} className="flex items-center gap-2 truncate text-sm text-content-muted hover:text-content">
                                <ListTodo className="h-3.5 w-3.5 shrink-0" />
                                <span className="truncate">{task.title}</span>
                            </Link>
                        </li>
                    ))}
                    {projects.map((project) => (
                        <li key={`project-${project.id}`}>
                            <Link to={`/projects/${project.id}`} className="flex items-center gap-2 truncate text-sm text-content-muted hover:text-content">
                                <FolderKanban className="h-3.5 w-3.5 shrink-0" />
                                <span className="truncate">{project.title}</span>
                            </Link>
                        </li>
                    ))}
                    {goals.map((goal) => (
                        <li key={`goal-${goal.id}`}>
                            <Link to={`/goals/${goal.id}`} className="flex items-center gap-2 truncate text-sm text-content-muted hover:text-content">
                                <Target className="h-3.5 w-3.5 shrink-0" />
                                <span className="truncate">{goal.title}</span>
                            </Link>
                        </li>
                    ))}
                </ul>
            )}
        </section>
    )
}

export default PageRelations
