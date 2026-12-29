// Capture the same locally hosted fonts and helix poster as the portfolio.
// Run with a Vite server at BASE (defaults to the production preview).
import { chromium } from '@playwright/test'

const browser = await chromium.launch()
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, reducedMotion: 'reduce' })
  await page.goto(process.env.BASE ?? 'http://127.0.0.1:5300')
  await page.locator('.helix-placeholder').waitFor()
  await page.addStyleTag({ content: `
    .masthead nav, .talk, .hero-foot, .actions, .scene-tools, .sequence-nav { display: none; }
    .masthead .wrap { height: 112px; }
    .masthead .wrap::after { content: 'michaelmontalbano.com'; font: 15px var(--mono); color: var(--muted); }
    .hero > .wrap { min-height: 630px; padding-block: 114px 66px; }
    h1 { font-size: 104px; }
    .eyebrow { font-size: 15px; }
    .intro { font-size: 22px; max-width: 490px; }
    .molecular-canvas { width: 820px; }
  ` })
  await page.evaluate(async () => {
    await document.fonts.ready
    const image = new Image()
    image.src = '/media/helix.webp'
    await image.decode()
  })
  await page.screenshot({ path: 'public/og.jpg', type: 'jpeg', quality: 92, animations: 'disabled' })
} finally {
  await browser.close()
}
