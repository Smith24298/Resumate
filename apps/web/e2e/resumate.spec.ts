import { expect, test, type Page } from '@playwright/test'
import { randomUUID } from 'node:crypto'

const PASSWORD = 'StrongPassword123!'

async function registerAndSignIn(page: Page) {
  const email = `e2e-${randomUUID()}@example.com`

  await page.goto('/register')
  await page.getByLabel('Full name').fill('E2E User')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD)
  await page.getByRole('button', { name: 'Create account' }).click()

  await expect(page.getByText('Account created. Sign in to continue.')).toBeVisible()

  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('heading', { name: /Welcome back/ })).toBeVisible()
  return email
}

test('authentication journey with session restore and logout', async ({ page }) => {
  await registerAndSignIn(page)

  await page.reload()
  await expect(page.getByRole('heading', { name: /Welcome back/ })).toBeVisible()

  await page.goto('/resumes')
  await expect(
    page.getByRole('heading', { level: 1, name: 'Your resumes' }),
  ).toBeVisible()

  await page.getByRole('button', { name: /Sign out/ }).click()
  await expect(page.getByRole('heading', { name: 'Sign in to Resumate' })).toBeVisible()

  await page.goto('/resumes')
  await expect(page.getByRole('heading', { name: 'Sign in to Resumate' })).toBeVisible()
})

test('invalid login shows useful feedback', async ({ page }) => {
  await page.goto('/login')
  await page.getByLabel('Email').fill('nobody@example.com')
  await page.getByLabel('Password', { exact: true }).fill('WrongPassword123!')
  await page.getByRole('button', { name: 'Sign in' }).click()

  await expect(page.getByText('Invalid email or password')).toBeVisible()
})

test('resume create, edit, analysis, PDF export, and delete', async ({ page }) => {
  await registerAndSignIn(page)

  await page.getByRole('button', { name: 'Create resume' }).click()
  await page.getByLabel('Resume title').fill('E2E Python Engineer')
  await page.getByRole('button', { name: 'Save resume' }).click()

  await expect(page.getByText('E2E Python Engineer')).toBeVisible()
  await page.getByRole('link', { name: 'Open' }).click()
  await expect(page.getByRole('heading', { name: 'E2E Python Engineer' })).toBeVisible()

  await page
    .getByLabel('Professional summary')
    .fill('Backend engineer with Python, Django, REST API, and PostgreSQL experience.')
  await page.getByLabel('Skills').fill('Python, Django, PostgreSQL')
  await page.getByRole('button', { name: 'Save changes' }).click()
  await expect(page.getByText('Resume saved.')).toBeVisible()

  await page
    .getByLabel('Job description')
    .fill(
      'We need a Python engineer with Django, REST API, and PostgreSQL experience. You will build Python services, document REST endpoints, and improve our database schemas.',
    )
  await page.getByRole('button', { name: 'Analyze match' }).click()
  await expect(page.getByRole('heading', { name: 'Matched terms' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Missing terms' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Suggestions' })).toBeVisible()

  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download PDF' }).click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toMatch(/\.pdf$/)

  await page.goto('/resumes')
  await page.getByRole('button', { name: 'Delete' }).first().click()
  await page.locator('.resumes__confirm').getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByText('No resumes yet')).toBeVisible()
})

test('dark mode toggle persists on reload', async ({ page }) => {
  await registerAndSignIn(page)

  await page.getByRole('button', { name: 'Use dark theme' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')

  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
})
