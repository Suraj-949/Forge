import { del, get, patch, post, put } from './http'

export const list = (params) => get('/pages', params)

export const search = (query) => get('/pages/search', { q: query })

export const create = (body) => post('/pages', body)

export const detail = (id) => get(`/pages/${id}`)

export const update = (id, body) => patch(`/pages/${id}`, body)

export const archive = (id) => post(`/pages/${id}/archive`)

export const restore = (id) => post(`/pages/${id}/restore`)

export const duplicate = (id) => post(`/pages/${id}/duplicate`)

export const remove = (id) => del(`/pages/${id}`)

export const templates = () => get('/pages/templates')

export const createTemplate = (body) => post('/pages/templates', body)

export const createFromTemplate = (body) => post('/pages/from-template', body)

export const journalEntry = (date) => get(`/pages/journal/${date}`)

export const saveJournalEntry = (date, body) => put(`/pages/journal/${date}`, body)

export const links = (id) => get(`/pages/${id}/links`)

export const addLink = (id, entityType, entityId) =>
    post(`/pages/${id}/links`, { entityType, entityId })

export const removeLink = (id, entityType, entityId) =>
    del(`/pages/${id}/links/${entityType}/${entityId}`)

export const pagesForEntity = (entityType, entityId) =>
    get(`/pages/linked/${entityType}/${entityId}`)
