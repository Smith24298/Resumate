import { expect, test } from '@playwright/test'
import { registerUser, uniqueEmail } from './helpers.js'

const WEB_ORIGIN = 'http://127.0.0.1:4173'

function isResumePatch(url: string): boolean {
  return url.includes('/api/v1/resumes/')
}

test('persists resume create, rename, autosave, reload, and delete through the backend', async ({
  page,
}) => {
  await registerUser(page, 'Resume Tester', uniqueEmail())
  await expect(page.getByText('No resumes yet')).toBeVisible()

  const createResponse = page.waitForResponse(
    (response) =>
      response.url().includes('/api/v1/resumes/') &&
      response.request().method() === 'POST',
  )
  await page.getByRole('button', { name: /Start with sample/ }).click()
  const created = await createResponse
  expect(created.status()).toBe(201)

  const createdBody = (await created.json()) as { id: string }
  const resumeId = createdBody.id
  await expect(page).toHaveURL(new RegExp(`/resume/${resumeId}$`))
  await expect(page.getByRole('button', { name: /^Rename / })).toBeVisible()

  await page.getByRole('button', { name: /^Rename / }).click()
  await page.getByLabel('Resume title').fill('E2E Backend Resume')

  const renameResponse = page.waitForResponse(
    (response) =>
      isResumePatch(response.url()) &&
      response.request().method() === 'PATCH' &&
      (response.request().postData() ?? '').includes('"title"'),
  )
  await page.getByRole('button', { name: 'Save title' }).click()
  expect((await renameResponse).status()).toBe(200)
  await expect(
    page.getByRole('button', { name: 'Rename E2E Backend Resume' }),
  ).toBeVisible()

  const templateResponse = page.waitForResponse(
    (response) =>
      isResumePatch(response.url()) &&
      response.request().method() === 'PATCH' &&
      (response.request().postData() ?? '').includes('"template"'),
  )
  const templateGroup = page.getByRole('group', { name: 'Template' })
  await templateGroup.getByRole('button', { name: 'Technical' }).click()
  expect((await templateResponse).status()).toBe(200)
  await expect(
    templateGroup.getByRole('button', { name: 'Technical' }),
  ).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('header [role="status"]')).not.toContainText(
    'Not saved yet',
  )

  await page.reload()
  await expect(
    page.getByRole('button', { name: 'Rename E2E Backend Resume' }),
  ).toBeVisible()
  await expect(
    page
      .getByRole('group', { name: 'Template' })
      .getByRole('button', { name: 'Technical' }),
  ).toHaveAttribute('aria-pressed', 'true')

  await page.getByRole('link', { name: 'Back to dashboard' }).click()
  await expect(
    page.getByRole('link', { name: 'Open E2E Backend Resume' }),
  ).toBeVisible()
  await expect(page.getByText('technical', { exact: true })).toBeVisible()

  const deleteResponse = page.waitForResponse(
    (response) =>
      response.url().endsWith(`/api/v1/resumes/${resumeId}`) &&
      response.request().method() === 'DELETE',
  )
  await page.getByRole('button', { name: 'Actions for E2E Backend Resume' }).click()
  await page.getByRole('menuitem', { name: 'Delete' }).click()
  expect((await deleteResponse).status()).toBe(204)

  await expect(page.getByText('No resumes yet')).toBeVisible()
  const afterDelete = await page.request.get(`${WEB_ORIGIN}/api/v1/resumes/${resumeId}`)
  expect(afterDelete.status()).toBe(404)
})

test('resume editor controls stay accessible without horizontal overflow', async ({ page }) => {
  const viewports = [
    { width: 390, height: 844 },
    { width: 768, height: 1024 },
    { width: 1440, height: 900 },
  ]
  await page.setViewportSize({ width: 390, height: 844 })
  await registerUser(page, 'Accessible Editor Tester', uniqueEmail())
  for (const viewport of viewports) {
    await page.setViewportSize(viewport)
    const dimensions = await page.locator('html').evaluate((root) => ({
      viewport: root.clientWidth,
      content: root.scrollWidth,
    }))
    expect(dimensions.content).toBeLessThanOrEqual(dimensions.viewport)
  }

  await page.getByRole('button', { name: /Start with sample/ }).click()

  const fullName = page.getByLabel('Full Name').filter({ visible: true })
  for (const viewport of viewports) {
    await page.setViewportSize(viewport)
    await expect(fullName).toBeVisible()
    await expect(fullName).toHaveAccessibleName(/Full Name/)

    const dimensions = await page.locator('html').evaluate((root) => ({
      viewport: root.clientWidth,
      content: root.scrollWidth,
    }))
    expect(dimensions.content).toBeLessThanOrEqual(dimensions.viewport)
  }
})

test('resume editor persists Unicode and HTML-like text without rendering markup', async ({
  page,
}) => {
  const pageErrors: string[] = []
  page.on('pageerror', (error) => pageErrors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') pageErrors.push(message.text())
  })
  await page.setViewportSize({ width: 390, height: 844 })
  await registerUser(page, 'Resume Content Tester', uniqueEmail())
  await page.getByRole('button', { name: /Start with sample/ }).click()

  const maliciousLookingText = 'Zoë <img src=x onerror=alert(1)> & 雪'
  const fullName = page.getByLabel('Full Name').filter({ visible: true })
  const patchRequests: string[] = []
  page.on('request', (request) => {
    if (request.method() === 'PATCH' && isResumePatch(request.url())) {
      patchRequests.push(request.url())
    }
  })
  await expect(fullName).toBeVisible()
  await expect(fullName).toHaveAccessibleName(/Full Name/)
  const nameSave = page.waitForResponse(
    (response) =>
      isResumePatch(response.url()) &&
      response.request().method() === 'PATCH',
    { timeout: 5000 },
  )
  await fullName.fill(maliciousLookingText)
  await expect(fullName).toHaveValue(maliciousLookingText)
  expect((await nameSave).status()).toBe(200)
  expect(patchRequests).toHaveLength(1)
  await page.reload()
  await expect(
    page.getByLabel('Full Name').filter({ visible: true }),
  ).toHaveValue(maliciousLookingText)

  await page.getByRole('button', { name: 'Sections', exact: true }).click()
  await page
    .getByRole('button', { name: 'Select Professional Summary section' })
    .click()
  await page.getByRole('button', { name: 'Edit', exact: true }).click()
  const summary = page
    .getByRole('textbox', { name: 'Professional Summary content' })
    .filter({ visible: true })
  const summaryText = 'Built resilient services <script>alert(1)</script> in 東京.'
  const summarySave = page.waitForResponse(
    (response) =>
      isResumePatch(response.url()) &&
      response.request().method() === 'PATCH' &&
      (response.request().postData() ?? '').includes('script'),
  )
  await summary.fill(summaryText)
  expect((await summarySave).status()).toBe(200)
  await page.reload()
  await page.getByRole('button', { name: 'Sections', exact: true }).click()
  await page
    .getByRole('button', { name: 'Select Professional Summary section' })
    .click()
  await page.getByRole('button', { name: 'Edit', exact: true }).click()
  await expect(
    page
      .getByRole('textbox', { name: 'Professional Summary content' })
      .filter({ visible: true }),
  ).toContainText(summaryText)
  expect(await page.locator('img[src="x"], [onerror]').count()).toBe(0)
  expect(pageErrors).toEqual([])
})

test('preserves pending edits when navigation happens before autosave', async ({ page }) => {
  await registerUser(page, 'Navigation Save Tester', uniqueEmail())
  await page.getByRole('button', { name: /Start with sample/ }).click()
  await expect(page).toHaveURL(/\/resume\/[^/]+$/)

  const updatedName = 'Saved Before Leaving'
  const saveResponse = page.waitForResponse(
    (response) =>
      isResumePatch(response.url()) &&
      response.request().method() === 'PATCH' &&
      (response.request().postData() ?? '').includes(updatedName),
  )
  await page
    .getByLabel('Full Name')
    .filter({ visible: true })
    .fill(updatedName)
  await page.getByRole('link', { name: 'Back to dashboard' }).click()
  expect((await saveResponse).status()).toBe(200)
  await expect(page).toHaveURL('/dashboard')

  await page.getByRole('link', { name: 'Open Alex Morgan - Resume' }).click()
  await expect(
    page.getByLabel('Full Name').filter({ visible: true }),
  ).toHaveValue(updatedName)
})

test('shows save failures and retries without losing editor content', async ({ page }) => {
  await registerUser(page, 'Retry Save Tester', uniqueEmail())
  await page.getByRole('button', { name: /Start with sample/ }).click()
  await expect(page).toHaveURL(/\/resume\/[^/]+$/)

  let failedFirstSave = false
  await page.route('**/api/v1/resumes/*', async (route) => {
    if (route.request().method() === 'PATCH' && !failedFirstSave) {
      failedFirstSave = true
      await route.fulfill({
        status: 503,
        contentType: 'application/json',
        body: JSON.stringify({ detail: 'Temporary save failure' }),
      })
      return
    }

    await route.continue()
  })

  const updatedName = 'Retry Saved Name'
  const failedResponse = page.waitForResponse(
    (response) =>
      isResumePatch(response.url()) &&
      response.request().method() === 'PATCH' &&
      response.status() === 503,
  )
  await page
    .getByLabel('Full Name')
    .filter({ visible: true })
    .fill(updatedName)
  expect((await failedResponse).status()).toBe(503)
  const retryButton = page.getByRole('button', { name: 'Save failed - Retry' })
  await expect(retryButton).toBeVisible()

  const retryResponse = page.waitForResponse(
    (response) =>
      isResumePatch(response.url()) &&
      response.request().method() === 'PATCH' &&
      response.status() === 200,
  )
  await retryButton.click()
  expect((await retryResponse).status()).toBe(200)
  await page.unroute('**/api/v1/resumes/*')
  await page.reload()
  await expect(
    page.getByLabel('Full Name').filter({ visible: true }),
  ).toHaveValue(updatedName)
})

test('another user cannot open a resume and invalid resume IDs show an error', async ({
  page,
  browser,
}) => {
  await registerUser(page, 'Resume Owner', uniqueEmail())
  await page.getByRole('button', { name: /Start with sample/ }).click()
  await expect(page).toHaveURL(/\/resume\/[^/]+$/)
  const resumeId = new URL(page.url()).pathname.match(/\/resume\/([^/]+)$/)?.[1]
  expect(resumeId).toBeTruthy()

  const otherUserPage = await browser.newPage()
  await registerUser(otherUserPage, 'Different User', uniqueEmail())
  const accessResponse = otherUserPage.waitForResponse(
    (response) =>
      response.url().endsWith(`/api/v1/resumes/${resumeId}`) &&
      response.request().method() === 'GET',
  )
  await otherUserPage.goto(`/resume/${resumeId}`)
  expect((await accessResponse).status()).toBe(404)
  await expect(
    otherUserPage.getByRole('heading', { name: 'Resume not found' }),
  ).toBeVisible()

  const invalidIdResponse = otherUserPage.waitForResponse(
    (response) =>
      response.url().endsWith('/api/v1/resumes/not-a-uuid') &&
      response.request().method() === 'GET',
  )
  await otherUserPage.goto('/resume/not-a-uuid')
  expect((await invalidIdResponse).status()).toBe(422)
  await expect(
    otherUserPage.getByRole('heading', { name: 'Could not open this resume' }),
  ).toBeVisible()
  await otherUserPage.close()
})

test('manages multiple resumes and saves a new section through the editor', async ({ page }) => {
  await registerUser(page, 'Workspace Tester', uniqueEmail())
  await page.getByRole('button', { name: /Start with sample/ }).click()
  await expect(page).toHaveURL(/\/resume\/[^/]+$/)

  await page.getByRole('link', { name: 'Back to dashboard' }).click()
  await page.getByRole('button', { name: 'New resume', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'New resume' })
  await dialog.getByPlaceholder('Untitled resume').fill('Second Resume')
  await dialog.getByRole('radio', { name: /Blank/ }).click()
  await dialog.getByRole('button', { name: 'Create resume' }).click()
  await expect(page).toHaveURL(/\/resume\/[^/]+$/)

  const fullName = page.getByLabel('Full Name').filter({ visible: true })
  const nameSave = page.waitForResponse(
    (response) =>
      isResumePatch(response.url()) &&
      response.request().method() === 'PATCH' &&
      (response.request().postData() ?? '').includes('Workspace Editor'),
  )
  await fullName.fill('Workspace Editor')
  expect((await nameSave).status()).toBe(200)
  const email = page.getByLabel('Email').filter({ visible: true })
  const emailSave = page.waitForResponse(
    (response) =>
      isResumePatch(response.url()) &&
      response.request().method() === 'PATCH' &&
      (response.request().postData() ?? '').includes('workspace@example.test'),
  )
  await email.fill('workspace@example.test')
  expect((await emailSave).status()).toBe(200)

  const addSectionResponse = page.waitForResponse(
    (response) =>
      isResumePatch(response.url()) &&
      response.request().method() === 'PATCH' &&
      (response.request().postData() ?? '').includes('Education'),
  )
  await page.getByRole('button', { name: 'Add section' }).click()
  await page.getByText('Education', { exact: true }).click()
  expect((await addSectionResponse).status()).toBe(200)
  await page
    .getByRole('button', { name: 'Select Education section' })
    .click()
  await page.getByRole('button', { name: 'Add Entry' }).click()

  const degree = page.getByLabel('Degree').filter({ visible: true })
  const degreeSave = page.waitForResponse(
    (response) =>
      isResumePatch(response.url()) &&
      response.request().method() === 'PATCH' &&
      (response.request().postData() ?? '').includes('Bachelor'),
  )
  await degree.fill('Bachelor of Science')
  expect((await degreeSave).status()).toBe(200)

  const institution = page.getByLabel('Institution').filter({ visible: true })
  const institutionSave = page.waitForResponse(
    (response) =>
      isResumePatch(response.url()) &&
      response.request().method() === 'PATCH' &&
      (response.request().postData() ?? '').includes('Example University'),
  )
  await institution.fill('Example University')
  expect((await institutionSave).status()).toBe(200)

  await page.reload()
  await page
    .getByRole('button', { name: 'Select Education section' })
    .click()
  await expect(page.getByLabel('Degree').filter({ visible: true })).toHaveValue(
    'Bachelor of Science',
  )
  await expect(
    page.getByLabel('Institution').filter({ visible: true }),
  ).toHaveValue('Example University')

  const exportPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export JSON' }).click()
  const download = await exportPromise
  expect(download.suggestedFilename()).toMatch(/second-resume.*\.json$/i)
  await expect(page.getByRole('button', { name: 'Download PDF' })).toBeEnabled()

  await page.getByRole('link', { name: 'Back to dashboard' }).click()
  await expect(page.getByRole('link', { name: 'Open Alex Morgan - Resume' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Open Second Resume' })).toBeVisible()
  await page.getByRole('button', { name: 'Actions for Second Resume' }).click()
  await page.getByRole('menuitem', { name: 'Duplicate' }).click()
  await expect(page.getByRole('status')).toContainText('Resume duplicated')
  await expect(page.getByRole('link', { name: 'Open Second Resume (copy)' })).toBeVisible()
})

test('syncs section JSON with the form and keeps the last valid document on errors', async ({
  page,
}) => {
  await registerUser(page, 'JSON Sync Tester', uniqueEmail())
  await page.getByRole('button', { name: /Start with sample/ }).click()
  await expect(page).toHaveURL(/\/resume\/[^/]+$/)

  await page
    .getByRole('button', { name: 'JSON editing mode' })
    .filter({ visible: true })
    .click()
  const jsonEditor = page
    .getByLabel('Personal Info section JSON')
    .filter({ visible: true })
  await expect(jsonEditor).toBeVisible()

  const draft = JSON.parse(await jsonEditor.inputValue()) as {
    data: Record<string, unknown>
    [key: string]: unknown
  }
  draft.data.fullName = 'JSON Sync Name'
  draft.customSectionField = 'preserved through save'

  const saveResponse = page.waitForResponse(
    (response) =>
      isResumePatch(response.url()) &&
      response.request().method() === 'PATCH' &&
      (response.request().postData() ?? '').includes('JSON Sync Name'),
  )
  await jsonEditor.fill(JSON.stringify(draft, null, 2))
  expect((await saveResponse).status()).toBe(200)
  await expect(page.getByText('Valid JSON · synced').filter({ visible: true })).toBeVisible()

  await page
    .getByRole('button', { name: 'Form editing mode' })
    .filter({ visible: true })
    .click()
  await expect(page.getByLabel('Full Name').filter({ visible: true })).toHaveValue(
    'JSON Sync Name',
  )

  await page
    .getByRole('button', { name: 'JSON editing mode' })
    .filter({ visible: true })
    .click()
  await jsonEditor.fill('{ "id": ')
  await expect(page.getByText('Invalid JSON syntax').filter({ visible: true })).toBeVisible()

  await page
    .getByRole('button', { name: 'Form editing mode' })
    .filter({ visible: true })
    .click()
  await expect(page.getByLabel('Full Name').filter({ visible: true })).toHaveValue(
    'JSON Sync Name',
  )

  await page.reload()
  await page
    .getByRole('button', { name: 'JSON editing mode' })
    .filter({ visible: true })
    .click()
  const reloaded = JSON.parse(
    await page
      .getByLabel('Personal Info section JSON')
      .filter({ visible: true })
      .inputValue(),
  ) as { data: Record<string, unknown>; [key: string]: unknown }
  expect(reloaded.data.fullName).toBe('JSON Sync Name')
  expect(reloaded.customSectionField).toBe('preserved through save')
})


test('exports a real PDF for professional and technical templates', async ({ page }) => {
  test.setTimeout(180_000)
  await registerUser(page, 'PDF Tester', uniqueEmail())

  await page.getByRole('button', { name: /Start with sample/ }).click()
  await expect(page).toHaveURL(/\/resume\//)
  await page.getByRole('button', { name: 'Select Personal Info section' }).click()
  await page.getByLabel('Full name').filter({ visible: true }).fill('PDF Export Person')

  const exportClassic = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download PDF' }).click()
  const classicDownload = await exportClassic
  expect(classicDownload.suggestedFilename()).toMatch(/\.pdf$/i)
  const classicPath = await classicDownload.path()
  expect(classicPath).toBeTruthy()
  const fs = await import('node:fs/promises')
  const classicBytes = await fs.readFile(classicPath!)
  expect(classicBytes.subarray(0, 4).toString()).toBe('%PDF')
  expect(classicBytes.length).toBeGreaterThan(1000)

  await page
    .getByRole('group', { name: 'Template' })
    .getByRole('button', { name: 'Technical' })
    .click()
  const exportModern = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download PDF' }).click()
  const modernDownload = await exportModern
  const modernPath = await modernDownload.path()
  const modernBytes = await fs.readFile(modernPath!)
  expect(modernBytes.subarray(0, 4).toString()).toBe('%PDF')
  expect(modernBytes.length).toBeGreaterThan(1000)
  expect(Buffer.compare(classicBytes, modernBytes)).not.toBe(0)
})

test('PDF export endpoint rejects unauthenticated and cross-user access', async ({ page }) => {
  await registerUser(page, 'Owner', uniqueEmail())
  await page.getByRole('button', { name: /Start with sample/ }).click()
  await expect(page).toHaveURL(/\/resume\//)
  const resumeId = page.url().split('/').pop()!

  await page.context().clearCookies()
  const unauth = await page.request.post(
    `${WEB_ORIGIN}/api/v1/resumes/${resumeId}/export/pdf`,
    { headers: { origin: WEB_ORIGIN } },
  )
  expect(unauth.status()).toBe(401)

  await registerUser(page, 'Other', uniqueEmail())
  const forbidden = await page.request.post(
    `${WEB_ORIGIN}/api/v1/resumes/${resumeId}/export/pdf`,
    { headers: { origin: WEB_ORIGIN } },
  )
  expect(forbidden.status()).toBe(404)
})
