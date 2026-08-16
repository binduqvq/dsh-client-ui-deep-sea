#!/usr/bin/env node
/**
 * Capture the README screenshots for the ui-deep-sea plugin package.
 *
 * Drives a running DeepSeek Harness web instance (start one with
 * scripts/start-screenshot-server.ps1 — a fresh DSH_HOME, no history),
 * activates the Deepsea theme through the real Appearance settings row,
 * stirs the water with trusted pointer moves, and saves:
 *
 *   docs/screenshots/main-interface-zh.png / -en.png
 *   docs/screenshots/settings-panel-zh.png   / -en.png
 *   docs/screenshots/config-block-zh.png     / -en.png
 *   docs/screenshots/overview-zh.png         / -en.png
 *
 * Playwright is resolved from this package's node_modules, then from the
 * deepseek-harness monorepo pnpm store. Usage:
 *
 *   node scripts/capture-screenshots.mjs --url http://127.0.0.1:53210
 *
 * Options: --url, --out (default docs/screenshots), --viewport 1600x1000.
 */
import { createRequire } from 'node:module'
import { existsSync, mkdirSync, readdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = resolve(here, '..')

const argv = process.argv.slice(2)
function arg(name, fallback) {
  const index = argv.indexOf(name)
  if (index === -1 || index + 1 >= argv.length) return fallback
  return argv[index + 1]
}

const config = {
  url: arg('--url', process.env.DSH_SHOT_URL ?? 'http://127.0.0.1:53210'),
  outDir: resolve(root, arg('--out', 'docs/screenshots')),
  viewport: (arg('--viewport', '1600x1000')).split('x').map(Number),
}

function findPlaywrightPackageJson() {
  const candidates = []
  const local = join(root, 'node_modules', 'playwright', 'package.json')
  if (existsSync(local)) candidates.push(local)
  const mono = process.env.DEEPSEEK_HARNESS_ROOT ?? 'D:/Code/deepseek-harness'
  const pnpmDir = join(mono, 'node_modules', '.pnpm')
  if (existsSync(pnpmDir)) {
    for (const name of readdirSync(pnpmDir)) {
      if (/^playwright@/.test(name)) {
        candidates.push(join(pnpmDir, name, 'node_modules', 'playwright', 'package.json'))
      }
    }
  }
  return candidates.find(existsSync)
}

function loadPlaywright() {
  const packageJson = findPlaywrightPackageJson()
  if (!packageJson) {
    throw new Error(
      'playwright is not installed. Run `npm install -D playwright` in this package, '
      + 'or set DEEPSEEK_HARNESS_ROOT to a deepseek-harness checkout that has it.',
    )
  }
  return createRequire(packageJson)('playwright')
}

const { chromium } = loadPlaywright()
mkdirSync(config.outDir, { recursive: true })

const browser = await chromium.launch({ channel: 'msedge', headless: true })
const page = await browser.newPage({ viewport: { width: config.viewport[0], height: config.viewport[1] } })

/**
 * Close every onboarding dialog that is not the settings shell. The API-key
 * step re-mounts behind the settings panel, so this must run again after
 * opening settings; DOM .click() ignores stacking order.
 */
async function dismissOnboarding() {
  return page.evaluate(() => {
    const dialogs = [...document.querySelectorAll('[role="dialog"][aria-label]')]
    let clicked = ''
    for (const dialog of dialogs) {
      const buttons = [...dialog.querySelectorAll('button')]
      const later = buttons.find(button => /稍后|Skip|Later/.test(button.textContent ?? ''))
      const next = buttons.find(button => /继续|下一步|知道了|完成|Continue|Next|Got it|Done/.test(button.textContent ?? ''))
      const target = later ?? next
      if (target) {
        target.click()
        clicked = (target.textContent ?? '').trim()
        break
      }
    }
    return clicked
  })
}

async function dialogState() {
  return page.evaluate(() => [...document.querySelectorAll('[role="dialog"]')].map(dialog => ({
    label: dialog.getAttribute('aria-label'),
    modal: dialog.getAttribute('aria-modal'),
  })))
}

/** Dismiss onboarding dialogs until only the settings shell (if any) remains. */
async function ensureOnlySettings() {
  for (let attempt = 0; attempt < 6; attempt++) {
    const dialogs = await dialogState()
    if (dialogs.every(dialog => dialog.label === null)) return
    await dismissOnboarding()
    await page.waitForTimeout(500)
  }
  throw new Error(`an onboarding dialog survives: ${JSON.stringify(await dialogState())}`)
}

/** Dismiss onboarding dialogs until none remain at all. */
async function ensureNoDialogs() {
  for (let attempt = 0; attempt < 6; attempt++) {
    const dialogs = await dialogState()
    if (dialogs.length === 0) return
    await dismissOnboarding()
    await page.keyboard.press('Escape').catch(() => {})
    await page.waitForTimeout(500)
  }
  throw new Error(`a dialog survives the close path: ${JSON.stringify(await dialogState())}`)
}

async function openSettings() {
  await page.evaluate(() => document.querySelector('button[aria-haspopup="dialog"]')?.click())
  await page.waitForSelector('[role="dialog"][aria-modal="true"]:not([aria-label])', { timeout: 15000 })
  await page.waitForTimeout(500)
}

async function closeSettings() {
  await page.keyboard.press('Escape')
  await page.waitForTimeout(600)
  await dismissOnboarding()
  await page.waitForTimeout(400)
}

async function activateDeepSea() {
  const clicked = await page.evaluate(() => {
    const cube = [...document.querySelectorAll('[role="dialog"] button[aria-pressed]')]
      .find(button => /深海|Deepsea/.test(button.textContent ?? ''))
    if (!cube) return false
    cube.click()
    return true
  })
  if (!clicked) throw new Error('the Deepsea theme cube was not found in the Appearance row')
  await page.waitForFunction(
    () => document.documentElement.classList.contains('dsh-deep-sea'),
    { timeout: 10000 },
  )
  await page.waitForFunction(
    () => document.querySelectorAll('canvas').length >= 2,
    { timeout: 10000 },
  )
  await page.waitForTimeout(1200)
}

async function switchLocale(locale) {
  const menuButton = page.locator('[role="dialog"][aria-modal="true"] button[aria-haspopup="menu"]').first()
  if (await menuButton.count() === 0) throw new Error('the language selector was not found')
  await menuButton.evaluate(button => button.click())
  await page.waitForSelector('[role="menuitem"]', { timeout: 5000 })
  await page.evaluate((id) => {
    const item = [...document.querySelectorAll('[role="menuitem"]')]
      .find(node => (node.textContent ?? '').trim() === id)
    item?.click()
  }, locale === 'en' ? 'English' : '中文')
  await page.waitForTimeout(1200)
}

async function stirWater() {
  const paths = [
    [520, 340], [700, 300], [860, 360], [1020, 300], [1160, 380],
    [1000, 470], [820, 430], [640, 480], [520, 430], [760, 540],
  ]
  for (const [x, y] of paths) {
    await page.mouse.move(x, y, { steps: 6 })
    await page.waitForTimeout(45)
  }
  await page.waitForTimeout(2400)
}

function clipFor(rect, padding = 10) {
  const x = Math.max(0, Math.round(rect.x - padding))
  const y = Math.max(0, Math.round(rect.y - padding))
  return { x, y, width: Math.round(rect.width + padding * 2), height: Math.round(rect.height + padding * 2) }
}

async function captureConfigBlock(suffix) {
  const rect = await page.evaluate(() => {
    const dialog = document.querySelector('[role="dialog"][aria-modal="true"]:not([aria-label])')
    if (!dialog) return null
    const matches = [...dialog.querySelectorAll('*')].filter(node =>
      /^(深海主题配置|Deepsea theme configuration)/.test(node.textContent?.trim() ?? '')
      && node.children.length > 0,
    )
    const title = matches[matches.length - 1]
    if (!title) return null
    const box = title.getBoundingClientRect()
    return { x: box.x, y: box.y, width: box.width, height: box.height }
  })
  if (!rect) throw new Error('the Deepsea configuration block was not found in the settings panel')
  await page.screenshot({
    path: join(config.outDir, `config-block-${suffix}.png`),
    clip: clipFor(rect),
  })
}

async function captureOverview(lang) {
  const mockupUrl = `file:///${join(root, 'docs', 'mockups', 'overview.html').replaceAll('\\', '/')}?lang=${lang}`
  await page.goto(mockupUrl, { waitUntil: 'networkidle', timeout: 30000 })
  await page.waitForTimeout(400)
  await page.screenshot({ path: join(config.outDir, `overview-${lang}.png`) })
}

// Boot sequence: the UI defaults to zh, so capture zh first, then switch to
// en through the real Language row (the Deepsea rows re-register live).
await page.goto(config.url, { waitUntil: 'domcontentloaded', timeout: 60000 })
await page.waitForSelector('button[aria-haspopup="dialog"]', { timeout: 30000 })
await page.waitForTimeout(1000)
await dismissOnboarding()
await page.waitForTimeout(500)

await openSettings()
await ensureOnlySettings()
await activateDeepSea()

await page.screenshot({ path: join(config.outDir, 'settings-panel-zh.png') })
await captureConfigBlock('zh')

await switchLocale('en')
await ensureOnlySettings()
await page.screenshot({ path: join(config.outDir, 'settings-panel-en.png') })
await captureConfigBlock('en')

await closeSettings()
await ensureNoDialogs()
await stirWater()
await page.screenshot({ path: join(config.outDir, 'main-interface-en.png') })

// Back to zh for the Chinese main-interface shot (water stays alive).
await openSettings()
await switchLocale('zh')
await ensureOnlySettings()
await closeSettings()
await ensureNoDialogs()
await stirWater()
await page.screenshot({ path: join(config.outDir, 'main-interface-zh.png') })

await captureOverview('en')
await captureOverview('zh')

await browser.close()
console.log(`screenshots written to ${config.outDir}`)
