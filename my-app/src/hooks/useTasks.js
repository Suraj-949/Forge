import { useCallback } from 'react'
import { useResource, errorMessage } from './useResource'
import * as tasksApi from '../services/tasks'
import { toViewTasks, toViewTask } from '../utils/taskAdapter'

const TASKS_UPDATED_EVENT = 'forge:tasks-updated'
const TASK_EVENT_FIELDS = ['status', 'deadline', 'completedAt', 'title', 'description', 'priority', 'category', 'subtasks']
const hasTaskEventData = (task) =>
    Boolean(
        task &&
        (task._id ?? task.id) &&
        typeof task.status === 'string' &&
        Object.prototype.hasOwnProperty.call(task, 'deadline') &&
        Object.prototype.hasOwnProperty.call(task, 'completedAt')
    )

const taskFieldValue = (task, field) => {
    const value = task?.[field]

    if (field === 'deadline' || field === 'completedAt') {
        return value ? new Date(value).getTime() : null
    }

    if (field === 'subtasks') {
        return JSON.stringify(value ?? [])
    }

    if (field === 'title' || field === 'description' || field === 'category') {
        return value ?? ''
    }

    return value ?? null
}

const changedTaskFields = (previousTask, task) => {
    if (!previousTask || !task) return null

    return TASK_EVENT_FIELDS.filter(
        (field) => taskFieldValue(previousTask, field) !== taskFieldValue(task, field)
    )
}

export const publishTaskMutation = ({ type, task, previousTask, nextTask } = {}) => {
    const completeMutation =
        (type === 'created' || type === 'deleted') &&
        hasTaskEventData(task) &&
        (nextTask == null || hasTaskEventData(nextTask))
    const completeUpdate =
        type === 'updated' &&
        hasTaskEventData(task) &&
        hasTaskEventData(previousTask) &&
        (nextTask == null || hasTaskEventData(nextTask))
    const detail = completeMutation || completeUpdate
        ? {
              type,
              task,
              previousTask,
              nextTask,
              changedFields: completeUpdate ? changedTaskFields(previousTask, task) : undefined,
          }
        : { type: 'unknown' }

    window.dispatchEvent(new CustomEvent(TASKS_UPDATED_EVENT, { detail }))
}

/*
 * Tasks, with the server doing the filtering.
 *
 * The client used to download the whole collection and narrow it in the browser, which
 * meant the first row could not render until every row had arrived. The query now carries
 * the filters, so the response is only what is on screen — and pagination is possible at
 * all, which it was not when the list was unbounded.
 */
export const useTasks = (query = {}, { enabled = true, fetchAll = false } = {}) => {
    // Serialised so a filter change retriggers the fetch while an unchanged filter set
    // does not — object identity would change on every render.
    const key = JSON.stringify(query)

    const loader = useCallback(
        async () => {
            const first = await tasksApi.list(query)
            if (!fetchAll) return { ...first, tasks: toViewTasks(first.tasks) }

            let rows = first.tasks ?? []
            const total = first.meta?.total ?? rows.length
            const firstPage = Number(query.page) || 1

            for (let page = firstPage + 1; rows.length < total; page += 1) {
                const next = await tasksApi.list({ ...query, page })
                const chunk = next.tasks ?? []
                if (!chunk.length) break
                rows = rows.concat(chunk)
            }

            return { ...first, tasks: toViewTasks(rows) }
        },
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [key, fetchAll]
    )

    const resource = useResource(loader, { enabled })

    return { ...resource, meta: resource.data?.meta ?? null }
}

export const useTask = (id) => {
    const loader = useCallback(
        async () => tasksApi.detail(id).then((data) => toViewTask(data.task)),
        [id]
    )

    return useResource(loader, { enabled: Boolean(id) })
}

export const useStreak = () => {
    const loader = useCallback(() => tasksApi.streak(), [])

    const resource = useResource(loader)

    return {
        ...resource,
        streak: resource.data?.streak ?? 0,
        longestStreak: resource.data?.longestStreak ?? 0,
    }
}

export const useStats = (params = {}) => {
    const key = JSON.stringify(params)

    const loader = useCallback(
        () => tasksApi.stats(params),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [key]
    )

    const resource = useResource(loader)

    // The controller answers `{ stats }`, so the counts live one level down. Reading
    // `data` directly made every figure on the dashboard render as "—".
    return { ...resource, stats: resource.data?.stats ?? null }
}

/*
 * Mutations.
 *
 * Each returns the fresh value so a caller can decide whether to update local state or
 * reload. Errors are not swallowed — they are re-thrown after the caller has had a chance
 * to show a message — because a mutation that fails silently is the defect this layer
 * exists to prevent.
 */
export const useTaskActions = () => {
    const create = useCallback(async (body) => {
        try {
            const result = await tasksApi.create(body)
            publishTaskMutation({ type: 'created', task: result?.task })
            return result
        } catch (error) {
            throw new Error(errorMessage(error, 'Could not create the task'), { cause: error })
        }
    }, [])

    const update = useCallback(async (id, body, previousTask) => {
        try {
            const result = await tasksApi.update(id, body)
            publishTaskMutation({
                type: 'updated',
                task: result?.task,
                previousTask,
                nextTask: result?.nextTask,
            })
            return result
        } catch (error) {
            throw new Error(errorMessage(error, 'Could not save the task'), { cause: error })
        }
    }, [])

    const remove = useCallback(async (id) => {
        try {
            const result = await tasksApi.remove(id)
            publishTaskMutation({ type: 'deleted', task: result?.task })
            return result
        } catch (error) {
            throw new Error(errorMessage(error, 'Could not delete the task'), { cause: error })
        }
    }, [])

    return { create, update, remove }
}
