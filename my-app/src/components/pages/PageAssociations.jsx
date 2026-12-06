import { useCallback, useState } from 'react'
import { FileText, Link2, LoaderCircle, Unlink } from 'lucide-react'
import { Link } from 'react-router-dom'
import Notice from '../ui/Notice'
import { errorMessage, useResource } from '../../hooks/useResource'
import * as pagesApi from '../../services/pages'

const PageAssociations = ({ entityType, entityId }) => {
    const [selectedPage, setSelectedPage] = useState('')
    const [pendingPage, setPendingPage] = useState(null)
    const [notice, setNotice] = useState(null)
    const loader = useCallback(
        () => pagesApi.pagesForEntity(entityType, entityId),
        [entityType, entityId]
    )
    const { data, isLoading, error, refetch, setData } = useResource(loader, {
        enabled: Boolean(entityType && entityId),
    })
    const pages = data?.pages ?? []

    const toggleLink = async (page) => {
        setPendingPage(page.id)
        setNotice(null)
        try {
            if (page.linked) await pagesApi.removeLink(page.id, entityType, entityId)
            else await pagesApi.addLink(page.id, entityType, entityId)
            setData((current) => ({
                ...current,
                pages: (current?.pages ?? []).map((item) =>
                    item.id === page.id ? { ...item, linked: !page.linked } : item
                ),
            }))
        } catch (requestError) {
            setNotice(errorMessage(requestError, 'Could not update this page link.'))
        } finally {
            setPendingPage(null)
        }
    }

    return (
        <section className="rounded-card border border-border bg-surface px-3 py-3">
            <div className="flex items-center gap-2">
                <FileText className="h-3.5 w-3.5 text-content-subtle" strokeWidth={1.8} />
                <h2 className="label-xs text-content-subtle">Related pages</h2>
            </div>

            {notice && (
                <div className="mt-2">
                    <Notice tone="danger">{notice}</Notice>
                </div>
            )}

            {error ? (
                <div className="mt-2 flex items-center justify-between gap-2 text-xs text-danger">
                    <span>{errorMessage(error, 'Could not load related pages.')}</span>
                    <button type="button" className="underline" onClick={refetch}>Retry</button>
                </div>
            ) : isLoading ? (
                <p className="mt-2 text-xs text-content-subtle">Loading pages…</p>
            ) : (
                <>
                    {pages.some((page) => page.linked) ? (
                        <ul className="mt-2 space-y-1">
                            {pages.filter((page) => page.linked).map((page) => (
                                <li key={page.id} className="flex items-center gap-2 text-sm">
                                    <Link to={`/pages/${page.id}`} className="min-w-0 flex-1 truncate text-primary hover:underline">
                                        {page.icon ? `${page.icon} ` : ''}{page.title}
                                    </Link>
                                    <button
                                        type="button"
                                        aria-label={`Unlink ${page.title}`}
                                        disabled={pendingPage === page.id}
                                        onClick={() => toggleLink(page)}
                                        className="rounded-control p-1 text-content-subtle hover:bg-surface-overlay hover:text-content disabled:opacity-50"
                                    >
                                        {pendingPage === page.id
                                            ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                                            : <Unlink className="h-3.5 w-3.5" />}
                                    </button>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <p className="mt-2 text-xs text-content-subtle">No pages linked yet.</p>
                    )}

                    {pages.some((page) => !page.linked) && (
                        <div className="mt-3 flex gap-1.5">
                            <select
                                aria-label="Select a page to link"
                                value={selectedPage}
                                onChange={(event) => setSelectedPage(event.target.value)}
                                className="min-w-0 flex-1 rounded-control border border-border bg-surface-input px-2 py-1.5 text-xs text-content"
                            >
                                <option value="">Link a page…</option>
                                {pages.filter((page) => !page.linked).map((page) => (
                                    <option key={page.id} value={page.id}>{page.title}</option>
                                ))}
                            </select>
                            <button
                                type="button"
                                disabled={!selectedPage || pendingPage !== null}
                                onClick={() => {
                                    const page = pages.find((item) => item.id === selectedPage)
                                    if (page) void toggleLink(page)
                                }}
                                aria-label="Link selected page"
                                className="rounded-control border border-border px-2 text-content-muted hover:bg-surface-overlay disabled:opacity-50"
                            >
                                <Link2 className="h-3.5 w-3.5" />
                            </button>
                        </div>
                    )}
                    {pages.length === 0 && (
                        <Link to="/pages" className="mt-2 inline-block text-xs text-primary hover:underline">
                            Create a page to link
                        </Link>
                    )}
                </>
            )}
        </section>
    )
}

export default PageAssociations
