import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { EditorContent, useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Link from '@tiptap/extension-link'
import TaskList from '@tiptap/extension-task-list'
import TaskItem from '@tiptap/extension-task-item'
import {
    Archive, ArchiveRestore, Bold, Check, ChevronLeft, Code2, Copy,
    Heading2, Italic, Link2, List, ListChecks, ListOrdered, LoaderCircle, Quote,
    RotateCcw, Save, Trash2, Underline,
} from 'lucide-react'
import { Link as RouterLink, useNavigate } from 'react-router-dom'
import { usePage, usePageActions } from '../../hooks/usePages'
import { errorMessage } from '../../hooks/useResource'
import * as pagesApi from '../../services/pages'
import Button from '../ui/Button'
import ConfirmDialog from '../ui/ConfirmDialog'
import EmptyState from '../ui/EmptyState'
import LoadingRow from '../ui/LoadingRow'
import Notice from '../ui/Notice'
import PageRelations from './PageRelations'

const EMPTY_DOCUMENT = { type: 'doc', content: [{ type: 'paragraph' }] }

const PageEditor = ({ pageId, journalDate }) => {
    const navigate = useNavigate()
    const resource = usePage(pageId, { journalDate })
    const page = resource.data?.page
    const matchesRoute = journalDate
        ? page?.pageType === 'journal' && String(page.journalDate).slice(0, 10) === journalDate
        : page?.id === pageId

    if (resource.isLoading || (!resource.error && !matchesRoute)) {
        return <LoadingRow label={journalDate ? 'Opening your journal…' : 'Opening page…'} />
    }

    if (!page || !matchesRoute) {
        return (
            <EmptyState
                title="Page not found"
                body={errorMessage(resource.error, 'This page may have been deleted or is not available.')}
                actionLabel="Back to Pages"
                onAction={() => navigate('/pages')}
            />
        )
    }

    return (
        <LoadedPageEditor
            key={`${page.id}:${journalDate ?? 'page'}`}
            page={page}
            journalDate={journalDate}
            setResourceData={resource.setData}
        />
    )
}

const LoadedPageEditor = ({ page, journalDate, setResourceData }) => {
    const navigate = useNavigate()
    const { update, archive, restore, duplicate: duplicatePage, remove, createTemplate } = usePageActions()
    const isJournal = Boolean(journalDate)
    const [title, setTitle] = useState(page.title)
    const [icon, setIcon] = useState(page.icon ?? '')
    const [saveState, setSaveState] = useState('saved')
    const [notice, setNotice] = useState(null)
    const [confirmDelete, setConfirmDelete] = useState(false)
    const [confirmArchive, setConfirmArchive] = useState(false)
    const [busyAction, setBusyAction] = useState(false)
    const titleRef = useRef(title)
    const iconRef = useRef(icon)
    const editorRef = useRef(null)
    const saveTimerRef = useRef(null)
    const pendingSnapshotRef = useRef(null)
    const failedSnapshotRef = useRef(null)
    const saveQueueRef = useRef(Promise.resolve())
    const saveVersionRef = useRef(0)
    const latestVersionRef = useRef(0)
    const persistRef = useRef(null)
    const scheduleRef = useRef(null)

    const extensions = useMemo(() => [
        StarterKit.configure({ link: false }),
        Link.configure({ openOnClick: false, autolink: true }),
        TaskList,
        TaskItem.configure({ nested: true }),
    ], [])
    const currentTitle = () => titleRef.current.trim() || 'Untitled'

    const persist = useCallback((snapshot) => {
        const version = ++saveVersionRef.current
        latestVersionRef.current = version
        setSaveState('saving')
        failedSnapshotRef.current = null

        saveQueueRef.current = saveQueueRef.current
            .catch(() => undefined)
            .then(async () => {
                try {
                    const result = isJournal
                        ? await pagesApi.saveJournalEntry(journalDate, snapshot)
                        : await update(page.id, snapshot)
                    if (latestVersionRef.current === version) {
                        setResourceData((current) => ({
                            ...current,
                            page: {
                                ...current?.page,
                                ...result.page,
                                taskLinks: current?.page?.taskLinks ?? [],
                                projectLinks: current?.page?.projectLinks ?? [],
                                goalLinks: current?.page?.goalLinks ?? [],
                            },
                        }))
                        setSaveState('saved')
                    }
                    return true
                } catch (error) {
                    if (latestVersionRef.current === version) {
                        failedSnapshotRef.current = snapshot
                        setSaveState('error')
                        setNotice({
                            tone: 'danger',
                            title: 'Autosave failed',
                            body: errorMessage(error, 'Your changes are still on this device. Retry the save.'),
                        })
                    }
                    return false
                }
            })

        return saveQueueRef.current
    }, [isJournal, journalDate, page.id, setResourceData, update])

    const scheduleSave = useCallback((snapshot) => {
        pendingSnapshotRef.current = snapshot
        latestVersionRef.current += 1
        setSaveState('unsaved')
        window.clearTimeout(saveTimerRef.current)
        saveTimerRef.current = window.setTimeout(() => {
            const latest = pendingSnapshotRef.current
            pendingSnapshotRef.current = null
            if (latest) void persist(latest)
        }, 700)
    }, [persist])

    useEffect(() => {
        persistRef.current = persist
        scheduleRef.current = scheduleSave
    }, [persist, scheduleSave])

    const editor = useEditor({
        extensions,
        content: page.content ?? EMPTY_DOCUMENT,
        editable: !page.isArchived,
        immediatelyRender: false,
        onUpdate: ({ editor: currentEditor }) => {
            editorRef.current = currentEditor
            scheduleRef.current?.({
                title: currentTitle(),
                icon: iconRef.current || null,
                content: currentEditor.getJSON(),
            })
        },
    })

    useEffect(() => {
        editorRef.current = editor
    }, [editor])

    useEffect(() => {
        editor?.setEditable(!page.isArchived)
    }, [editor, page.isArchived])

    useEffect(() => () => {
        window.clearTimeout(saveTimerRef.current)
        const pending = pendingSnapshotRef.current
        pendingSnapshotRef.current = null
        if (pending) void persistRef.current?.(pending)
    }, [])

    const flushSave = useCallback(() => {
        window.clearTimeout(saveTimerRef.current)
        const snapshot = pendingSnapshotRef.current ?? failedSnapshotRef.current
        pendingSnapshotRef.current = null
        if (snapshot) return persist(snapshot)
        return saveQueueRef.current
    }, [persist])

    const updateTitle = (value) => {
        titleRef.current = value
        setTitle(value)
        scheduleSave({
            title: value.trim() || 'Untitled',
            icon: iconRef.current || null,
            content: editorRef.current?.getJSON() ?? page.content ?? EMPTY_DOCUMENT,
        })
    }

    const updateIcon = (value) => {
        iconRef.current = value
        setIcon(value)
        scheduleSave({
            title: currentTitle(),
            icon: value || null,
            content: editorRef.current?.getJSON() ?? page.content ?? EMPTY_DOCUMENT,
        })
    }

    const runAction = async (action, successMessage, leavePage = false) => {
        setBusyAction(true)
        setNotice(null)
        try {
            const saved = await flushSave()
            if (saved === false) return null
            const result = await action()
            if (successMessage) setNotice({ tone: 'info', title: successMessage })
            if (leavePage) navigate('/pages')
            return result
        } catch (error) {
            setNotice({
                tone: 'danger',
                title: 'Could not complete that action',
                body: errorMessage(error, 'Please try again.'),
            })
            return null
        } finally {
            setBusyAction(false)
        }
    }

    const duplicate = async () => {
        const result = await runAction(() => duplicatePage(page.id))
        if (result?.page?.id) navigate(`/pages/${result.page.id}`)
    }

    const saveAsTemplate = async () => {
        const result = await runAction(() => createTemplate({
            title: currentTitle(),
            icon: iconRef.current || null,
            content: editorRef.current?.getJSON() ?? page.content ?? EMPTY_DOCUMENT,
        }), 'Template saved')
        if (result?.template) setNotice({ tone: 'info', title: 'Template saved' })
    }

    const deletePage = () => runAction(() => remove(page.id), null, true)

    const toggleArchive = async () => {
        const isArchived = page.isArchived
        const result = await runAction(
            () => (isArchived ? restore(page.id) : archive(page.id)),
            isArchived ? 'Page restored' : 'Page archived',
            !isArchived
        )
        if (isArchived && result?.page) setResourceData({ page: result.page })
    }

    const setLink = () => {
        const href = window.prompt('Enter a URL')
        if (!href || !editor) return
        editor.chain().focus().extendMarkRange('link').setLink({ href }).run()
    }

    const runFormat = (command) => {
        if (editor) command(editor.chain().focus()).run()
    }

    const toolbar = [
        { label: 'Bold', icon: Bold, active: editor?.isActive('bold'), run: (chain) => chain.toggleBold() },
        { label: 'Italic', icon: Italic, active: editor?.isActive('italic'), run: (chain) => chain.toggleItalic() },
        { label: 'Underline', icon: Underline, active: editor?.isActive('underline'), run: (chain) => chain.toggleUnderline() },
        { label: 'Heading', icon: Heading2, active: editor?.isActive('heading', { level: 2 }), run: (chain) => chain.toggleHeading({ level: 2 }) },
        { label: 'Bulleted list', icon: List, active: editor?.isActive('bulletList'), run: (chain) => chain.toggleBulletList() },
        { label: 'Numbered list', icon: ListOrdered, active: editor?.isActive('orderedList'), run: (chain) => chain.toggleOrderedList() },
        { label: 'Checklist', icon: ListChecks, active: editor?.isActive('taskList'), run: (chain) => chain.toggleTaskList() },
        { label: 'Quote', icon: Quote, active: editor?.isActive('blockquote'), run: (chain) => chain.toggleBlockquote() },
        { label: 'Code block', icon: Code2, active: editor?.isActive('codeBlock'), run: (chain) => chain.toggleCodeBlock() },
    ]

    return (
        <div className="mx-auto max-w-5xl">
            <div className="mb-3 flex flex-wrap items-center gap-2">
                <RouterLink to={isJournal ? '/journal' : '/pages'} className="inline-flex items-center gap-1 text-xs font-semibold text-content-muted hover:text-content">
                    <ChevronLeft className="h-3.5 w-3.5" />
                    {isJournal ? 'Journal' : 'All pages'}
                </RouterLink>
                <span className="ml-auto flex items-center gap-1.5 text-xs text-content-subtle" role="status" aria-live="polite">
                    {saveState === 'saving' && <><LoaderCircle className="h-3 w-3 animate-spin" /> Saving…</>}
                    {saveState === 'unsaved' && <>Unsaved changes</>}
                    {saveState === 'saved' && <><Check className="h-3 w-3" /> Saved</>}
                    {saveState === 'error' && (
                        <button type="button" className="inline-flex items-center gap-1 text-danger hover:underline" onClick={() => void flushSave()}>
                            <RotateCcw className="h-3 w-3" /> Retry save
                        </button>
                    )}
                </span>
            </div>

            {notice && (
                <div className="mb-3">
                    <Notice tone={notice.tone} title={notice.title} onDismiss={() => setNotice(null)}>
                        {notice.body}
                    </Notice>
                </div>
            )}

            {page.isArchived && (
                <div className="mb-3">
                    <Notice tone="warn" title="This page is archived">Restore it to return it to your Pages workspace.</Notice>
                </div>
            )}

            <section className="rounded-card border border-border bg-surface px-4 py-4 sm:px-8 sm:py-7">
                <div className="mb-4 flex flex-wrap items-center gap-2">
                    <input
                        aria-label="Page icon"
                        value={icon}
                        onChange={(event) => updateIcon(event.target.value.slice(0, 8))}
                        placeholder="📄"
                        disabled={page.isArchived}
                        className="w-10 rounded-control bg-transparent text-center text-xl outline-none"
                    />
                    <span className="text-xs text-content-subtle">
                        {isJournal ? `Journal · ${journalDate}` : page.pageType === 'template' ? 'Template' : 'Page'}
                    </span>
                    <div className="ml-auto flex flex-wrap items-center gap-1">
                        {!isJournal && (
                            <>
                                <Button size="xs" onClick={saveAsTemplate} disabled={busyAction}>
                                    <Save className="h-3.5 w-3.5" /> Save as template
                                </Button>
                                <Button size="xs" onClick={duplicate} disabled={busyAction}>
                                    <Copy className="h-3.5 w-3.5" /> Duplicate
                                </Button>
                                <Button size="xs" onClick={() => setConfirmArchive(true)} disabled={busyAction}>
                                    {page.isArchived
                                        ? <><ArchiveRestore className="h-3.5 w-3.5" /> Restore</>
                                        : <><Archive className="h-3.5 w-3.5" /> Archive</>}
                                </Button>
                                <Button size="xs" variant="ghost" onClick={() => setConfirmDelete(true)} disabled={busyAction} aria-label="Delete page">
                                    <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                            </>
                        )}
                    </div>
                </div>

                <input
                    value={title}
                    onChange={(event) => updateTitle(event.target.value)}
                    onBlur={() => {
                        if (!titleRef.current.trim()) updateTitle('Untitled')
                    }}
                    aria-label="Page title"
                    maxLength={200}
                    placeholder="Untitled"
                    disabled={page.isArchived}
                    className="mb-5 w-full bg-transparent text-3xl font-semibold tracking-tight text-content outline-none placeholder:text-content-subtle sm:text-4xl"
                />

                <div className="mb-3 flex flex-wrap gap-1 border-y border-border py-2">
                    {toolbar.map(({ label, icon: Icon, active, run }) => (
                        <button
                            key={label}
                            type="button"
                            aria-label={label}
                            aria-pressed={Boolean(active)}
                            disabled={!editor || page.isArchived}
                            onClick={() => runFormat(run)}
                            className={`rounded-control p-1.5 transition hover:bg-surface-overlay disabled:opacity-40 ${active ? 'bg-surface-overlay text-content' : 'text-content-muted'}`}
                        >
                            <Icon className="h-4 w-4" strokeWidth={1.8} />
                        </button>
                    ))}
                    <button
                        type="button"
                        aria-label="Insert link"
                        disabled={!editor || page.isArchived}
                        onClick={setLink}
                        className="rounded-control p-1.5 text-content-muted hover:bg-surface-overlay disabled:opacity-40"
                    >
                        <Link2 className="h-4 w-4" strokeWidth={1.8} />
                    </button>
                </div>

                <div className={`page-editor-content min-h-72 ${page.isArchived ? 'opacity-70' : ''}`}>
                    <EditorContent editor={editor} />
                </div>
            </section>

            {!isJournal && page.pageType === 'page' && (
                <div className="mt-3">
                    <PageRelations
                        pageId={page.id}
                        initialData={{
                            tasks: (page.taskLinks ?? []).map((link) => link.task),
                            projects: (page.projectLinks ?? []).map((link) => link.project),
                            goals: (page.goalLinks ?? []).map((link) => link.goal),
                        }}
                    />
                </div>
            )}

            <ConfirmDialog
                open={confirmDelete}
                title="Delete this page?"
                confirmLabel="Delete"
                onConfirm={async () => {
                    setConfirmDelete(false)
                    await deletePage()
                }}
                onCancel={() => setConfirmDelete(false)}
            >
                This permanently deletes “{page.title}”. Child pages are kept and moved to the top level.
            </ConfirmDialog>

            <ConfirmDialog
                open={confirmArchive}
                title={page.isArchived ? 'Restore this page?' : 'Archive this page?'}
                confirmLabel={page.isArchived ? 'Restore' : 'Archive'}
                onConfirm={async () => {
                    setConfirmArchive(false)
                    await toggleArchive()
                }}
                onCancel={() => setConfirmArchive(false)}
            >
                {page.isArchived ? 'The page will return to your active Pages list.' : 'The page will be hidden from your active Pages list.'}
            </ConfirmDialog>
        </div>
    )
}

export default PageEditor
