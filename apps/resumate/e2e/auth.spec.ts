import { expect, test } from '@playwright/test'
import { E2E_PASSWORD, registerUser, uniqueEmail } from './helpers.js'

test('shows backend login errors and protects session routes', async ({ page }) => {
  await page.goto('/login')
  await page.getByLabel('Email address').fill('nobody@example.test')
  await page.getByLabel('Password', { exact: true }).fill('WrongPassword1!')

  const invalidResponse = page.waitForResponse(
    (response) =>
      response.url().includes('/api/v1/auth/login') &&
      response.request().method() === 'POST',
  )
  await page.getByRole('button', { name: 'Sign in' }).click()
  expect((await invalidResponse).status()).toBe(401)
  await expect(page.getByRole('alert')).toContainText('Invalid email or password')

  // The marketing landing page is public; the dashboard and editor are not.
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page).toHaveURL('/')

  for (const path of [
    '/dashboard',
    '/session',
    '/profile',
    '/resume/00000000-0000-0000-0000-000000000001',
  ]) {
    await page.goto(path)
    await expect(page).toHaveURL(/\/login$/)
    await expect(page.getByLabel('Email address')).toBeVisible()
  }
})

test('validates registration and reports duplicate accounts and invalid passwords', async ({
  page,
  browser,
}) => {
  const registrationRequests: string[] = []
  page.on('request', (request) => {
    if (
      request.url().includes('/api/v1/auth/register') &&
      request.method() === 'POST'
    ) {
      registrationRequests.push(request.url())
    }
  })

  await page.goto('/register')
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page.getByRole('alert')).toContainText('Please review')
  await expect(page.getByLabel('Full name')).toHaveAttribute('aria-invalid', 'true')
  expect(registrationRequests).toEqual([])

  await page.getByLabel('Full name').fill('   ')
  await page.getByLabel('Email address').fill(uniqueEmail())
  await page.getByLabel('Password', { exact: true }).fill(E2E_PASSWORD)
  await page.getByLabel('Confirm password', { exact: true }).fill(E2E_PASSWORD)
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page.getByLabel('Full name')).toHaveAttribute('aria-invalid', 'true')
  expect(registrationRequests).toEqual([])

  await page.getByLabel('Full name').fill('Test User')
  await page.getByLabel('Email address').fill('not-an-email')
  await page.getByLabel('Password', { exact: true }).fill('short')
  await page.getByLabel('Confirm password', { exact: true }).fill('short')
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page.getByRole('alert')).toContainText('Please review')
  await expect(page.getByLabel('Email address')).toHaveAttribute('aria-invalid', 'true')
  await expect(page.getByLabel('Password', { exact: true })).toHaveAttribute(
    'aria-invalid',
    'true',
  )
  expect(registrationRequests).toEqual([])

  const email = uniqueEmail()
  await page.getByLabel('Email address').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(E2E_PASSWORD)
  await page.getByLabel('Confirm password', { exact: true }).fill(E2E_PASSWORD)
  const createResponse = page.waitForResponse(
    (response) =>
      response.url().includes('/api/v1/auth/register') &&
      response.request().method() === 'POST',
  )
  await page.getByRole('button', { name: 'Create account' }).click()
  expect((await createResponse).status()).toBe(201)

  const duplicatePage = await browser.newPage()
  await duplicatePage.goto('/register')
  await duplicatePage.getByLabel('Full name').fill('Duplicate User')
  await duplicatePage.getByLabel('Email address').fill(email)
  await duplicatePage.getByLabel('Password', { exact: true }).fill(E2E_PASSWORD)
  await duplicatePage
    .getByLabel('Confirm password', { exact: true })
    .fill(E2E_PASSWORD)
  const duplicateResponse = duplicatePage.waitForResponse(
    (response) =>
      response.url().includes('/api/v1/auth/register') &&
      response.request().method() === 'POST',
  )
  await duplicatePage.getByRole('button', { name: 'Create account' }).click()
  expect((await duplicateResponse).status()).toBe(409)
  await expect(duplicatePage.getByRole('alert')).toContainText(/already registered/i)

  await duplicatePage.goto('/login')
  await duplicatePage.getByLabel('Email address').fill(email)
  await duplicatePage.getByLabel('Password', { exact: true }).fill('WrongPassword1!')
  const invalidLoginResponse = duplicatePage.waitForResponse(
    (response) =>
      response.url().includes('/api/v1/auth/login') &&
      response.request().method() === 'POST',
  )
  await duplicatePage.getByRole('button', { name: 'Sign in' }).click()
  expect((await invalidLoginResponse).status()).toBe(401)
  await expect(duplicatePage.getByRole('alert')).toContainText(
    'Invalid email or password',
  )
  await duplicatePage.close()
})

test('restores, refreshes, and signs out a real cookie session', async ({
  page,
  context,
}) => {
  const email = uniqueEmail()
  await registerUser(page, 'Session Tester', email)

  const cookies = await context.cookies()
  for (const name of ['access_token', 'refresh_token']) {
    const cookie = cookies.find((item) => item.name === name)
    expect(cookie, `missing ${name} cookie`).toBeDefined()
    expect(cookie?.httpOnly).toBe(true)
    expect(cookie?.sameSite).toBe('Lax')
    expect(cookie?.path).toBe('/')
  }
  expect(
    await page.evaluate(() =>
      [...Object.keys(localStorage), ...Object.keys(sessionStorage)].filter((key) =>
        /access_token|refresh_token/i.test(key),
      ),
    ),
  ).toEqual([])

  await page.goto('/session')
  await expect(
    page.getByRole('heading', { name: 'You are signed in, Session.' }),
  ).toBeVisible()

  await page.reload()
  await expect(
    page.getByRole('heading', { name: 'You are signed in, Session.' }),
  ).toBeVisible()

  const refreshResponse = page.waitForResponse(
    (response) =>
      response.url().includes('/api/v1/auth/refresh-token') &&
      response.request().method() === 'POST',
  )
  await page.getByRole('button', { name: 'Refresh session' }).click()
  expect((await refreshResponse).status()).toBe(200)
  await expect(page.getByRole('status')).toContainText('Session refreshed.')
  const refreshedCookies = await context.cookies()
  expect(
    refreshedCookies.find((cookie) => cookie.name === 'refresh_token')?.value,
  ).not.toBe(cookies.find((cookie) => cookie.name === 'refresh_token')?.value)

  const logoutResponse = page.waitForResponse(
    (response) =>
      response.url().includes('/api/v1/auth/logout') &&
      response.request().method() === 'POST',
  )
  await page.getByRole('button', { name: 'Sign out' }).click()
  expect((await logoutResponse).status()).toBe(200)
  await expect(page).toHaveURL(/\/login$/)

  await page.goto('/session')
  await expect(page).toHaveURL(/\/login$/)
  await expect(page.getByLabel('Email address')).toBeVisible()
  const remainingCookies = await context.cookies()
  expect(remainingCookies.some((cookie) => cookie.name === 'access_token')).toBe(false)
  expect(remainingCookies.some((cookie) => cookie.name === 'refresh_token')).toBe(false)

  await page.getByLabel('Email address').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(E2E_PASSWORD)
  const loginResponse = page.waitForResponse(
    (response) =>
      response.url().includes('/api/v1/auth/login') &&
      response.request().method() === 'POST',
  )
  await page.getByRole('button', { name: 'Sign in' }).click()
  expect((await loginResponse).status()).toBe(200)
  await expect(page).toHaveURL('/dashboard')
  await expect(page.getByRole('heading', { name: 'Your resumes' })).toBeVisible()
})
