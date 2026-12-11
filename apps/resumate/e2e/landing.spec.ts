import { expect, test } from '@playwright/test'

test('public landing page renders, stays in the viewport, and is keyboard operable', async ({
  page,
}) => {
  const pageErrors: string[] = []
  const consoleErrors: string[] = []
  page.on('pageerror', (error) => pageErrors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text())
  })

  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'Your work deserves a document this considered.',
  )
  await expect(page.getByRole('link', { name: 'Get started' }).first()).toBeVisible()

  // The document gallery exposes a roving tab stop and arrow-key navigation.
  const resumeTab = page.getByRole('tab', { name: 'Resume' })
  await resumeTab.focus()
  await page.keyboard.press('ArrowRight')
  await expect(page.getByRole('tab', { name: 'Cover letter' })).toHaveAttribute(
    'aria-selected',
    'true',
  )
  await page.keyboard.press('End')
  await expect(page.getByRole('tab', { name: 'Portfolio' })).toHaveAttribute(
    'aria-selected',
    'true',
  )

  // The library demo filters real rows and reports an honest empty state.
  const search = page.getByLabel('Search documents')
  await search.fill('Northstar')
  await expect(
    page.getByRole('list', { name: 'Resume library' }).getByRole('button'),
  ).toHaveCount(1)
  await search.fill('no-such-document')
  await expect(page.getByText('No documents match')).toBeVisible()
  await search.fill('')

  for (const width of [320, 375, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    const overflow = await page.evaluate(() => {
      const doc = (
        globalThis as unknown as {
          document: {
            documentElement: { scrollWidth: number; clientWidth: number }
          }
        }
      ).document
      return {
        scrollWidth: doc.documentElement.scrollWidth,
        clientWidth: doc.documentElement.clientWidth,
      }
    })
    expect(overflow.scrollWidth, `horizontal overflow at ${width}px`).toBeLessThanOrEqual(
      overflow.clientWidth,
    )
  }

  expect(pageErrors).toEqual([])
  expect(consoleErrors).toEqual([])
})

test('keeps every section visible when reduced motion is requested', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')

  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  for (const name of [
    'A workspace built around the document, not the dashboard.',
    'Read the role. Then read yourself the way a hiring manager will.',
    "Don't rewrite your story. Make it legible.",
    'A library that behaves like one.',
    'Your documents stay yours.',
    'Put your best work forward.',
  ]) {
    const heading = page.getByRole('heading', { name })
    await heading.scrollIntoViewIfNeeded()
    await expect(heading).toBeVisible()
  }
})

test('mobile navigation opens, closes, and jumps to a product section', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')

  await page.getByRole('button', { name: 'Open navigation menu' }).click()
  await expect(page.getByRole('button', { name: 'Close navigation menu' })).toHaveAttribute(
    'aria-expanded',
    'true',
  )

  const mobileNav = page.getByRole('navigation', { name: 'Mobile navigation' })
  await expect(mobileNav).toBeVisible()
  await mobileNav.getByRole('link', { name: 'Product' }).click()

  await expect(page).toHaveURL(/#workspace$/)
  await expect(page.getByRole('button', { name: 'Open navigation menu' })).toHaveAttribute(
    'aria-expanded',
    'false',
  )
  await expect(page.locator('#workspace')).toBeInViewport()
})
