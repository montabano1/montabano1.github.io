import { expect, test, type Page } from '@playwright/test'

// Preview mode runs the production classifiers without downloading the tag or
// sending events to Google. No contact test can send a real message.
const events = (page: Page) => page.evaluate(() =>
  (window.dataLayer ?? []).map(command => Array.from(command as ArrayLike<unknown>))
    .filter(([cmd]) => cmd === 'event')
    .map(([, event, params]) => ({ event, ...(params as Record<string, string>) })))

test.beforeEach(async ({ page }) => {
  await page.route('https://portfolio-contact-eight.vercel.app/**', route => route.abort())
  await page.route(/google(tagmanager|[-.]analytics)\.com/, route => route.abort())
})

test('ordinary local visits are silent, including story and case study navigation', async ({ page }) => {
  for (const path of ['/#work-beleeg', '/beleeg/', '/paddlescreens/']) {
    await page.goto(path)
    await expect(page.locator('script[src*="googletagmanager"]')).toHaveCount(0)
    expect(await events(page)).toEqual([])
  }
})

test('a contact overlay pauses story engagement and returning does not double count', async ({ page }) => {
  await page.clock.install()
  await page.goto('/?analytics=preview#contact-signal')
  const open = page.getByRole('link', { name: 'Send a signal' })
  await open.click()
  await expect(page.getByRole('dialog', { name: 'Get in touch' })).toBeVisible()
  await page.clock.fastForward(9000)
  expect((await events(page)).filter(e => e.event === 'panel_engaged')).toHaveLength(0)
  await page.keyboard.press('Escape')
  await expect(open).toBeFocused()
  await page.clock.fastForward(9000)
  const visits = (await events(page)).filter(e => String(e.event).startsWith('panel_'))
  expect(visits.map(e => [e.event, e['panel']])).toEqual([
    ['panel_open', 'contact-signal'], ['panel_engaged', 'contact-signal'],
  ])
})

test('analytics attributes one story view per settled selection and one form success without field contents', async ({ page }) => {
  await page.goto('/?analytics=preview&secret=do_not_record&utm_source=portfolio_test')
  await page.locator('.hero-copy .primary').click()
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  const deck = page.locator('.type-rolodex')
  await deck.locator('[aria-current]').press('ArrowDown')
  await deck.locator('[aria-current]').press('ArrowDown')
  await page.getByRole('button', { name: 'Previous', exact: true }).click()
  await page.getByRole('link', { name: 'Send a signal' }).click()
  await expect(page.getByRole('heading', { name: 'Get in touch' })).toBeVisible()
  const send = page.getByRole('button', { name: 'Send message' })
  await send.click()
  await page.getByLabel('Name').fill('Confidential Visitor')
  await page.getByRole('textbox', { name: /Email/ }).fill('private@example.org')
  await page.getByRole('textbox', { name: 'Message' }).fill('Private note inside contact.')
  await page.route('https://portfolio-contact-eight.vercel.app/api/contact', route => route.fulfill({ json: { ok: true } }))
  await page.waitForTimeout(3100)
  await send.click()
  await expect(page.getByText('Message sent')).toBeVisible()
  const list = await events(page)
  expect(list.filter(e => e.event === 'panel_open').map(e => [e['panel'], e['method']])).toEqual([
    ['work-paddlescreens', 'explore'], ['work-beleeg', 'next'], ['craft-field', 'type_keyboard'],
    ['contact-resume', 'type_keyboard'], ['contact-signal', 'previous'],
  ])
  expect(list.filter(e => String(e.event).startsWith('contact_')).map(e => e.event))
    .toEqual(['contact_open', 'contact_validation', 'contact_start', 'contact_submit'])
  const commands = await page.evaluate(() => JSON.stringify(window.dataLayer))
  expect(commands).toContain('G-QX3J7BJKWZ')
  expect(commands).toContain('utm_source=portfolio_test')
  expect(commands).not.toMatch(/do_not_record|Confidential Visitor|private@example.org|Private note/i)
  await expect(page.locator('script[src*="googletagmanager"]')).toHaveCount(0)
})

test('case study reading, contents and outbound clicks are attributable', async ({ page }) => {
  await page.goto('/beleeg/?analytics=preview')
  const menu = page.getByText('Contents', { exact: true })
  await menu.click()
  await page.locator('.contents nav a').nth(2).click()
  await expect(page).toHaveURL(/#copilot$/)
  await expect.poll(() => events(page)).toContainEqual(expect.objectContaining({
    event: 'section_view', section_name: 'copilot', case_study: 'beleeg',
  }))
  await menu.click()
  await expect(page.locator('.contents a[aria-current]')).toHaveText(/lebrAIn/)
  await page.keyboard.press('Escape')
  await page.locator('.demo-banner').scrollIntoViewIfNeeded()
  await expect.poll(() => events(page)).toContainEqual(expect.objectContaining({
    event: 'case_study_read', case_study: 'beleeg',
  }))
  await page.locator('.demo-banner .cta').evaluate(link => link.addEventListener('click', event => event.preventDefault()))
  await page.locator('.demo-banner .cta').click()
  expect(await events(page)).toContainEqual(expect.objectContaining({
    event: 'project_visit', link_domain: 'beleeg.com', placement: 'footer', case_study: 'beleeg',
  }))
})

test('preview distinguishes a real replay start from a seek and a manual pause', async ({ page }) => {
  await page.goto('/?analytics=preview#work-paddlescreens')
  await page.getByRole('button', { name: 'Play replay' }).click()
  const replay = page.locator('.match-replay video')
  await expect.poll(() => replay.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(.1)
  await page.getByRole('button', { name: 'Pause replay' }).click()
  await page.getByRole('slider', { name: 'Replay position' }).press('End')
  await page.getByRole('button', { name: /switch to half speed/ }).click()
  const list = await events(page)
  expect(list.filter(e => e.event === 'replay_start')).toEqual([expect.objectContaining({
    video_title: 'match_overlay', panel: 'work-paddlescreens', method: 'manual', placement: 'story',
  })])
  expect(list.some(e => e.event === 'replay_progress')).toBe(false)
  expect(list.some(e => e.event === 'replay_speed')).toBe(true)
})
