import { expect, test } from '@playwright/test'
import { E2E_PASSWORD, registerUser, uniqueEmail } from './helpers.js'

test('updates the profile and persists the appearance preference', async ({
  page,
}) => {
  const email = uniqueEmail()
  await registerUser(page, 'Profile Tester', email)

  await page.getByRole('link', { name: 'Account' }).click()
  await expect(page).toHaveURL(/\/profile$/)
  await expect(page.getByRole('heading', { name: 'Your profile' })).toBeVisible()

  const name = page.getByLabel('Full name')
  await name.fill('Renamed Tester')

  const updateResponse = page.waitForResponse(
    (response) =>
      response.url().includes('/api/v1/users/me') &&
      response.request().method() === 'PATCH',
  )
  await page.getByRole('button', { name: 'Save profile' }).click()
  expect((await updateResponse).status()).toBe(200)

  const preferenceResponse = page.waitForResponse(
    (response) =>
      response.url().includes('/api/v1/users/me/preferences') &&
      response.request().method() === 'PATCH',
  )
  await page.getByRole('button', { name: 'Dark' }).click()
  expect((await preferenceResponse).status()).toBe(200)
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')

  await page.reload()
  await expect(page.getByLabel('Full name')).toHaveValue('Renamed Tester')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
})

test('changes the password and requires a fresh sign-in', async ({ page }) => {
  const email = uniqueEmail()
  await registerUser(page, 'Password Tester', email)

  await page.getByRole('link', { name: 'Account' }).click()
  await expect(page.getByRole('heading', { name: 'Change password' })).toBeVisible()

  const newPassword = 'BrandNewPassw0rd!'
  await page.getByLabel('Current password').fill(E2E_PASSWORD)
  await page.getByLabel('New password', { exact: true }).fill(newPassword)
  await page.getByLabel('Confirm new password').fill(newPassword)

  const changeResponse = page.waitForResponse(
    (response) => response.url().includes('/api/v1/users/me/change-password'),
  )
  await page.getByRole('button', { name: 'Change password' }).click()
  expect((await changeResponse).status()).toBe(200)
  await expect(page).toHaveURL(/\/login$/)

  await page.getByLabel('Email address').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(newPassword)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL('/dashboard')
})

test('loads templates from the backend registry in the editor', async ({
  page,
}) => {
  await registerUser(page, 'Template Tester', uniqueEmail())

  await page.getByRole('button', { name: /Start with sample/ }).click()
  await expect(page).toHaveURL(/\/resume\//)

  const templateGroup = page.getByRole('group', { name: 'Template' })
  const technical = templateGroup.getByRole('button', { name: 'Technical' })
  await expect(technical).toBeVisible()
  await expect(
    templateGroup.getByRole('button', { name: 'Minimal ATS' }),
  ).toBeVisible()
  await expect(
    templateGroup.getByRole('button', { name: 'Professional' }),
  ).toBeVisible()

  await technical.click()
  await expect(technical).toHaveAttribute('aria-pressed', 'true')
})
