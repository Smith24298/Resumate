import { expect, test, type Page } from '@playwright/test'
import { registerUser, uniqueEmail } from './helpers.js'

const WEB_ORIGIN = 'http://127.0.0.1:4173'

function versionsCollectionUrl(resumeId: string): string {
  return `${WEB_ORIGIN}/api/v1/resumes/${encodeURIComponent(resumeId)}/versions`
}

function versionDetailUrl(resumeId: string, versionId: string): string {
  return `${WEB_ORIGIN}/api/v1/resumes/${encodeURIComponent(resumeId)}/versions/${encodeURIComponent(versionId)}`
}

type VersionSummary = {
  id: string
  resume_id: string
  version_number: number
  source_type: string
  change_summary: string | null
  title: string
  content_hash: string
  restored_from_version_id: string | null
  created_at: string
  is_current: boolean
}

async function createResumeAndGetId(page: Page): Promise<string> {
  const createResponse = page.waitForResponse(
    (response) =>
      response.url().includes('/api/v1/resumes/') &&
      response.url().endsWith('/resumes/') &&
      response.request().method() === 'POST',
  )
  await page.getByRole('button', { name: /Start with sample/ }).click()
  const created = await createResponse
  expect(created.status()).toBe(201)
  const { id } = (await created.json()) as { id: string }
  await expect(page).toHaveURL(new RegExp(`/resume/${encodeURIComponent(id)}$`))
  return id
}

async function changeFullName(page: Page, name: string) {
  const saveResponse = page.waitForResponse(
    (response) =>
      response.url().includes('/api/v1/resumes/') &&
      response.request().method() === 'PATCH',
  )
  await page.getByLabel('Full Name').filter({ visible: true }).fill(name)
  expect((await saveResponse).status()).toBe(200)
}

/** Opens the create-checkpoint dialog, submits it, and returns the refreshed version list. */
async function createCheckpoint(
  page: Page,
  resumeId: string,
  summary: string,
): Promise<VersionSummary[]> {
  const segment = `/api/v1/resumes/${encodeURIComponent(resumeId)}/versions`
  const createResponse = page.waitForResponse((response) => {
    const u = response.url()
    return u.includes(segment) && !u.includes(segment + '/') && response.request().method() === 'POST'
  })
  await page.getByRole('button', { name: 'Create checkpoint' }).click()
  const dialog = page.getByRole('dialog', { name: 'Create checkpoint' })
  await dialog.getByLabel('Change summary').fill(summary)
  await dialog.getByRole('button', { name: 'Create checkpoint' }).click()
  const created = await createResponse
  expect(created.status()).toBe(201)
  // The checkpoint is now committed; fetch the authoritative version list directly.
  const listResponse = await page.request.get(versionsCollectionUrl(resumeId))
  expect(listResponse.status()).toBe(200)
  return (await listResponse.json()) as VersionSummary[]
}

function rowButton(page: Page, versionNumber: number) {
  return page.getByRole('button', {
    name: new RegExp(`Inspect version ${versionNumber}\\b`),
  })
}

test('version-control journey: checkpoint, inspect, compare, restore', async ({ page }) => {
  test.setTimeout(180_000)

  // 1. Register / log in as user A.
  await registerUser(page, 'Version Owner A', uniqueEmail())
  await expect(page.getByText('No resumes yet')).toBeVisible()

  // 2. Create a resume (resume creation also seeds the initial version snapshot).
  const resumeId = await createResumeAndGetId(page)

  // 3. Add/change content (triggers an autosave PATCH).
  await changeFullName(page, 'Alpha Version Owner')

  // 4. Navigate to version history.
  await page.getByRole('button', { name: 'Version history' }).click()
  await expect(page).toHaveURL(new RegExp(`/resume/${encodeURIComponent(resumeId)}/versions$`))
  await expect(page.getByRole('heading', { name: 'Version history' })).toBeVisible()

  // 5. Create a manual checkpoint: this is the "older version" we restore later.
  const afterAlpha = await createCheckpoint(page, resumeId, 'Alpha checkpoint')
  const olderVersion = afterAlpha.find((v) => v.change_summary === 'Alpha checkpoint')
  expect(olderVersion).toBeDefined()
  expect(olderVersion!.source_type).toBe('manual')
  const olderVersionId = olderVersion!.id
  const olderContentHash = olderVersion!.content_hash

  // 6. Modify the resume again, then checkpoint it so a "current" version exists for comparison.
  await page.getByRole('link', { name: 'Back to editor' }).click()
  await expect(page).toHaveURL(new RegExp(`/resume/${encodeURIComponent(resumeId)}$`))
  await changeFullName(page, 'Beta Version Owner')
  await page.getByRole('button', { name: 'Version history' }).click()
  await expect(page).toHaveURL(new RegExp(`/resume/${encodeURIComponent(resumeId)}/versions$`))
  const afterBeta = await createCheckpoint(page, resumeId, 'Beta checkpoint')
  const currentVersion = afterBeta.find((v) => v.change_summary === 'Beta checkpoint')
  expect(currentVersion).toBeDefined()
  expect(currentVersion!.version_number).toBeGreaterThan(olderVersion!.version_number)

  // 7. Inspect the older version (read-only VersionDetail inspector).
  await rowButton(page, olderVersion!.version_number).click()
  await expect(page.getByText(`v${olderVersion!.version_number}`)).toBeVisible()
  // The VersionDetail panel is the section containing the raw document inspector.
  const detail = page.locator('section').filter({ hasText: 'Raw document (read-only)' })
  await expect(detail.getByText('Manual')).toBeVisible() // source type badge
  // Read-only inspector: compare + restore controls, no mutate-live-doc controls.
  await expect(page.getByRole('button', { name: 'Compare with live resume' })).toBeVisible()
  await expect(page.getByRole('button', { name: new RegExp('^Compare$') })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Restore this version' })).toBeVisible()
  await expect(page.locator('pre')).toContainText('Alpha Version Owner')
  await expect(page.getByRole('button', { name: /^Save$/i })).toHaveCount(0)
  await expect(page.getByRole('button', { name: /^Update$/i })).toHaveCount(0)

  // 8. Compare older version vs current (VersionComparison shows added/removed/modified).
  await page.getByRole('button', { name: new RegExp('^Compare$') }).click()
  await expect(page.getByRole('dialog', { name: 'Compare versions' })).toBeVisible()
  await expect(page.getByText('Modified', { exact: true })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog', { name: 'Compare versions' })).not.toBeVisible()

  // 9. Restore the older version via the confirm dialog.
  await page.getByRole('button', { name: 'Restore this version' }).click()
  await expect(page.getByRole('dialog', { name: 'Restore this version?' })).toBeVisible()
  await expect(
    page.getByText(/historical snapshot itself is never modified/),
  ).toBeVisible()
  await expect(page.getByText(/new immutable version/)).toBeVisible()
  const restoreResponse = page.waitForResponse(
    (response) =>
      response.url().includes(versionDetailUrl(resumeId, olderVersionId) + '/restore') &&
      response.request().method() === 'POST',
  )
  await page.getByRole('button', { name: 'Restore version' }).click()
  const restored = await restoreResponse
  expect(restored.status()).toBe(201)

  // 10. Verify restored content matches the older version.
  await page.getByRole('link', { name: 'Back to editor' }).click()
  await expect(page).toHaveURL(new RegExp(`/resume/${encodeURIComponent(resumeId)}$`))
  await expect(
    page.getByLabel('Full Name').filter({ visible: true }),
  ).toHaveValue('Alpha Version Owner')

  // 11. Verify a new restore version appears in the timeline (version_number incremented, source_type restore).
  const segment = `/api/v1/resumes/${encodeURIComponent(resumeId)}/versions`
  const restoreListResponse = page.waitForResponse((response) => {
    const u = response.url()
    return u.includes(segment) && !u.includes(segment + '/') && response.request().method() === 'GET'
  })
  await page.getByRole('button', { name: 'Version history' }).click()
  await expect(page).toHaveURL(new RegExp(`/resume/${encodeURIComponent(resumeId)}/versions$`))
  const restoreResponse2 = await restoreListResponse
  const afterRestore = (await restoreResponse2.json()) as VersionSummary[]
  const restoreVersion = afterRestore.find((v) => v.source_type === 'restore')
  expect(restoreVersion).toBeDefined()
  expect(restoreVersion!.version_number).toBeGreaterThan(olderVersion!.version_number)
  await rowButton(page, restoreVersion!.version_number).click()
  const restoreDetail = page.locator('section').filter({ hasText: 'Raw document (read-only)' })
  await expect(restoreDetail.getByText('Restore', { exact: true })).toBeVisible() // source type badge on restore snapshot

  // 12. Verify the original historical snapshot still exists unchanged (same content_hash/content).
  const refetched = await page.request.get(versionDetailUrl(resumeId, olderVersionId))
  expect(refetched.status()).toBe(200)
  const refetchedBody = await refetched.json()
  expect(refetchedBody.content_hash).toBe(olderContentHash)
  expect(refetchedBody.version_number).toBe(olderVersion!.version_number)
  expect(refetchedBody.source_type).toBe('manual')
})

test('cross-user isolation: another user cannot access the first user resume or versions', async ({
  page,
  browser,
}) => {
  // User A creates a resume.
  await registerUser(page, 'Version Owner A', uniqueEmail())
  const resumeId = await createResumeAndGetId(page)

  // User B on a separate page.
  const otherPage = await browser.newPage()
  await registerUser(otherPage, 'Version Viewer B', uniqueEmail())

  // User B cannot open user A's resume (404).
  const resumeResponse = otherPage.waitForResponse(
    (response) =>
      response.url() === `${WEB_ORIGIN}/api/v1/resumes/${encodeURIComponent(resumeId)}` &&
      response.request().method() === 'GET',
  )
  await otherPage.goto(`/resume/${encodeURIComponent(resumeId)}`)
  expect((await resumeResponse).status()).toBe(404)
  await expect(
    otherPage.getByRole('heading', { name: 'Resume not found' }),
  ).toBeVisible()

  // User B cannot list user A's versions (404).
  const versionsResponse = otherPage.request.get(versionsCollectionUrl(resumeId))
  expect((await versionsResponse).status()).toBe(404)
  await otherPage.close()
})

test('regression: resume create, edit, and reload still persist', async ({ page }) => {
  await registerUser(page, 'Regression Editor', uniqueEmail())
  await createResumeAndGetId(page)
  await changeFullName(page, 'Regression Name')
  await page.reload()
  await expect(page.getByLabel('Full Name').filter({ visible: true })).toHaveValue(
    'Regression Name',
  )
  await expect(page.getByRole('button', { name: 'Version history' })).toBeVisible()
})

test('regression: PDF export still works', async ({ page }) => {
  test.setTimeout(180_000)
  await registerUser(page, 'PDF Regression', uniqueEmail())
  await createResumeAndGetId(page)
  await page.getByRole('button', { name: 'Select Personal Info section' }).click()
  await changeFullName(page, 'PDF Regression Person')
  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download PDF' }).click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toMatch(/\.pdf$/i)
  const path = await download.path()
  expect(path).toBeTruthy()
  const fs = await import('node:fs/promises')
  const bytes = await fs.readFile(path!)
  expect(bytes.subarray(0, 4).toString()).toBe('%PDF')
  expect(bytes.length).toBeGreaterThan(1000)
})
