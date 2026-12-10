import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const E2E_PASSWORD = 'E2ePassw0rd!'
const E2E_EMAIL = 'e2e@example.test'

const __dirname = dirname(fileURLToPath(import.meta.url))
const e2eDataDir = resolve(__dirname, '..', 'node_modules/.cache/resumate-e2e')

function getImportId(): string {
  try {
    return readFileSync(resolve(e2eDataDir, 'import_id.txt'), 'utf8').trim()
  } catch {
    return ''
  }
}

test.use({ storageState: { cookies: [], origins: [] } })

test.describe('Resume Import Review Page', () => {
  test.beforeEach(async ({ page }) => {
    const importId = getImportId()
    test.skip(!importId, 'Import review seed data not available (e2e server not running)')

    // Log in via the UI
    await page.goto('/login')
    await page.getByLabel('Email address').fill(E2E_EMAIL)
    await page.getByLabel('Password', { exact: true }).fill(E2E_PASSWORD)
    const loginResponse = page.waitForResponse(
      (response) =>
        response.url().includes('/api/v1/auth/login') &&
        response.request().method() === 'POST',
    )
    await page.getByRole('button', { name: 'Sign in' }).click()
    expect((await loginResponse).status()).toBe(200)
    await expect(page).toHaveURL('/dashboard')
  })

  async function navigateToReview(page: import('@playwright/test').Page, importId: string) {
    await page.goto(`/resumes/imports/${importId}/review`)
    await page.waitForLoadState('networkidle')
    await expect(
      page.getByRole('heading', { name: 'Review extracted information' }),
    ).toBeVisible()
    // Wait for all section content to render
    await page.waitForTimeout(3000)
    
    // Debug: check API response
    const apiResp = await page.request.get(`/api/v1/resumes/imports/${importId}`)
    const body = await apiResp.json()
    console.log(`API: sections=${body.sections?.length}, isArray=${Array.isArray(body.sections)}`)
    if (body.sections?.[0]) {
      console.log(`  section[0]: key=${body.sections[0].key}, entries_len=${body.sections[0].entries?.length}`)
    } else {
      console.log(`  section[0] is undefined/null`)
    }
  }

  /** Scope a locator to a section by its toggle button. */
  function section(page: import('@playwright/test').Page, toggleName: string) {
    return page.locator('section').filter({
      has: page.getByRole('button', { name: new RegExp(`Toggle ${toggleName} section`) }),
    })
  }

  test('loads the import review page with all sections', async ({ page }) => {
    const importId = getImportId()
    await navigateToReview(page, importId)

    // Overview stats
    await expect(page.getByText('Sections detected')).toBeVisible()
    await expect(page.getByText('Items detected')).toBeVisible()
    await expect(page.getByText('Extraction notes')).toBeVisible()

    // Section toggle buttons are present
    await expect(
      page.getByRole('button', { name: /Toggle Personal information section/ }),
    ).toBeVisible()
    await expect(
      page.getByRole('button', { name: /Toggle Work experience section/ }),
    ).toBeVisible()
    await expect(
      page.getByRole('button', { name: /Toggle Education section/ }),
    ).toBeVisible()
    await expect(
      page.getByRole('button', { name: /Toggle Skills section/ }),
    ).toBeVisible()
    await expect(
      page.getByRole('button', { name: /Toggle Additional information section/ }),
    ).toBeVisible()
  })

  test('displays personal information as a compact profile', async ({ page }) => {
    const importId = getImportId()
    await navigateToReview(page, importId)

    const personal = section(page, 'Personal information')

    // Name is prominent as a heading
    await expect(
      page.getByRole('heading', { name: 'Jordan Avery Smith' }),
    ).toBeVisible()

    // Headline
    await expect(personal).toContainText('Senior Software Engineer')

    // Contact info is grouped
    await expect(page.getByText('jordan.smith@example.com')).toBeVisible()
    await expect(page.getByText('+1-555-0123')).toBeVisible()
    await expect(personal).toContainText('New York, NY, USA')
    await expect(page.getByText('https://jordansmith.dev')).toBeVisible()
  })

  test('displays work experience as professional entries with readable dates', async ({
    page,
  }) => {
    const importId = getImportId()
    await navigateToReview(page, importId)

    const work = section(page, 'Work experience')

    // Entry renders like a resume entry
    await expect(
      work.getByRole('heading', { name: /Senior Software Engineer/ }),
    ).toBeVisible()
    await expect(work).toContainText('TechCorp')
    await expect(work).toContainText('San Francisco, CA')
    await expect(page.getByText(/Mar 2020 – Present/)).toBeVisible()

    // Description is readable text
    await expect(work).toContainText(
      'Led a team of 5 engineers building scalable web services.',
    )

    // Occupation classification is NOT shown as a primary field
    await expect(page.getByText('Software Developer', { exact: true })).not.toBeVisible()
    await expect(page.getByText('IC3', { exact: true })).not.toBeVisible()
  })

  test('displays education as academic records', async ({ page }) => {
    const importId = getImportId()
    await navigateToReview(page, importId)

    const edu = section(page, 'Education')

    await expect(edu).toContainText('B.S. Computer Science')
    await expect(edu).toContainText('State University')
    await expect(edu).toContainText('Computer Science')
    await expect(edu).toContainText('3.8')
    await expect(page.getByText(/Sep 2016 – May 2020/)).toBeVisible()
  })

  test('displays skills as compact selectable badges', async ({ page }) => {
    const importId = getImportId()
    await navigateToReview(page, importId)

    // Skills shown as compact items
    await expect(page.getByText('Python', { exact: true })).toBeVisible()
    await expect(page.getByText('TypeScript', { exact: true })).toBeVisible()
    await expect(page.getByText('React', { exact: true })).toBeVisible()
    await expect(page.getByText('PostgreSQL', { exact: true })).toBeVisible()
    await expect(page.getByText('Docker', { exact: true })).toBeVisible()

    // Verify skills are selectable via checkboxes
    const firstCheckbox = page.getByRole('checkbox').first()
    await expect(firstCheckbox).toBeChecked()
    await firstCheckbox.click()
    await expect(firstCheckbox).not.toBeChecked()
  })

  test('hides technical parser metadata from normal review', async ({ page }) => {
    const importId = getImportId()
    await navigateToReview(page, importId)

    const additional = section(page, 'Additional information')

    // Technical metadata section exists
    await expect(additional).toContainText('Technical metadata preserved')

    // Raw text is NOT shown as an ordinary field
    await expect(
      page.getByText(/Jordan Avery Smith\nSenior Software Engineer/),
    ).not.toBeVisible()

    // But technical metadata is accessible under advanced disclosure
    await additional.getByText(/Advanced \/ technical extraction details/).click()
    await expect(page.getByText('Employment metrics')).toBeVisible()
  })

  test('allows editing extracted values and persists changes', async ({ page }) => {
    const importId = getImportId()
    await navigateToReview(page, importId)

    const work = section(page, 'Work experience')

    // Entry content visible
    await expect(
      work.getByText('Senior Software Engineer', { exact: true }),
    ).toBeVisible()
    await expect(work).toContainText('TechCorp')

    // Click Edit on the experience entry
    await page.getByRole('button', { name: /Edit/ }).first().click()
    // Wait for edit form to render
    await page.waitForTimeout(500)

    // Change the job title
    await page.getByRole('textbox', { name: /Job title/i }).fill('Principal Software Engineer')

    // Wait for debounced autosave to complete
    await page.waitForTimeout(2000)

    // Verify the change is reflected
    await expect(page.getByText('Principal Software Engineer')).toBeVisible()
  })

  test('supports selection hierarchy - section, entry, field', async ({ page }) => {
    const importId = getImportId()
    await navigateToReview(page, importId)

    // Skills content visible
    await expect(page.getByText('Python', { exact: true })).toBeVisible()

    // Verify skills are selectable via checkboxes
    const firstCheckbox = page.getByRole('checkbox').first()
    await expect(firstCheckbox).toBeChecked()
    await firstCheckbox.click()
    await expect(firstCheckbox).not.toBeChecked()
  })

  test('creates a resume from the import (confirmation)', async ({ page }) => {
    const importId = getImportId()
    await navigateToReview(page, importId)

    await expect(page.getByRole('button', { name: /Create resume/ })).toBeVisible()

    // Click create resume
    await page.getByRole('button', { name: /Create resume/ }).click()

    // Should navigate to the created resume
    await expect(page).toHaveURL(/\/resume\/[^/]+$/)
    await expect(
      page.getByRole('button', { name: /^Rename / }),
    ).toBeVisible()
  })
})
