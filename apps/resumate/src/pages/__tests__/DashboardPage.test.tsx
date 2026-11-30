import { describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { RepositoryProvider } from '../../data/repositoryContext'
import { createSampleDocument } from '../../data/seed'
import type { ResumeRepository } from '../../data/repository'
import { ToastProvider } from '../../components/ui/ToastProvider'

import { DashboardPage } from '../DashboardPage'

describe('DashboardPage', () => {
  it('creates from sample and navigates to the editor route', async () => {
    const user = userEvent.setup()
    const created = { ...createSampleDocument('Untitled resume'), id: 'created-resume' }
    const repository: ResumeRepository = {
      list: async () => [],
      get: async () => null,
      create: vi.fn(async () => created),
      save: async () => {
        throw new Error('not used in this test')
      },
      rename: async () => {
        throw new Error('not used in this test')
      },
      duplicate: async () => created,
      remove: async () => undefined,
      restore: async () => undefined,
    }

    const router = createMemoryRouter(
      [
        { path: '/', element: <DashboardPage /> },
        { path: '/resume/:id', element: <div>Editor route</div> },
      ],
      { initialEntries: ['/'] },
    )

    render(
      <RepositoryProvider repository={repository}>
        <ToastProvider>
          <RouterProvider router={router} />
        </ToastProvider>
      </RepositoryProvider>,
    )

    await waitFor(() => expect(screen.getByText('No resumes yet')).toBeInTheDocument())
    await user.click(screen.getByRole('button', { name: /Start with sample/ }))

    await waitFor(() => expect(screen.getByText('Editor route')).toBeInTheDocument())
    expect(repository.create).toHaveBeenCalledWith({ from: 'sample' })
  })
})
