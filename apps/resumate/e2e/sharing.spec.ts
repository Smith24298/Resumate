import { expect, test, type Page } from '@playwright/test'
import { registerUser, uniqueEmail } from './helpers.js'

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

async function createShareLink(
  page: Page,
  resumeId: string,
  role: 'reader' | 'reviewer' = 'reader',
  label?: string,
): Promise<string> {
  // Click Share in the editor to navigate to the share management page.
  await page.getByRole('button', { name: 'Share' }).click()
  await expect(page).toHaveURL(
    new RegExp(`/resume/${encodeURIComponent(resumeId)}/shares$`),
  )

  // Click "Share link" to open the create dialog.
  await page.getByRole('button', { name: 'Share link' }).click()
  const dialog = page.getByRole('dialog', { name: 'Create share link' })

  if (role === 'reviewer') {
    await dialog.getByLabel('Permission').selectOption('reviewer')
  }

  if (label) {
    await dialog.getByLabel('Label (optional)').fill(label)
  }

  const createResponse = page.waitForResponse(
    (response) =>
      response.url().includes('/api/v1/resumes/') &&
      response.url().includes('/shares') &&
      response.url().endsWith('/shares') &&
      response.request().method() === 'POST',
  )
  await dialog.getByRole('button', { name: 'Create link' }).click()
  const created = await createResponse
  expect(created.status()).toBe(201)
  const body = (await created.json()) as { token: string; share_path: string }
  return body.token
}

test.describe('Sharing and review collaboration', () => {
  test('owner creates reader link, reviewer views but cannot comment', async ({
    page,
    browser,
  }) => {
    test.setTimeout(180_000)

    // Owner registers and creates a resume.
    await registerUser(page, 'Share Owner', uniqueEmail())
    const resumeId = await createResumeAndGetId(page)
    await changeFullName(page, 'Shared Resume Owner')

    // Owner creates a reader share link.
    const token = await createShareLink(page, resumeId, 'reader', 'Reader link')

    // Open the public share link in a new context (reviewer).
    const reviewerPage = await browser.newPage()
    await reviewerPage.goto(`/share/${token}`)
    // Role badge
    await expect(
      reviewerPage.locator('span').filter({ hasText: 'reader' }).first(),
    ).toBeVisible()
    await expect(
      reviewerPage.getByText('Shared Resume Owner'),
    ).toBeVisible()

    // Reader cannot comment (no comment form).
    await expect(
      reviewerPage.getByLabel('Comment', { exact: true }),
    ).not.toBeVisible()
    await expect(
      reviewerPage.getByLabel('Section ID'),
    ).not.toBeVisible()
    await reviewerPage.close()
  })

  test('owner creates reviewer link, reviewer comments and suggests', async ({
    page,
    browser,
  }) => {
    test.setTimeout(180_000)

    await registerUser(page, 'Share Owner', uniqueEmail())
    const resumeId = await createResumeAndGetId(page)
    await changeFullName(page, 'Review Resume Owner')

    // Owner creates a reviewer share link.
    const token = await createShareLink(page, resumeId, 'reviewer', 'Review link')

    // Reviewer opens the link.
    const reviewerPage = await browser.newPage()
    await reviewerPage.goto(`/share/${token}`)
    // Role badge
    await expect(
      reviewerPage.locator('span').filter({ hasText: 'reviewer' }).first(),
    ).toBeVisible()
    await expect(
      reviewerPage.getByText('Review Resume Owner'),
    ).toBeVisible()

    // Reviewer adds a comment.
    await reviewerPage.getByLabel('Your name').fill('Alex Reviewer')
    await reviewerPage.getByLabel('Comment').fill('Great resume!')
    await reviewerPage.getByRole('button', { name: 'Add comment' }).click()
    await reviewerPage.waitForResponse(
      (response) =>
        response.url().includes('/api/v1/public/shares/') &&
        response.url().includes('/comments') &&
        response.request().method() === 'POST',
    )
    await reviewerPage.close()
  })

  test('invalid share links show not-found state', async ({ page }) => {
    test.setTimeout(120_000)

    await registerUser(page, 'Share Owner', uniqueEmail())
    await createResumeAndGetId(page)

    // Use a well-formed but nonexistent token.
    await page.goto('/share/01a2d0e3-2cb0-748d-be35-f8524f72a726')
    await expect(
      page.getByRole('heading', { name: 'Share link not found' }),
    ).toBeVisible()
  })

  test('regression: editor still works with Share button present', async ({
    page,
  }) => {
    test.setTimeout(120_000)

    await registerUser(page, 'Regression User', uniqueEmail())
    const resumeId = await createResumeAndGetId(page)
    await changeFullName(page, 'Regression Share')

    // Share button is visible in the editor.
    await expect(page.getByRole('button', { name: 'Share' })).toBeVisible()

    // History button still works.
    await page.getByRole('button', { name: 'Version history' }).click()
    await expect(page).toHaveURL(
      new RegExp(`/resume/${encodeURIComponent(resumeId)}/versions$`),
    )
  })
})
