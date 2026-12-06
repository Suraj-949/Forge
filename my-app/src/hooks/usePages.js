import { useCallback } from 'react'
import { useResource } from './useResource'
import * as pagesApi from '../services/pages'

export const usePages = ({ archived = false, favorite = false } = {}) => {
    const loader = useCallback(
        () => pagesApi.list({ archived: archived ? 'true' : undefined, favorite: favorite ? 'true' : undefined }),
        [archived, favorite]
    )
    const resource = useResource(loader)
    return { ...resource, pages: resource.data?.pages ?? [] }
}

export const usePage = (id, { journalDate } = {}) => {
    const loader = useCallback(
        async () => {
            if (!journalDate) return pagesApi.detail(id)
            const existing = await pagesApi.journalEntry(journalDate)
            return existing.page ? existing : pagesApi.saveJournalEntry(journalDate, {})
        },
        [id, journalDate]
    )
    return useResource(loader, { enabled: Boolean(journalDate || id) })
}

export const usePageActions = () => {
    const create = useCallback((body) => pagesApi.create(body), [])
    const update = useCallback((id, body) => pagesApi.update(id, body), [])
    const archive = useCallback((id) => pagesApi.archive(id), [])
    const restore = useCallback((id) => pagesApi.restore(id), [])
    const duplicate = useCallback((id) => pagesApi.duplicate(id), [])
    const remove = useCallback((id) => pagesApi.remove(id), [])
    const templates = useCallback(() => pagesApi.templates(), [])
    const createTemplate = useCallback((body) => pagesApi.createTemplate(body), [])
    const createFromTemplate = useCallback((body) => pagesApi.createFromTemplate(body), [])

    return { create, update, archive, restore, duplicate, remove, templates, createTemplate, createFromTemplate }
}
