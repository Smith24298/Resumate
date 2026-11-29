import { expect, test, type Page } from '@playwright/test'
import { randomUUID } from 'node:crypto'

const PASSWORD = 'StrongPassword123!'

async function registerAndSignIn(page: Page): Promise<string> {
  const email = `e2e-${randomUUID()}@example.com`

  await page.goto('/register')
  await page.getByLabel('Full name').fill('Phase One User')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD)
  await page.getByRole('button', { name: 'Create account' }).click()

  await expect(page.getByText('Account created. Sign in to continue.')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Sign in to Resumate' })).toBeVisible()

  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('heading', { name: /signed in/i })).toBeVisible()

  return email
}

test('landing page connects the public Phase 1 routes', async ({ page }) => {
  await page.goto('/')
  await expect(
    page.getByRole('heading', { level: 1, name: /Build the resume this role/ }),
  ).toBeVisible()

  const navigation = page.getByRole('navigation', { name: 'Primary' })
  await expect(navigation.getByRole('link', { name: 'Log in' })).toHaveAttribute(
    'href',
    '/login',
  )
  await expect(
    navigation.getByRole('link', { name: 'Get started' }),
  ).toHaveAttribute('href', '/register')

  await navigation.getByRole('link', { name: 'Log in' }).click()
  await expect(page.getByRole('heading', { name: 'Sign in to Resumate' })).toBeVisible()

  await page.getByRole('link', { name: 'Back to home' }).click()
  await expect(
    page.getByRole('heading', { level: 1, name: /Build the resume this role/ }),
  ).toBeVisible()

  await page
    .getByRole('navigation', { name: 'Primary' })
    .getByRole('link', { name: 'Get started' })
    .click()
  await expect(
    page.getByRole('heading', { name: 'Create your account', exact: true }),
  ).toBeVisible()
})

test('registration and login display validation and backend errors', async ({
  page,
}) => {
  await page.goto('/register')
  await page.getByLabel('Full name').fill('A')
  await page.getByLabel('Email').fill('not-an-email')
  await page.getByLabel('Password', { exact: true }).fill('weak')
  await page.getByRole('button', { name: 'Create account' }).click()

  await expect(
    page.getByText('Enter a name between 2 and 100 characters.'),
  ).toBeVisible()
  await expect(page.getByText('Enter a valid email address.')).toBeVisible()
  await expect(page.getByText('Use between 8 and 128 characters.')).toBeVisible()

  await page.goto('/login')
  await page.getByLabel('Email').fill('nobody@example.com')
  await page.getByLabel('Password', { exact: true }).fill('WrongPassword123!')
  await page.getByRole('button', { name: 'Sign in' }).click()

  await expect(page.getByText('Invalid email or password')).toBeVisible()
})

test('registration, session restoration, and logout work with the backend', async ({
  page,
}) => {
  const email = await registerAndSignIn(page)
  await expect(page.getByText(email)).toBeVisible()

  await page.reload()
  await expect(page.getByRole('heading', { name: /signed in/i })).toBeVisible()

  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page.getByRole('heading', { name: 'Sign in to Resumate' })).toBeVisible()

  await page.goto('/session')
  await expect(page.getByRole('heading', { name: 'Sign in to Resumate' })).toBeVisible()
})

test('out-of-scope product routes are unavailable', async ({ page }) => {
  for (const path of [
    '/dashboard',
    '/resumes',
    '/resumes/example',
    '/analysis',
    '/profile',
  ]) {
    await page.goto(path)
    await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible()
    await expect(
      page.getByRole('link', { name: 'Back to home' }),
    ).toHaveAttribute('href', '/')
  }
})

test('Phase 1 pages fit mobile and tablet widths', async ({ page }) => {
  for (const viewport of [
    { width: 390, height: 844 },
    { width: 768, height: 1024 },
  ]) {
    await page.setViewportSize(viewport)

    for (const path of ['/', '/login', '/register']) {
      await page.goto(path)

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      )
      expect(overflow).toBeLessThanOrEqual(1)
    }
  }
})
