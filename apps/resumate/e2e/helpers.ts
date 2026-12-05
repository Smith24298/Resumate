import { expect, type Page } from '@playwright/test'

export const E2E_PASSWORD = 'E2ePassw0rd!'

export function uniqueEmail(): string {
  const suffix = `${Date.now()}-${Math.floor(Math.random() * 100_000)}`
  return `playwright-${suffix}@example.test`
}

export async function registerUser(
  page: Page,
  fullName: string,
  email: string,
): Promise<void> {
  await page.goto('/register')
  await page.getByLabel('Full name').fill(fullName)
  await page.getByLabel('Email address').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(E2E_PASSWORD)
  await page.getByLabel('Confirm password', { exact: true }).fill(E2E_PASSWORD)

  const responsePromise = page.waitForResponse(
    (response) =>
      response.url().includes('/api/v1/auth/register') &&
      response.request().method() === 'POST',
  )
  await page.getByRole('button', { name: 'Create account' }).click()
  expect((await responsePromise).status()).toBe(201)
  await expect(page).toHaveURL('/dashboard')
  await expect(page.getByRole('heading', { name: 'Your resumes' })).toBeVisible()
}
