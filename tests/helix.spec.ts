import { expect, test, type Page } from '@playwright/test'

async function expectLiveHelix(page: Page) {
  const renderer = await page.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl')
    const info = gl?.getExtension('WEBGL_debug_renderer_info')
    return info ? String(gl!.getParameter(info.UNMASKED_RENDERER_WEBGL)) : ''
  })
  test.skip(!renderer || /swiftshader|llvmpipe|software/i.test(renderer), 'needs hardware WebGL')
  await expect(page.locator('.molecular-canvas.is-ready')).toBeVisible()
  await expect(page.locator('.helix-placeholder')).toBeHidden()
}

test('helix responds to drag, pauses and opens a sequence', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('/')
  await expectLiveHelix(page)
  await page.getByRole('button', { name: 'Pause helix animation' }).click()
  const clip = { x: 800, y: 220, width: 400, height: 300 }
  const first = await page.screenshot({ clip, animations: 'disabled' })
  const bridge = page.locator('.hero [data-rung]').nth(6)
  await expect(bridge).toBeInViewport()
  const box = (await bridge.boundingBox())!
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  const initial = await bridge.evaluate((a) => a.style.getPropertyValue('--yaw'))
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 100, y, { steps: 8 })
  await page.mouse.up()
  await expect(page.locator('.is-grabbed')).toHaveCount(0)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect.poll(() => bridge.evaluate((a) => a.style.getPropertyValue('--yaw'))).not.toBe(initial)
  const after = await page.screenshot({ clip, animations: 'disabled' })
  expect(after.equals(first)).toBe(false)
  await page.getByRole('button', { name: 'Play helix animation' }).click()
  const row = page.locator('.hero .sequence-nav a[href="#work-paddlescreens"]')
  await page.keyboard.press('Tab')
  await row.focus()
  await expect(row.locator('.rung-name')).toHaveCSS('opacity', '1')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { level: 2, name: 'PaddleScreens' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(row).toBeFocused()
  expect(errors).toEqual([])
})

test('non-WebGL browsers retain the artwork and navigation', async ({ page }) => {
  await page.addInitScript(() => { Object.defineProperty(window, 'WebGLRenderingContext', { value: undefined }) })
  await page.goto('/')
  await expect(page.locator('.helix-placeholder')).toBeVisible()
  await expect(page.getByText('Drag to rotate')).toBeHidden()
  await page.locator('.connector-row[href="#contact-resume"]').click()
  await expect(page.getByRole('heading', { name: 'The full picture' })).toBeVisible()
})

test('case study diagrams have live playback controls', async ({ page }) => {
  for (const path of ['/paddlescreens/', '/beleeg/']) {
    await page.goto(path)
    await page.getByRole('button', { name: 'Pause diagram' }).click()
    await expect(page.getByRole('button', { name: 'Play diagram' })).toBeVisible()
    await page.getByRole('button', { name: 'Play diagram' }).click()
    await expect(page.getByRole('button', { name: 'Pause diagram' })).toBeVisible()
  }
})

test('the case study waits for a clear view of the match and respects a pause', async ({ page }) => {
  await page.setViewportSize({ width: 1350, height: 940 })
  await page.goto('/paddlescreens/')
  await page.evaluate(() => document.fonts.ready)
  const clip = page.locator('video').first()
  async function showFraction(fraction: number) {
    await clip.evaluate(async (video, amount) => {
      const rect = video.getBoundingClientRect()
      scrollTo({ top: scrollY + rect.top - innerHeight + amount * rect.height, behavior: 'instant' })
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    }, fraction)
  }
  await showFraction(.22)
  await expect(clip).toHaveJSProperty('paused', true)
  await showFraction(.75)
  await expect.poll(() => clip.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(0)
  await showFraction(.22)
  await expect(clip).toHaveJSProperty('paused', false)
  await showFraction(.75)
  await clip.evaluate((v: HTMLVideoElement) => v.pause())
  await showFraction(0)
  await showFraction(.75)
  await expect(clip).toHaveJSProperty('paused', true)
})

test('within a story the wave carries each inscription and the corresponding click target', async ({ page }) => {
  await page.goto('/#work-paddlescreens')
  await expectLiveHelix(page)
  await page.locator('.dna-story').evaluate(async node => {
    await Promise.all(node.getAnimations().map(animation => animation.finished))
  })
  await page.waitForFunction(() => !document.querySelector('.dna-story [data-rung][style*="--pulse"]'))
  const row = page.locator('.dna-story [href="#work-beleeg"]')
  await row.evaluate(node => {
    const center = (el: Element) => {
      const rect = el.getBoundingClientRect()
      return [rect.left + rect.width / 2, rect.top + rect.height / 2]
    }
    const [x, y] = center(node)
    const unit = node.parentElement!.clientWidth / 1000
    const watch = new MutationObserver(() => {
      const power = parseFloat(node.style.getPropertyValue('--pulse'))
      if (!(power > .35)) return
      const [a, b] = center(node)
      const [c, d] = center(node.querySelector('.rung-name')!)
      // The selected text faces the reader, centered on the moving anchor.
      node.dataset.motionCheck = JSON.stringify({
        distance: Math.hypot(x-a, y-b) / unit,
        expected: power * 20,
        centerError: Math.hypot(a-c, b-d),
      })
      watch.disconnect()
    })
    watch.observe(node, { attributes: true, attributeFilter: ['style'] })
  })
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await expect(row).toHaveAttribute('data-motion-check', /distance/)
  const result = JSON.parse((await row.getAttribute('data-motion-check'))!)
  expect(Math.abs(result.distance - result.expected)).toBeLessThan(.3)
  expect(result.centerError).toBeLessThan(1)
  await expect.poll(() => row.evaluate(node => node.style.translate)).toBe('')
})
