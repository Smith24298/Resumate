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
    page.getByRole('heading', { level: 1, name: /Build a professional resume/ }),
  ).toBeVisible()

  const navigation = page.getByRole('navigation', { name: 'Primary' })
  await expect(navigation.getByRole('link', { name: 'Sign in' })).toHaveAttribute(
    'href',
    '/login',
  )
  await expect(
    navigation.getByRole('link', { name: 'Get started' }),
  ).toHaveAttribute('href', '/register')

  await navigation.getByRole('link', { name: 'Sign in' }).click()
  await expect(page.getByRole('heading', { name: 'Sign in to Resumate' })).toBeVisible()

  await page.getByRole('link', { name: 'Back to home' }).click()
  await expect(
    page.getByRole('heading', { level: 1, name: /Build a professional resume/ }),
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
  await expect(page.getByLabel('Password', { exact: true })).toHaveAttribute(
    'aria-describedby',
    'password-hint',
  )

  await page.getByLabel('Full name').fill('A')
  await page.getByLabel('Email').fill('not-an-email')
  await page.getByLabel('Password', { exact: true }).fill('weak')
  await page.getByRole('button', { name: 'Create account' }).click()

  await expect(
    page.getByText('Enter a name between 2 and 100 characters.'),
  ).toBeVisible()
  await expect(page.getByText('Enter a valid email address.')).toBeVisible()
  await expect(page.getByText('Use between 8 and 128 characters.')).toBeVisible()

  await page.getByLabel('Full name').fill('Taylor Reed')
  await expect(
    page.getByText('Enter a name between 2 and 100 characters.'),
  ).toHaveCount(0)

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

test('theme preference can be changed and persists', async ({ page }) => {
  await page.goto('/')

  await page.getByRole('button', { name: 'Switch to dark theme' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(page.locator('body')).toHaveCSS(
    'background-color',
    'rgb(12, 16, 22)',
  )
  await expect(page.locator('.rm-hero .rm-button--primary')).toHaveCSS(
    'color',
    'rgb(11, 16, 32)',
  )

  await page
    .getByRole('navigation', { name: 'Primary' })
    .getByRole('link', { name: 'Sign in' })
    .click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(
    page.getByRole('button', { name: 'Switch to light theme' }),
  ).toBeVisible()

  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')

  await page.getByRole('button', { name: 'Switch to light theme' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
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

test('Phase 1 pages fit required viewport widths', async ({ page }) => {
  const viewports = [
    { width: 360, height: 640 },
    { width: 375, height: 812 },
    { width: 430, height: 932 },
    { width: 768, height: 1024 },
    { width: 1366, height: 768 },
    { width: 1920, height: 1080 },
  ]

  for (const viewport of viewports) {
    await page.setViewportSize(viewport)

    for (const path of ['/', '/login', '/register']) {
      await page.goto(path)

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      )
      expect(overflow, `${path} at ${viewport.width}px`).toBeLessThanOrEqual(1)
    }
  }
})
