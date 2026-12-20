/**
 * Screenshots pages of the production build at 1440×900: the full page
 * (scrolled to the top first), or just the viewport while a modal side panel
 * or dialog is open.
 *
 *   bun scripts/shoot.ts <key> <path> [action...] [<path> [action...]]...
 *
 *   bun scripts/shoot.ts usage /usage
 *   bun scripts/shoot.ts settings /settings "click:Dark" /settings/engines
 *
 * Output defaults to vigiliaboard-ui/ in the system temporary directory.
 * Set VIGILIABOARD_SCRATCH to choose another root. Each key (lowercase
 * letters, digits, dashes) builds in dist-<key>/ and gets its own free port.
 * The run empties shots2/<key>/ and writes NN-<slug>.png in argument order.
 *
 * A path starts with "/". The actions after it run in order, after the page
 * loads and before its screenshot. Quote an action that has spaces.
 *   click:<name>        click the button, link, tab, radio, option, menu item,
 *                       checkbox or switch named exactly <name>; else the
 *                       element whose aria-label is exactly <name> (a chart
 *                       bar: "Critical: 3"); else the element whose text is
 *                       exactly <name>
 *   hover:<name>        hover it (same lookup), e.g. to show a chart tooltip
 *   fill:<label>=<text> type into the field labelled exactly <label>
 *   press:<key>         press a key (Escape, Enter, ArrowDown, …)
 *   wait:<text>         wait until text containing <text> is visible; fails after 5 s
 *   wait:<ms>           wait this many milliseconds
 *   width:<px>          resize the viewport to this width (height stays 900)
 *
 * Exits 1 when a page logs a console error, throws, has a failed request or
 * an HTTP status of 400 or more, or when an action fails. The images are
 * still written, so you can look at what went wrong.
 */
import { spawn } from 'node:child_process'
import { tmpdir } from 'node:os'
import { existsSync, mkdirSync, readFileSync, rmSync, statSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { extname, join, normalize } from 'node:path'
import { chromium, type Locator, type Page } from 'playwright'

const root = join(import.meta.dirname, '..')
export const SCRATCH = process.env.VIGILIABOARD_SCRATCH ?? join(tmpdir(), 'vigiliaboard-ui')
const VIEWPORT = { width: 1440, height: 900 }

export interface ShotPlan {
  path: string
  actions: string[]
  check?: (page: Page) => Promise<void>
}

export interface ShootResult {
  dir: string
  /** Absolute paths of the images, in plan order. */
  written: string[]
  /** "NN-slug.png: what went wrong". Empty when every page was clean. */
  failures: string[]
}

/** Builds, serves and screenshots each plan. Never throws for a page problem; reports it in `failures`. */
export async function shoot(key: string, plans: readonly ShotPlan[]): Promise<ShootResult> {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(key)) throw new Error(`key "${key}": use lowercase letters, digits and dashes`)
  if (plans.length === 0) throw new Error('give at least one path')
  const dist = join(SCRATCH, `dist-${key}`)
  const dir = join(SCRATCH, 'shots2', key)

  await build(dist)
  rmSync(dir, { recursive: true, force: true })
  mkdirSync(dir, { recursive: true })

  const server = await serve(dist)
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  const browser = await chromium.launch()
  const written: string[] = []
  const failures: string[] = []
  try {
    for (const [i, plan] of plans.entries()) {
      const file = `${String(i + 1).padStart(2, '0')}-${slug(plan)}.png`
      const page = await browser.newPage({ viewport: VIEWPORT })
      const errors: string[] = []
      page.on('console', (m) => m.type() === 'error' && errors.push(`console: ${m.text()}`))
      page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
      page.on('requestfailed', (r) => errors.push(`request failed: ${r.url()}`))
      page.on('response', (r) => r.status() >= 400 && errors.push(`HTTP ${r.status()}: ${r.url()}`))
      try {
        await page.goto(base + plan.path, { waitUntil: 'networkidle' })
        await page.locator('main').waitFor()
        for (const action of plan.actions) await act(page, action)
        // The router applies URL changes in a React transition; give it time to commit before the capture.
        await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))))
        await page.waitForTimeout(plan.actions.length > 0 ? 100 : 0)
        await page.waitForLoadState('networkidle')
        await page.evaluate(() => document.fonts.ready)
        await plan.check?.(page)
      } catch (e) {
        errors.push(`step failed: ${(e as Error).message.split('\n')[0]}`)
      }
      const out = join(dir, file)
      // A modal (panel, dialog) covers the viewport only, so shoot what a person sees. Otherwise the whole page,
      // from the top: a scrolled page would draw the sticky sidebar and top bar part-way down.
      const modal = (await page.locator('[aria-modal="true"], dialog[open]').count()) > 0
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      if (overflow > 0) errors.push(`Page extends ${overflow}px beyond the viewport`)
      if (!modal) await page.evaluate(() => window.scrollTo(0, 0))
      try {
        await page.screenshot({ path: out, fullPage: !modal, animations: 'disabled' })
        written.push(out)
      } catch (error) {
        errors.push(`screenshot: ${error instanceof Error ? error.message : String(error)}`)
      }
      failures.push(...errors.map((e) => `${file}: ${e}`))
      console.log(`${errors.length ? 'FAIL' : 'ok  '} ${file}  ${[plan.path, ...plan.actions].join('  ')}`)
      await page.close()
    }
  } finally {
    await browser.close()
    server.close()
  }
  return { dir, written, failures }
}

// ── Actions ─────────────────────────────────────────────────────────────────

const ROLES = ['button', 'link', 'tab', 'radio', 'option', 'menuitem', 'menuitemradio', 'menuitemcheckbox', 'checkbox', 'switch'] as const

/** The first visible control named exactly `name`, else an element labelled exactly `name` (a chart mark), else one whose text is exactly `name`. */
function named(page: Page, name: string): Locator {
  const byRole = ROLES.map((role) => page.getByRole(role, { name, exact: true })).reduce((a, b) => a.or(b))
  return byRole
    .or(page.getByLabel(name, { exact: true }))
    .or(page.getByTitle(name, { exact: true }))
    .or(page.getByText(name, { exact: true }))
    .filter({ visible: true })
    .first()
}

async function act(page: Page, action: string): Promise<void> {
  const colon = action.indexOf(':')
  const verb = action.slice(0, colon)
  const arg = action.slice(colon + 1)
  switch (colon < 0 ? action : verb) {
    case 'click':
      return named(page, arg).click({ timeout: 5000 })
    case 'hover':
      return named(page, arg).hover({ timeout: 5000 })
    case 'fill': {
      const eq = arg.indexOf('=')
      if (eq < 0) throw new Error(`fill needs <label>=<text>: ${action}`)
      return page.getByLabel(arg.slice(0, eq), { exact: true }).and(page.locator('input, textarea')).first().fill(arg.slice(eq + 1), { timeout: 5000 })
    }
    case 'press':
      return page.keyboard.press(arg)
    case 'wait':
      if (/^\d+$/.test(arg)) return page.waitForTimeout(Number(arg))
      return page.getByText(arg).filter({ visible: true }).first().waitFor({ timeout: 5000 })
    case 'width':
      return page.setViewportSize({ width: Number(arg), height: VIEWPORT.height })
    default:
      throw new Error(`unknown action "${action}" (click, hover, fill, press, wait, width)`)
  }
}

function slug(plan: ShotPlan): string {
  const s = [plan.path, ...plan.actions]
    .join('-')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72)
    .replace(/-+$/, '')
  return s || 'root'
}

// ── Build and serve ─────────────────────────────────────────────────────────

function build(outDir: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(join(root, 'node_modules', '.bin', 'vite'), ['build', '--outDir', outDir, '--emptyOutDir', '--logLevel', 'error'], {
      cwd: root,
      stdio: ['ignore', 'inherit', 'inherit'],
    })
    child.on('error', reject)
    child.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`vite build exited with ${code}`))))
  })
}

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.json': 'application/json',
}

/** Serves `dist` on a free port. A path with no file extension gets index.html (the app routes it). */
function serve(dist: string): Promise<Server> {
  const index = join(dist, 'index.html')
  const server = createServer((req, res) => {
    const pathname = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname)
    const file = normalize(join(dist, pathname))
    const found = file.startsWith(dist) && existsSync(file) && statSync(file).isFile()
    const target = found ? file : extname(pathname) ? null : index
    if (!target) {
      res.writeHead(404).end()
      return
    }
    res.writeHead(200, { 'content-type': TYPES[extname(target)] ?? 'application/octet-stream' }).end(readFileSync(target))
  })
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)))
}

// ── Command line ────────────────────────────────────────────────────────────

/** ["/a", "click:X", "/b"] → [{ path: "/a", actions: ["click:X"] }, { path: "/b", actions: [] }] */
function parsePlans(args: readonly string[]): ShotPlan[] {
  const plans: ShotPlan[] = []
  for (const arg of args) {
    if (arg.startsWith('/')) plans.push({ path: arg, actions: [] })
    else if (plans.length === 0) throw new Error(`"${arg}" comes before any path; a path starts with "/"`)
    else plans.at(-1)!.actions.push(arg)
  }
  return plans
}

/** Prints what a run wrote and what failed, and returns the exit code. */
export function report(result: ShootResult): number {
  console.log(`\nshoot: ${result.written.length} image(s) in ${result.dir}\n${result.written.map((f) => `  ${f}`).join('\n')}`)
  if (result.failures.length === 0) return 0
  console.error(`\nshoot: ${result.failures.length} problem(s)\n${result.failures.map((f) => `  ${f}`).join('\n')}`)
  return 1
}

if (import.meta.main) {
  const [key, ...rest] = process.argv.slice(2)
  if (!key || rest.length === 0) {
    console.error('usage: bun scripts/shoot.ts <key> <path> [action...] [<path> [action...]]...')
    process.exit(2)
  }
  process.exit(report(await shoot(key, parsePlans(rest))))
}
