import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { ToastProvider } from '../components/ui/ToastProvider'
import {
  configureRepositoryDelay,
  DOCUMENT_KEY_PREFIX,
  LocalStorageRepository,
  SUMMARY_KEY,
} from '../data/localStorageRepository'
import { RepositoryProvider } from '../data/repositoryContext'
import { routes } from '../router'
import { useDocumentStore } from '../store/documentStore'

function renderApp(initialEntry: string, repository: LocalStorageRepository) {
  const router = createMemoryRouter(routes, { initialEntries: [initialEntry] })
  const view = render(
    <RepositoryProvider repository={repository}>
      <ToastProvider>
        <RouterProvider router={router} />
      </ToastProvider>
    </RepositoryProvider>,
  )
  return { router, ...view }
}

function storedDocument(id: string) {
  const raw = window.localStorage.getItem(`${DOCUMENT_KEY_PREFIX}${id}`)
  return raw ? (JSON.parse(raw) as { meta: { title: string }; template: { id: string } }) : null
}

beforeEach(() => {
  configureRepositoryDelay(0)
  // A stale debounce from a previous test becomes a no-op while status is idle.
  useDocumentStore.setState({
    status: 'idle',
    doc: null,
    saveStatus: 'saved',
    error: null,
    externalChange: false,
    history: [],
    future: [],
  })
})

describe('wiring 1-11: repository-backed dashboard and editor', () => {
  it('1. creates a sample from the empty state and navigates to its editor', async () => {
    const repository = new LocalStorageRepository()
    const { router } = renderApp('/', repository)

    expect(await screen.findByText('No resumes yet')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /Start with sample/ }))

    await waitFor(() => expect(router.state.location.pathname).toMatch(/^\/resume\//))
    const list = await repository.list()
    expect(list).toHaveLength(1)
    expect(list[0].sectionCount).toBeGreaterThan(1)
    expect(await screen.findByRole('button', { name: /Rename Alex Morgan - Resume/ })).toBeInTheDocument()
  }, 10000)

  it('2. autosaves an edit, survives a reload, and returns to the dashboard', async () => {
    const repository = new LocalStorageRepository()
    const created = await repository.create({ from: 'sample', title: 'Persist me' })
    const first = renderApp(`/resume/${created.id}`, repository)

    await first.findByRole('button', { name: /Rename Persist me/ })
    await userEvent.click(screen.getByRole('button', { name: /Rename Persist me/ }))
    const input = screen.getByRole('textbox', { name: 'Resume title' })
    await userEvent.clear(input)
    await userEvent.type(input, 'Persisted title')
    await userEvent.click(screen.getByRole('button', { name: 'Save title' }))

    await waitFor(() => expect(useDocumentStore.getState().saveStatus).toBe('saved'), {
      timeout: 3000,
    })
    expect((await repository.get(created.id))?.meta.title).toBe('Persisted title')
    first.unmount()

    const second = renderApp(`/resume/${created.id}`, repository)
    await second.findByRole('button', { name: /Rename Persisted title/ })
    await userEvent.click(screen.getByRole('link', { name: 'Back to dashboard' }))

    expect(await screen.findByRole('heading', { name: 'Your resumes' })).toBeInTheDocument()
    expect(await screen.findByRole('link', { name: 'Open Persisted title' })).toBeInTheDocument()
  }, 15000)

  it('3. duplicates into an independent resume with a unique title', async () => {
    const repository = new LocalStorageRepository()
    await repository.create({ title: 'Original' })
    renderApp('/', repository)

    await screen.findByRole('link', { name: 'Open Original' })
    await userEvent.click(screen.getByRole('button', { name: 'Actions for Original' }))
    await userEvent.click(screen.getByRole('menuitem', { name: 'Duplicate' }))

    await waitFor(async () => expect(await repository.list()).toHaveLength(2))
    const list = await repository.list()
    expect(list.map((item) => item.title).sort()).toEqual(['Original', 'Original (copy)'])

    const original = list.find((item) => item.title === 'Original')!
    const copy = list.find((item) => item.title === 'Original (copy)')!
    const copyDocument = await repository.get(copy.id)
    expect(copy.id).not.toBe(original.id)
    expect(storedDocument(copy.id)?.meta.title).toBe('Original (copy)')

    await repository.save(copy.id, {
      ...copyDocument!,
      meta: { ...copyDocument!.meta, title: 'Changed copy' },
    })
    expect((await repository.get(original.id))?.meta.title).toBe('Original')
  }, 10000)

  it('4. renames from a card and from the editor', async () => {
    const repository = new LocalStorageRepository()
    const created = await repository.create({ title: 'Card name' })
    renderApp('/', repository)

    await screen.findByRole('link', { name: 'Open Card name' })
    await userEvent.click(screen.getByRole('button', { name: 'Actions for Card name' }))
    await userEvent.click(screen.getByRole('menuitem', { name: 'Rename' }))
    const cardInput = screen.getByRole('textbox', { name: 'Rename Card name' })
    await userEvent.clear(cardInput)
    await userEvent.type(cardInput, 'Renamed on card')
    await userEvent.click(screen.getByRole('button', { name: 'Save rename' }))

    expect(await screen.findByRole('link', { name: 'Open Renamed on card' })).toBeInTheDocument()
    expect((await repository.list())[0].title).toBe('Renamed on card')

    await userEvent.click(screen.getByRole('link', { name: 'Open Renamed on card' }))
    await screen.findByRole('button', { name: /Rename Renamed on card/ })
    await userEvent.click(screen.getByRole('button', { name: /Rename Renamed on card/ }))
    const titleInput = screen.getByRole('textbox', { name: 'Resume title' })
    await userEvent.clear(titleInput)
    await userEvent.type(titleInput, 'Renamed in editor')
    await userEvent.click(screen.getByRole('button', { name: 'Save title' }))

    await waitFor(async () =>
      expect((await repository.get(created.id))?.meta.title).toBe('Renamed in editor'),
    )
  }, 10000)

  it('5. deletes immediately and restores from the Undo toast', async () => {
    const repository = new LocalStorageRepository()
    await repository.create({ title: 'Delete me' })
    renderApp('/', repository)

    await screen.findByRole('link', { name: 'Open Delete me' })
    await userEvent.click(screen.getByRole('button', { name: 'Actions for Delete me' }))
    await userEvent.click(screen.getByRole('menuitem', { name: 'Delete' }))

    await waitFor(() =>
      expect(screen.queryByRole('link', { name: 'Open Delete me' })).not.toBeInTheDocument(),
    )
    expect(screen.getByText('Resume deleted')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Undo' }))
    await waitFor(async () => expect(await repository.list()).toHaveLength(1))
    expect(await screen.findByRole('link', { name: 'Open Delete me' })).toBeInTheDocument()
  }, 10000)

  it('6. exports JSON and imports it as a new resume without overwriting', async () => {
    const repository = new LocalStorageRepository()
    const exported = await repository.create({ from: 'sample', title: 'Exported' })
    let blob: Blob | null = null
    vi.spyOn(URL, 'createObjectURL').mockImplementation((value: Blob | MediaSource) => {
      blob = value as Blob
      return 'blob:mock'
    })
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined)

    const { router } = renderApp('/', repository)
    await screen.findByRole('link', { name: 'Open Exported' })
    await userEvent.click(screen.getByRole('button', { name: 'Actions for Exported' }))
    await userEvent.click(screen.getByRole('menuitem', { name: 'Export JSON' }))

    await waitFor(() => expect(blob).not.toBeNull())
    const text = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result))
      reader.onerror = () => reject(reader.error)
      reader.readAsText(blob as Blob)
    })
    expect(JSON.parse(text).meta.title).toBe('Exported')

    await userEvent.click(screen.getAllByRole('button', { name: 'New resume' })[0])
    await userEvent.click(screen.getByRole('radio', { name: /Import from JSON/ }))
    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement
    await userEvent.upload(fileInput, new File([text], 'exported.json', { type: 'application/json' }))

    await waitFor(() => expect(router.state.location.pathname).toMatch(/^\/resume\//))
    await waitFor(async () => expect(await repository.list()).toHaveLength(2))
    expect((await repository.list()).map((item) => item.title).sort()).toEqual([
      'Exported',
      'Exported 2',
    ])
    expect((await repository.get(exported.id))?.meta.title).toBe('Exported')
  }, 15000)

  it('7. shows readable path and message errors for malformed imports', async () => {
    const repository = new LocalStorageRepository()
    const { router } = renderApp('/', repository)

    await userEvent.click(screen.getAllByRole('button', { name: 'New resume' })[0])
    await userEvent.click(screen.getByRole('radio', { name: /Import from JSON/ }))
    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement
    await userEvent.upload(
      fileInput,
      new File(
        [JSON.stringify({ schemaVersion: 1, meta: {}, sections: [] })],
        'broken.json',
        { type: 'application/json' },
      ),
    )

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('invalid field')
    expect(alert).toHaveTextContent('meta')
    expect(router.state.location.pathname).toBe('/')
    expect(await repository.list()).toHaveLength(0)
  }, 10000)

  it('8a. shows Resume not found for a missing resume id', async () => {
    const repository = new LocalStorageRepository()
    const { router } = renderApp('/resume/does-not-exist', repository)

    expect(await screen.findByText('Resume not found')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('link', { name: /Back to dashboard/ }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/'))
  }, 10000)

  it('8b. shows Page not found for an unknown route', async () => {
    const repository = new LocalStorageRepository()
    renderApp('/unknown-page', repository)
    expect(await screen.findByText('Page not found')).toBeInTheDocument()
  }, 10000)

  it('9. shows the cross-tab banner and reloads on request', async () => {
    const repository = new LocalStorageRepository()
    const created = await repository.create({ title: 'Shared' })
    renderApp(`/resume/${created.id}`, repository)

    await screen.findByRole('button', { name: /Rename Shared/ })
    fireEvent(window, new StorageEvent('storage', { key: `${DOCUMENT_KEY_PREFIX}${created.id}` }))

    expect(
      await screen.findByText(/This resume changed in another tab - Reload/),
    ).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Reload' }))
    await waitFor(() =>
      expect(
        screen.queryByText(/This resume changed in another tab - Reload/),
      ).not.toBeInTheDocument(),
    )
    expect(await screen.findByRole('button', { name: /Rename Shared/ })).toBeInTheDocument()
  }, 10000)

  it('10. surfaces a simulated save failure and retries after clearing it', async () => {
    const repository = new LocalStorageRepository()
    const created = await repository.create({ title: 'Failure test' })
    renderApp(`/resume/${created.id}`, repository)

    await screen.findByRole('button', { name: /Rename Failure test/ })
    const toggle = screen.getByRole('checkbox', { name: /Simulate save failure/ })
    await userEvent.click(toggle)
    await userEvent.click(screen.getByRole('button', { name: 'modern' }))

    const retry = await screen.findByRole('button', { name: /Save failed/ }, { timeout: 3000 })
    expect((await storedDocument(created.id))?.template.id).toBe('classic')

    await userEvent.click(toggle)
    await userEvent.click(retry)
    await waitFor(() => expect(useDocumentStore.getState().saveStatus).toBe('saved'), {
      timeout: 3000,
    })
    expect((await storedDocument(created.id))?.template.id).toBe('modern')
  }, 15000)

  it('11. sorts, searches, and persists the grid/list view preference', async () => {
    const repository = new LocalStorageRepository()
    await repository.create({ title: 'Zebra resume' })
    await repository.create({ title: 'Alpha resume' })
    const first = renderApp('/', repository)

    await screen.findByRole('link', { name: 'Open Zebra resume' })
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Sort resumes' }), 'title')
    await waitFor(() =>
      expect(
        screen.getAllByRole('link', { name: /^Open / }).map((link) => link.getAttribute('aria-label')),
      ).toEqual(['Open Alpha resume', 'Open Zebra resume']),
    )

    await userEvent.type(
      screen.getByRole('searchbox', { name: 'Search resumes by title' }),
      'Zebra',
    )
    await waitFor(() =>
      expect(screen.queryByRole('link', { name: 'Open Alpha resume' })).not.toBeInTheDocument(),
    )

    await userEvent.click(screen.getByRole('button', { name: 'List view' }))
    expect(window.localStorage.getItem('resumate:view')).toBe('list')
    first.unmount()

    const second = renderApp('/', repository)
    await second.findByRole('button', { name: 'List view' })
    expect(screen.getByRole('button', { name: 'List view' })).toHaveAttribute('aria-pressed', 'true')
    expect(window.localStorage.getItem(SUMMARY_KEY)).not.toBeNull()
  }, 15000)
})
