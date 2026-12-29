import { expect, test } from '@playwright/test'

test('opens a résumé sequence and returns to the helix', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))

  await page.goto('/')
  await expect(page.getByRole('heading', { name: /Michael Montalbano/i })).toBeVisible()

  await expect(page.getByRole('link', { name: /View résumé/i })).toHaveAttribute(
    'href',
    '/resume.pdf',
  )

  const sequenceLinks = page.getByRole('navigation', {
    name: 'Explore résumé sequences',
  }).getByRole('link')
  await expect(sequenceLinks).toHaveCount(14)

  await sequenceLinks.filter({ hasText: 'Capital One' }).click()
  await expect(page.getByRole('heading', { name: 'Leading account opening' })).toBeVisible()
  await expect(page).toHaveURL(/#experience-capital-one$/)

  await page.keyboard.press('Escape')
  await expect(page).not.toHaveURL(/#experience-capital-one$/)
  await expect(page.getByRole('heading', { name: 'Leading account opening' })).toBeHidden({
    timeout: 10_000,
  })
  expect(errors).toEqual([])
})

test('keeps contact reachable without interacting with WebGL', async ({ page }) => {
  await page.goto('/')
  await page.locator('.sequence-nav').getByRole('link', { name: 'Résumé · Contact' }).click()
  await expect(page.getByRole('heading', { name: 'The full picture' })).toBeVisible()
  await page.getByRole('button', { name: /Next/ }).click()
  await expect(page.getByRole('heading', { name: 'Build together' })).toBeVisible({
    timeout: 10_000,
  })
  await page.getByRole('button', { name: /Next/ }).click()
  await expect(page.getByRole('heading', { name: 'Send a signal' })).toBeVisible({
    timeout: 10_000,
  })
  await page.getByRole('link', { name: 'Send a signal' }).click()
  await expect(page.getByRole('heading', { name: 'Get in touch' })).toBeVisible()
  await expect(page.getByRole('dialog', {name: 'Get in touch'}).getByRole('link', { name: 'montabano1@gmail.com' })).toHaveAttribute(
    'href',
    'mailto:montabano1@gmail.com',
  )
})

test('serves the PaddleScreens case study', async ({ page }) => {
  await page.goto('/paddlescreens/index.html')
  await expect(page.getByRole('heading', { name: /Cameras on the court/i })).toBeVisible()
  await expect(page.getByRole('link', { name: /Try the live demo/i }).first()).toHaveAttribute(
    'href',
    'https://www.paddlescreens.com/demo',
  )
  await expect(page.getByRole('img', { name: /Real tracking from the match/i })).toBeVisible()
  await expect(page.getByRole('img', { name: /solved challenge/i })).toBeVisible()
})

test('deep link opens the PaddleScreens panel with case-study links', async ({ page }) => {
  await page.goto('/#work-paddlescreens')
  await expect(page.getByRole('heading', { level: 2, name: 'PaddleScreens' })).toBeVisible()
  await expect(page.getByRole('link', { name: /Read the case study/i })).toHaveAttribute(
    'href',
    '/paddlescreens/',
  )
  await expect(page.getByRole('link', { name: /Try the live demo/i }).first()).toHaveAttribute(
    'href',
    'https://www.paddlescreens.com/demo',
  )
  const clip = page.getByLabel(/real tracking from a PaddleScreens match/i)
  await expect(clip).toHaveAttribute('src', '/media/paddlescreens-overlay.mp4')
  await expect(clip).toHaveJSProperty('paused', true)
  await expect(page.getByRole('dialog').locator('[aria-current="step"]:visible')).toHaveText('PaddleScreens')
  const slider = page.getByRole('slider', { name: 'Replay position' })
  await expect(slider).toBeEnabled()
  await slider.focus()
  await page.keyboard.press('ArrowRight')
  await expect(page).toHaveURL(/#work-paddlescreens$/)
  await expect.poll(() => clip.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeCloseTo(1 / 30, 3)
  await page.getByRole('button', { name: /switch to half speed/ }).click()
  await expect(clip).toHaveJSProperty('playbackRate', .5)
  await page.getByRole('button', { name: 'Play replay' }).click()
  await expect(clip).toHaveJSProperty('paused', false)
  await page.getByRole('button', { name: 'Pause replay' }).click()
  await expect(clip).toHaveJSProperty('paused', true)
})

test('serves the Beleeg case study and links it from its panel', async ({ page }) => {
  await page.goto('/beleeg/index.html')
  await expect(page.getByRole('heading', { name: /An AI that runs your league/i })).toBeVisible()
  await expect(page.getByRole('img', { name: /action registry/i })).toBeVisible()

  await page.goto('/#work-beleeg')
  await expect(page.getByRole('heading', { level: 2, name: 'Beleeg' })).toBeVisible()
  await expect(page.getByRole('link', { name: /Read the case study/i })).toHaveAttribute('href', '/beleeg/')
  await expect(page.getByRole('link', { name: /Visit beleeg\.com/i })).toHaveAttribute(
    'href',
    'https://beleeg.com',
  )
})

test('preserves reading position and keyboard focus when paging through work', async ({ page }) => {
  await page.goto('/')
  const mobileMenu = page.getByRole('button', { name: 'Open menu' })
  if (await mobileMenu.isVisible()) await mobileMenu.click()
  await page.getByRole('navigation', { name: 'Main navigation' }).getByText('Work', { exact: true }).click()
  const project = page.locator('.project-copy').first()
  await project.evaluate((link) => link.scrollIntoView({ block: 'center' }))
  await project.focus()
  const before = await page.evaluate(() => scrollY)
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('ArrowRight')
  await expect(page).toHaveURL(/#work-beleeg$/)
  await page.keyboard.press('ArrowLeft')
  await expect(page).toHaveURL(/#work-paddlescreens$/)
  await page.goBack()
  await expect(page).toHaveURL(/#work$/)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(project).toBeFocused()
  await expect(project).toBeInViewport()
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(before)
})

test('Escape closes only the frontmost dialog', async ({ page }) => {
  await page.goto('/#contact-signal')
  const open = page.getByRole('link', { name: 'Send a signal' })
  await open.click()
  await expect(page.getByRole('dialog', { name: 'Get in touch' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(open).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page).toHaveURL(/\/$/)
})

test('validates contact locally and keeps the draft on a failed send', async ({ page }) => {
  let requests = 0
  await page.route('https://portfolio-contact-eight.vercel.app/api/contact', (route) => {
    requests++
    return route.fulfill(requests === 1 ? { status: 502, json: { error: 'send_failed' } } : { json: { ok: true } })
  })
  await page.goto('/#contact')
  const send = page.getByRole('button', { name: 'Send message' })
  await send.click()
  await expect(page.getByLabel('Name')).toBeFocused()
  expect(requests).toBe(0)
  await page.getByLabel('Name').fill('Test')
  await page.getByRole('textbox', { name: /Email/ }).fill('test@example.org')
  const message = page.getByRole('textbox', { name: 'Message' })
  await message.fill('This is a local test.')
  await page.waitForTimeout(3100)
  await send.click()
  await expect(page.getByRole('alert')).toContainText('didn’t send')
  await expect(message).toHaveValue('This is a local test.')
  await send.click()
  await expect(page.getByText('Message sent')).toBeVisible()
  expect(requests).toBe(2)
})

test('case studies support section jumps, static diagrams and user-initiated video', async ({ page }) => {
  for (const path of ['/paddlescreens/', '/beleeg/']) {
    await page.goto(path)
    expect(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(true)
    await expect(page.locator('video[autoplay], video:not([controls])')).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Pause diagram' })).toHaveCount(0)
    await page.getByText('Contents', { exact: true }).click()
    const links = page.getByRole('navigation', { name: 'Case study contents' }).getByRole('link')
    await expect(links).toHaveCount(7)
    await links.last().click()
    await expect(page.getByRole('heading', { name: 'How it was built' })).toBeInViewport()
    await expect(links.last()).toBeHidden()
    await expect(page.locator('.top-bar .back')).toHaveAttribute('href', '/#work')
  }
})

test('the mobile menu works at the narrowest supported layout', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('/')
  await page.getByRole('button', { name: 'Open menu' }).click()
  await page.getByRole('navigation', { name: 'Main navigation' }).getByText('About').click()
  await expect(page.getByRole('heading', { name: /About me/ })).toBeInViewport()
  await expect(page.getByRole('button', { name: 'Open menu' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
})

test('Back closes contact and preserves the underlying résumé panel', async ({ page }) => {
  await page.goto('/#contact-signal')
  await page.getByRole('link', { name: 'Send a signal' }).click()
  await expect(page).toHaveURL(/#contact$/)
  await page.goBack()
  await expect(page.getByRole('dialog', { name: 'Get in touch' })).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Send a signal' })).toBeVisible()
  await expect(page).toHaveURL(/#contact-signal$/)
})

test('the crossbars and the pager share one persistent story panel', async ({ page }) => {
  await page.goto('/')
  await page.locator('.hero [href="#experience-capital-one"]').click()
  const dialog = page.getByRole('dialog')
  const timeline = await dialog.locator('.fig-highlight').elementHandle()
  await dialog.getByRole('button', { name: 'Next' }).click()
  await expect(dialog.getByRole('heading', { name: 'Shipping the future' })).toBeVisible()
  expect(await timeline?.evaluate((node) => node.isConnected)).toBe(true)
  await expect(dialog.locator('[aria-current="step"]:visible')).toHaveText('Meta')
  const bar = dialog.locator('[href="#work-paddlescreens"]')
  if (await bar.isVisible()) {
    const panel = await dialog.elementHandle()
    await bar.click()
    await expect(dialog.getByRole('heading', { name: 'PaddleScreens' })).toBeVisible()
    expect(await panel?.evaluate((node) => node.isConnected)).toBe(true)
    await expect(bar).toHaveAttribute('aria-current', 'step')
  }
})

test('keeps every sibling named and highlights only the current project', async ({ page }) => {
  await page.goto('/#work-paddlescreens')
  const dialog = page.getByRole('dialog')
  const labels = dialog.locator('[data-related] .rung-name:visible, .category-links button:visible')
  const projects = ['PaddleScreens', 'Beleeg', 'RecruitPlan', 'Tutorius Math']
  await expect(labels).toHaveText(projects)
  for (let i = 0; i < projects.length; i++) {
    const label = labels.nth(i)
    await expect(label).toHaveCSS('opacity', '1')
    await label.click()
    await expect(dialog.getByRole('heading', { name: projects[i] })).toBeVisible()
    await expect(dialog.locator('[aria-current="step"]:visible')).toHaveText(projects[i])
  }
})

test('the type Rolodex keeps the last item in each type in the same panel', async ({ page }) => {
  await page.goto('/#work-beleeg')
  const dialog = page.getByRole('dialog')
  const panel = await dialog.elementHandle()
  const deck = dialog.getByRole('navigation', { name: 'Browse by type' })
  const current = deck.locator('[aria-current]')
  await expect(current).toHaveAccessibleName(/Selected work/)
  await deck.getByRole('button', { name: 'Experience' }).click()
  await expect(page).toHaveURL(/#experience-capital-one$/)
  await dialog.getByRole('button', { name: 'Next' }).click()
  await expect(page).toHaveURL(/#experience-meta$/)
  await current.click()
  await expect(deck.getByRole('button')).toHaveCount(4)
  await deck.getByRole('button', { name: /Capabilities/ }).click()
  await expect(page).toHaveURL(/#craft-field$/)
  await current.press('ArrowUp')
  await expect(page).toHaveURL(/#work-beleeg$/)
  await current.press('ArrowUp')
  await expect(page).toHaveURL(/#experience-meta$/)
  await expect(dialog.locator('[aria-current="step"]:visible')).toHaveText('Meta')
  await current.press('ArrowUp')
  await expect(page).toHaveURL(/#contact-resume$/)
  await expect(current).toHaveAccessibleName(/Contact/)
  expect(await panel?.evaluate((node) => node.isConnected)).toBe(true)
})

test('the expanded type picker supports keyboard selection and dismisses independently', async ({ page }) => {
  await page.goto('/#work-paddlescreens')
  const deck = page.getByRole('navigation', { name: 'Browse by type' })
  const current = deck.locator('[aria-current]')
  await current.press('Enter')
  await expect(current).toHaveAttribute('aria-expanded', 'true')
  await page.keyboard.press('ArrowDown')
  await expect(deck.getByRole('button', { name: /Capabilities/ })).toBeFocused()
  await expect(page).toHaveURL(/#work-paddlescreens$/)
  await page.keyboard.press('Escape')
  await expect(current).toBeFocused()
  await expect(current).toHaveAttribute('aria-expanded', 'false')
  await page.keyboard.press('Space')
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/#experience-capital-one$/)
  await current.click()
  await page.getByRole('dialog').getByRole('heading').click()
  await expect(current).toHaveAttribute('aria-expanded', 'false')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('dragging through a full turn previews each type and navigates only on release', async ({ page, isMobile }) => {
  await page.goto('/#work-beleeg')
  const deck = page.getByRole('navigation', { name: 'Browse by type' })
  const step = await deck.evaluate(node => parseFloat(getComputedStyle(node).getPropertyValue('--step')))
  const card = (await deck.locator('[aria-current]').boundingBox())!
  const x = card.x + card.width / 2
  const y = card.y + card.height / 2
  const session = isMobile ? await page.context().newCDPSession(page) : null
  if (session) {
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
  } else {
    await page.mouse.move(x, y)
    await page.mouse.down()
  }
  const names = ['Experience', 'Contact', 'Capabilities', 'Selected work', 'Experience']
  for (const [i, name] of names.entries()) {
    const nextY = y + step * (i + 1)
    if (session) {
      await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: nextY }] })
    } else {
      await page.mouse.move(x, nextY, { steps: 3 })
    }
    const front = deck.locator('[data-slot="0"]')
    await expect(front.locator('span')).toHaveText(name)
    const tint = await front.evaluate(node => node.style.getPropertyValue('--type'))
    await expect(page.locator('.molecular-canvas')).toHaveCSS('--strand-tint', tint)
    await expect(page).toHaveURL(/#work-beleeg$/)
  }
  if (session) {
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  } else {
    await page.mouse.up()
  }
  await expect(page).toHaveURL(/#experience-capital-one$/)
  await expect(deck).toHaveAttribute('data-open', 'false')
  await expect(deck.locator('[aria-current]')).toHaveAccessibleName(/Experience/)
})

test('the wheel wraps both ways and resets its preview when the pointer leaves', async ({ page }) => {
  await page.goto('/#work-beleeg')
  const deck = page.getByRole('navigation', { name: 'Browse by type' })
  const art = page.locator('.molecular-canvas')
  const center = deck.locator('[aria-current]')
  const prev = deck.locator('[data-slot="-1"]')
  await prev.hover()
  await expect(art).toHaveCSS('--strand-tint', await prev.evaluate(node => node.style.getPropertyValue('--type')))
  await page.mouse.move(0, 0)
  await expect(art).toHaveCSS('--strand-tint', await center.evaluate(node => node.style.getPropertyValue('--type')))
  await center.hover()
  // Chromium's emulated mouse injects physical pixels while the wheel
  // receives CSS pixels, including on high-density mobile screens.
  const row = 70 * await page.evaluate(() => window.devicePixelRatio)
  await page.mouse.wheel(0, 3 * row)
  await expect(page).toHaveURL(/#experience-capital-one$/)
  await page.mouse.wheel(0, -5 * row)
  await expect(page).toHaveURL(/#contact-resume$/)
  await page.mouse.wheel(0, 2 * row)
  await expect(page).toHaveURL(/#work-beleeg$/)
})
