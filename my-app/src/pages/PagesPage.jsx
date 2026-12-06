import { useCallback, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
    ArchiveRestore, BookOpen, ChevronDown, ChevronRight, FilePlus2, FileText,
    FolderPlus, Heart, LoaderCircle, Search, Sparkles,
} from 'lucide-react'
import LoadingRow from '../components/ui/LoadingRow'
import Notice from '../components/ui/Notice'
import Button from '../components/ui/Button'
import Modal from '../components/ui/Modal'
import { errorMessage, useResource } from '../hooks/useResource'
import { usePages } from '../hooks/usePages'
import * as pagesApi from '../services/pages'
import { formatDateKey } from '../utils/dates'

const EMPTY_DOCUMENT = { type: 'doc', content: [{ type: 'paragraph' }] }

const PageTreeItem = ({ page, childrenByParent, depth, archived, onFavorite, onRestore, onChild, busyId }) => {
    const children = childrenByParent.get(page.id) ?? []

    return (
        <div>
            <div className="group flex items-center gap-1 rounded-control pr-1 hover:bg-surface-overlay" style={{ paddingLeft: `${8 + Math.min(depth, 8) * 14}px` }}>
                {children.length ? (
                    <span className="p-1 text-content-subtle"><ChevronDown className="h-3 w-3" /></span>
                ) : (
                    <span className="w-5" />
                )}
                <Link to={`/pages/${page.id}`} className="flex min-w-0 flex-1 items-center gap-2 py-2 text-sm text-content-muted hover:text-content">
                    <span className="shrink-0">{page.icon || <FileText className="h-3.5 w-3.5 text-content-subtle" />}</span>
                    <span className="truncate">{page.title}</span>
                </Link>
                {archived ? (
                    <button
                        type="button"
                        aria-label={`Restore ${page.title}`}
                        disabled={busyId === page.id}
                        onClick={() => onRestore(page)}
                        className="rounded-control p-1 text-content-subtle hover:bg-surface hover:text-content disabled:opacity-50"
                    >
                        {busyId === page.id ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <ArchiveRestore className="h-3.5 w-3.5" />}
                    </button>
                ) : (
                    <>
                        <button
                            type="button"
                            aria-label={`${page.isFavorite ? 'Remove from' : 'Add to'} favorites: ${page.title}`}
                            onClick={() => onFavorite(page)}
                            className={`rounded-control p-1 opacity-0 transition group-hover:opacity-100 ${page.isFavorite ? 'text-danger opacity-100' : 'text-content-subtle hover:text-content'}`}
                        >
                            <Heart className="h-3.5 w-3.5" fill={page.isFavorite ? 'currentColor' : 'none'} />
                        </button>
                        <button
                            type="button"
                            aria-label={`Add a subpage to ${page.title}`}
                            disabled={busyId === page.id}
                            onClick={() => onChild(page)}
                            className="rounded-control p-1 text-content-subtle opacity-0 hover:bg-surface hover:text-content group-hover:opacity-100 disabled:opacity-50"
                        >
                            <FolderPlus className="h-3.5 w-3.5" />
                        </button>
                    </>
                )}
            </div>
            {children.map((child) => (
                <PageTreeItem
                    key={child.id}
                    page={child}
                    childrenByParent={childrenByParent}
                    depth={depth + 1}
                    archived={archived}
                    onFavorite={onFavorite}
                    onRestore={onRestore}
                    onChild={onChild}
                    busyId={busyId}
                />
            ))}
        </div>
    )
}

const PagesPage = () => {
    const navigate = useNavigate()
    const [view, setView] = useState('all')
    const [query, setQuery] = useState('')
    const [submittedQuery, setSubmittedQuery] = useState('')
    const [templatesOpen, setTemplatesOpen] = useState(false)
    const [busyId, setBusyId] = useState(null)
    const [notice, setNotice] = useState(null)
    const archived = view === 'archived'
    const favorite = view === 'favorites'
    const { pages, isLoading, error, refetch, setData } = usePages({ archived, favorite })
    const templatesLoader = useCallback(() => pagesApi.templates(), [])
    const templatesResource = useResource(templatesLoader, { enabled: templatesOpen })
    const searchLoader = useCallback(async () => ({
        ...(await pagesApi.search(submittedQuery)),
        searchQuery: submittedQuery,
    }), [submittedQuery])
    const searchResource = useResource(searchLoader, {
        enabled: submittedQuery.length >= 2 && !archived,
    })
    const templates = templatesResource.data?.templates ?? []
    const remoteSearch = submittedQuery.length >= 2 && !archived
    const searchReady = searchResource.data?.searchQuery === submittedQuery
    const remoteSearchIds = useMemo(
        () => new Set((searchResource.data?.pages ?? []).map((page) => page.id)),
        [searchResource.data]
    )
    const visiblePages = useMemo(() => {
        const search = query.trim().toLocaleLowerCase()
        if (remoteSearch) {
            if (searchResource.isLoading || !searchReady || searchResource.error) return []
            return pages.filter((page) => remoteSearchIds.has(page.id))
        }
        return search ? pages.filter((page) => page.title.toLocaleLowerCase().includes(search)) : pages
    }, [pages, query, remoteSearch, remoteSearchIds, searchReady, searchResource.error, searchResource.isLoading])
    const pageIds = useMemo(() => new Set(visiblePages.map((page) => page.id)), [visiblePages])
    const childrenByParent = useMemo(() => {
        const map = new Map()
        for (const page of visiblePages) {
            if (!page.parentId || !pageIds.has(page.parentId)) continue
            const siblings = map.get(page.parentId) ?? []
            siblings.push(page)
            map.set(page.parentId, siblings)
        }
        return map
    }, [visiblePages, pageIds])
    const roots = visiblePages.filter((page) => !page.parentId || !pageIds.has(page.parentId))

    const showError = (requestError, fallback) => {
        setNotice({ tone: 'danger', title: fallback, body: errorMessage(requestError, 'Please try again.') })
    }

    const createBlankPage = async (parentId = null) => {
        setBusyId(parentId || 'new')
        setNotice(null)
        try {
            const result = await pagesApi.create({ title: 'Untitled', content: EMPTY_DOCUMENT, parentId })
            if (result?.page?.id) navigate(`/pages/${result.page.id}`)
            else throw new Error('The server did not return the created page.')
        } catch (requestError) {
            showError(requestError, 'Could not create the page')
        } finally {
            setBusyId(null)
        }
    }

    const createFromTemplate = async (templateId) => {
        setBusyId(templateId)
        setNotice(null)
        try {
            const result = await pagesApi.createFromTemplate({ templateId })
            if (result?.page?.id) navigate(`/pages/${result.page.id}`)
            else throw new Error('The server did not return the created page.')
        } catch (requestError) {
            showError(requestError, 'Could not create a page from this template')
        } finally {
            setBusyId(null)
        }
    }

    const toggleFavorite = async (page) => {
        try {
            const result = await pagesApi.update(page.id, { isFavorite: !page.isFavorite })
            setData((current) => ({
                ...current,
                pages: (current?.pages ?? []).map((item) => item.id === page.id ? result.page : item),
            }))
        } catch (requestError) {
            showError(requestError, 'Could not update favorites')
        }
    }

    const restorePage = async (page) => {
        setBusyId(page.id)
        try {
            await pagesApi.restore(page.id)
            await refetch()
        } catch (requestError) {
            showError(requestError, 'Could not restore the page')
        } finally {
            setBusyId(null)
        }
    }

    return (
        <div className="mx-auto max-w-6xl">
            <div className="mb-4 flex flex-wrap items-center gap-2">
                <div>
                    <h1 className="text-xl font-semibold tracking-tight text-content">Pages</h1>
                    <p className="mt-1 text-sm text-content-subtle">A home for notes, plans, and the details behind your work.</p>
                </div>
                <div className="ml-auto flex gap-2">
                    <Link to={`/journal/${formatDateKey(new Date())}`} className="inline-flex h-8 items-center gap-1.5 rounded-control border border-border px-3 text-xs font-semibold text-content-muted hover:bg-surface-overlay hover:text-content">
                        <BookOpen className="h-3.5 w-3.5" /> Today’s journal
                    </Link>
                    <Button variant="primary" onClick={() => void createBlankPage()} disabled={busyId !== null}>
                        {busyId === 'new' ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <FilePlus2 className="h-3.5 w-3.5" />}
                        New page
                    </Button>
                </div>
            </div>

            {notice && (
                <div className="mb-3">
                    <Notice tone={notice.tone} title={notice.title} onDismiss={() => setNotice(null)}>{notice.body}</Notice>
                </div>
            )}

            <div className="grid gap-3 lg:grid-cols-[250px_minmax(0,1fr)]">
                <aside className="rounded-card border border-border bg-surface p-3">
                    <button
                        type="button"
                        onClick={() => setTemplatesOpen(true)}
                        className="mb-3 flex w-full items-center gap-2 rounded-control border border-border px-2.5 py-2 text-left text-xs font-semibold text-content-muted hover:bg-surface-overlay hover:text-content"
                    >
                        <Sparkles className="h-3.5 w-3.5" /> Browse templates <ChevronRight className="ml-auto h-3.5 w-3.5" />
                    </button>

                    <div className="mb-2 flex gap-1 border-b border-border pb-2">
                        {[
                            ['all', 'All pages'],
                            ['favorites', 'Favorites'],
                            ['archived', 'Archived'],
                        ].map(([key, label]) => (
                            <button
                                key={key}
                                type="button"
                                aria-pressed={view === key}
                                onClick={() => setView(key)}
                                className={`rounded-control px-2 py-1 text-[11px] font-semibold ${view === key ? 'bg-surface-overlay text-content' : 'text-content-subtle hover:text-content'}`}
                            >
                                {label}
                            </button>
                        ))}
                    </div>

                    <form
                        className="mb-2 flex items-center gap-2 rounded-control border border-border bg-surface-input px-2 py-1.5"
                        onSubmit={(event) => {
                            event.preventDefault()
                            searchResource.clearError()
                            setSubmittedQuery(query.trim().length >= 2 ? query.trim() : '')
                        }}
                    >
                        <Search className="h-3.5 w-3.5 text-content-subtle" />
                        <input
                            value={query}
                            onChange={(event) => setQuery(event.target.value)}
                            placeholder="Find a page"
                            aria-label="Search pages"
                            className="min-w-0 flex-1 bg-transparent text-xs text-content outline-none"
                        />
                        {remoteSearch && (searchResource.isLoading || !searchReady) ? (
                            <LoaderCircle className="h-3.5 w-3.5 animate-spin text-content-subtle" />
                        ) : (
                            <button type="submit" className="text-[11px] font-semibold text-content-subtle hover:text-content">Find</button>
                        )}
                    </form>

                    {remoteSearch && searchResource.error ? (
                        <div className="space-y-2 py-3 text-xs text-danger">
                            <p>{errorMessage(searchResource.error, 'Could not search pages.')}</p>
                            <button type="button" className="underline" onClick={searchResource.refetch}>Retry</button>
                        </div>
                    ) : isLoading || (remoteSearch && (searchResource.isLoading || !searchReady)) ? (
                        <LoadingRow label="Loading pages…" />
                    ) : error ? (
                        <div className="space-y-2 py-3 text-xs text-danger">
                            <p>{errorMessage(error, 'Could not load pages.')}</p>
                            <button type="button" className="underline" onClick={refetch}>Retry</button>
                        </div>
                    ) : roots.length === 0 ? (
                        <p className="px-1 py-5 text-center text-xs text-content-subtle">
                            {remoteSearch
                                ? 'No matching pages found.'
                                : query.trim()
                                  ? 'No page titles match your search.'
                                  : view === 'favorites'
                                    ? 'No favorite pages yet.'
                                    : archived
                                      ? 'No archived pages.'
                                      : 'Your pages will appear here.'}
                        </p>
                    ) : (
                        <div className="max-h-[65vh] overflow-y-auto">
                            {roots.map((page) => (
                                <PageTreeItem
                                    key={page.id}
                                    page={page}
                                    childrenByParent={childrenByParent}
                                    depth={0}
                                    archived={archived}
                                    onFavorite={toggleFavorite}
                                    onRestore={restorePage}
                                    onChild={(item) => void createBlankPage(item.id)}
                                    busyId={busyId}
                                />
                            ))}
                        </div>
                    )}
                </aside>

                <section className="flex min-h-[420px] flex-col items-center justify-center rounded-card border border-border bg-surface px-6 py-10 text-center">
                    <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-surface-raised text-content-muted">
                        <FileText className="h-5 w-5" />
                    </div>
                    <h2 className="text-base font-semibold text-content">Your workspace, in one place</h2>
                    <p className="mt-1 max-w-md text-sm text-content-subtle">Choose a page from the list, start with a blank page, or use a template to get going.</p>
                    <div className="mt-4 flex gap-2">
                        <Button variant="primary" onClick={() => void createBlankPage()} disabled={busyId !== null}>
                            <FilePlus2 className="h-3.5 w-3.5" /> Create a page
                        </Button>
                        <Button onClick={() => setTemplatesOpen(true)}>
                            <Sparkles className="h-3.5 w-3.5" /> Choose a template
                        </Button>
                    </div>
                </section>
            </div>

            <Modal open={templatesOpen} onClose={() => setTemplatesOpen(false)} labelledBy="templates-title" width="lg">
                <div className="flex items-center justify-between border-b border-border px-4 py-3">
                    <div>
                        <h2 id="templates-title" className="font-semibold text-content">Page templates</h2>
                        <p className="mt-0.5 text-xs text-content-subtle">Start with a useful structure, then make it yours.</p>
                    </div>
                    <button type="button" aria-label="Close templates" onClick={() => setTemplatesOpen(false)} className="rounded-control p-1 text-content-subtle hover:bg-surface-overlay">×</button>
                </div>
                <div className="grid gap-2 p-4 sm:grid-cols-2">
                    {templatesResource.isLoading ? (
                        <LoadingRow label="Loading templates…" className="sm:col-span-2" />
                    ) : templatesResource.error ? (
                        <div className="space-y-2 text-sm text-danger sm:col-span-2">
                            <p>{errorMessage(templatesResource.error, 'Could not load templates.')}</p>
                            <button type="button" className="underline" onClick={templatesResource.refetch}>Retry</button>
                        </div>
                    ) : templates.map((template) => (
                        <button
                            type="button"
                            key={template.id}
                            disabled={busyId !== null}
                            onClick={() => void createFromTemplate(template.id)}
                            className="rounded-card border border-border bg-surface-raised p-3 text-left transition hover:border-border-strong hover:bg-surface-overlay disabled:opacity-50"
                        >
                            <span className="flex items-center gap-2 text-sm font-semibold text-content">
                                {template.icon || <FileText className="h-4 w-4 text-content-subtle" />}
                                {template.title}
                                {busyId === template.id && <LoaderCircle className="ml-auto h-3.5 w-3.5 animate-spin" />}
                            </span>
                            <span className="mt-1 block text-xs text-content-subtle">{template.description || 'A template you saved.'}</span>
                        </button>
                    ))}
                </div>
            </Modal>
        </div>
    )
}

export default PagesPage
