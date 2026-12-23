/**
 * Screenshots every route with representative IDs, plus the states a person
 * reaches by hand: a filtered list, the next page, the theme switcher, the
 * repository picker. Writes to vigiliaboard-ui/shots2/all/ in the system
 * temporary directory or to $VIGILIABOARD_SCRATCH/shots2/all/. Exits 1 on
 * any console error, failed request, failed action or failed capture.
 * Usage: bun run shots
 */
import assert from 'node:assert/strict'
import type { Locator } from 'playwright'
import { report, shoot, type ShotPlan } from './shoot.ts'

const p = (path: string, ...actions: string[]): ShotPlan => ({
  path,
  actions,
  async check(page) {
    const brand = 'Vigilia Board'
    assert.equal(await page.title(), brand)
    const text = await page.evaluate(() => document.body.innerText)
    if ((path === '/' && !actions.length) || actions.includes('click:Open navigation')) {
      const home = page.getByRole('link', { name: brand, exact: true })
      assert.ok(await home.isVisible())
      const logo = home.getByAltText('', { exact: true })
      assert.ok(await logo.isVisible())
      assert.ok(await logo.evaluate((img) => {
        const icon = document.querySelector<HTMLLinkElement>('link[rel~="icon"]')
        return img instanceof HTMLImageElement && img.naturalWidth > 0
          && img.currentSrc === icon?.href && new URL(img.currentSrc).pathname.endsWith('.svg')
      }), 'The logo and tab icon should share a working SVG')
    }
    if (actions.includes('wait:Continue as Mika Arai')) assert.ok(text.includes(brand))
    if (actions.includes('wait:schemaVersion')) assert.ok(text.includes('vigiliaboard.finding/1'))
    const unsupported = /^(New scan|Start scan|Start a scan|Run again|Fix|Start fix|Retry fix|Check engine sign-in)$/
    assert.equal(await page.getByRole('button', { name: unsupported }).count(), 0, 'Built-in engine action exposed')
    assert.equal(await page.getByRole('link', { name: unsupported }).count(), 0, 'Built-in engine link exposed')
  },
})

async function assertFocused(control: Locator) {
  assert.ok(await control.evaluate((el) => el === document.activeElement), `Expected focus on ${control}`)
}

const account = 'click:Account menu for Mika Arai'
const PLANS: ShotPlan[] = [
  p('/'),
  p('/findings'),
  p('/findings?repo=payments-api&severity=critical,high'),
  p('/findings', 'click:Next page', 'wait:11–'),
  p('/findings', 'click:Filters', 'click:Critical'),
  {
    ...p('/findings'),
    async check(page) {
      const open = page.getByRole('radio', { name: /^Open/, checked: true })
      await open.press('Tab')
      await assertFocused(page.getByRole('searchbox'))
      await page.keyboard.press('Shift+Tab')
      await page.keyboard.press('ArrowLeft')
      await assertFocused(page.getByRole('radio', { name: /^All/, checked: true }))
      await page.keyboard.press('ArrowDown')
      await assertFocused(open)
    },
  },
  {
    ...p('/findings', 'click:Filters', 'press:Tab', 'press:Escape'),
    async check(page) {
      const filters = page.getByRole('button', { name: 'Filters' })
      await assertFocused(filters)
      await filters.press('Enter')
      await page.getByRole('button', { name: 'Done' }).press('Enter')
      await assertFocused(filters)
      await filters.press('Enter')
      const search = page.getByRole('searchbox')
      await search.click()
      await assertFocused(search)
      assert.equal(await filters.getAttribute('aria-expanded'), 'false')
      await filters.press('Enter')
      await page.keyboard.press('Shift+Tab')
      const sort = page.getByRole('button', { name: 'Severity', exact: true })
      await assertFocused(sort)
      await page.keyboard.press('Enter')
      const menu = page.getByRole('menu')
      await menu.waitFor()
      assert.equal(await filters.getAttribute('aria-expanded'), 'false')
      await page.keyboard.press('Escape')
      await menu.waitFor({ state: 'hidden' })
      await assertFocused(sort)
      const panel = page.getByRole('dialog', { name: 'Filters' })
      for (const key of ['Escape', 'Tab']) {
        await filters.press('Enter')
        await panel.getByRole('checkbox', { name: /Critical/ }).press('Space')
        const clear = panel.getByRole('button', { name: 'Clear all' })
        await clear.and(page.locator(':enabled')).waitFor()
        await clear.press('Enter')
        await clear.and(page.locator(':disabled')).waitFor()
        await assertFocused(panel.getByRole('button', { name: 'Done' }))
        await page.keyboard.press(key)
        await panel.waitFor({ state: 'hidden' })
        if (key === 'Escape') await assertFocused(filters)
        else await assertFocused(page.locator('main a[href*="/findings/fnd_"]').first())
      }
    },
  },
  {
    ...p('/findings', 'click:Severity'),
    async check(page) {
      await assertFocused(page.getByRole('menuitemradio', { name: 'Severity', checked: true }))
      await page.keyboard.press('ArrowDown')
      await assertFocused(page.getByRole('menuitemradio', { name: 'Newest first', checked: false }))
      await page.keyboard.press('Enter')
      await page.getByRole('button', { name: 'Newest first' }).waitFor()
    },
  },
  p('/findings/fnd_0142'),
  p('/findings/fnd_0142/raw/obs_0142_1'),
  // Two changes in a row, both stamped NOW: Activity lists the later one first.
  p('/findings/fnd_0157', 'click:Triage', 'click:Close…', 'click:False positive', 'fill:Note=Runs only in the sandbox workflow.', 'click:Close finding'),
  p('/findings/fnd_0143', 'wait:Assign'),
  p('/findings/fnd_0142', 'click:Review fix', 'wait:Ready for review'),
  p('/fixes'),
  p('/fixes/fix_031'),
  p('/scans'),
  p('/scans/scn_1201'),
  p('/repositories'),
  p('/usage'),
  p('/settings', 'wait:Appearance'),
  p('/settings/exclusions'),
  p('/settings/budgets'),
  p('/', 'click:Review findings', 'wait:Breakdown'),
  p('/', 'click:Last 30 days', 'click:Last 7 days', 'wait:Last 7 days'),
  p('/', 'click:Switch to dark mode'),
  p('/findings', 'click:Switch to dark mode'),
  p('/', 'press:Control+k', 'fill:Search pages and findings=fnd_0142', 'press:Enter', 'wait:Affected areas'),
  p('/findings', 'click:Breakdown', 'wait:All severities'),
  p('/findings', 'click:Quick preview', 'click:Next finding', 'wait:2 of 19'),
  p('/findings', 'click:Filters', 'click:Unassigned', 'click:Done', 'wait:Owner:'),
  p('/findings', 'width:390', 'click:Open navigation'),
  p('/', 'width:390'),
  {
    ...p('/findings', 'width:390'),
    async check(page) {
      const title = page.getByRole('link', { name: /Refund endpoint/ })
      const rect = await title.boundingBox()
      assert.ok(rect && rect.x >= 0 && rect.x + rect.width <= 390, 'A long finding title must wrap inside its row')
    },
  },
  ...['/findings/fnd_0142', '/fixes', '/fixes/fix_031', '/scans', '/scans/scn_1201',
    '/repositories', '/usage', '/settings', '/settings/exclusions', '/settings/budgets', '/settings/engines'].map((route) => p(route, 'width:390')),
  p('/?panel=new-scan&from=scn_1199', 'wait:Review findings'),
  p('/scans/scn_1195', 'wait:Sample activity'),
  p('/fixes/fix_028'),
  p('/settings/engines', 'wait:Built-in engines'),
  p('/settings', 'width:390', 'wait:Appearance', 'click:Dark', 'click:Engines Not supported', 'wait:Built-in engines'),
  {
    ...p('/settings?repo=payments-api', 'wait:Appearance', 'click:Dark'),
    async check(page) {
      const url = new URL(page.url())
      assert.equal(url.pathname, '/settings/general')
      assert.equal(url.searchParams.get('repo'), 'payments-api')
      const sections = page.getByRole('navigation', { name: 'Settings sections' })
      const general = sections.getByRole('link', { name: 'General' })
      assert.equal(await general.getAttribute('aria-current'), 'page')
      assert.match(await sections.getByRole('link').last().innerText(), /Engines.*Not supported/s)
      assert.equal(await page.getByRole('heading', { name: 'External reviews' }).count(), 0)
      assert.ok(await page.getByRole('radio', { name: 'Dark' }).isChecked())
      assert.ok(await page.getByRole('button', { name: 'Switch to light mode' }).isVisible())
      await general.press('Tab')
      await page.keyboard.press('Enter')
      await page.getByRole('searchbox', { name: 'Search exclusion rules' }).waitFor()
      assert.equal(new URL(page.url()).searchParams.get('repo'), 'payments-api')
      const exclusions = sections.getByRole('link', { name: 'Exclusions' })
      assert.equal(await exclusions.getAttribute('aria-current'), 'page')
      await assertFocused(exclusions)
    },
  },
  {
    ...p('/settings', 'wait:Appearance', 'click:Engines Not supported', 'wait:Built-in engines'),
    async check(page) {
      const engines = page.getByRole('region', { name: 'Built-in engines' })
      assert.ok(await engines.getByText('Not supported').isVisible())
      const sections = await page.getByRole('navigation', { name: 'Settings sections' }).boundingBox()
      const panel = await engines.boundingBox()
      assert.ok(sections && panel && Math.abs(sections.width - panel.width) < 2, 'Engine status should span the settings area')
      const main = page.getByRole('main')
      assert.equal(await main.getByText(/preview engine settings/i).count(), 0)
      assert.equal(await main.getByRole('radio').count(), 0)
      assert.equal(await main.getByRole('table').count(), 0)
    },
  },
  p('/findings', 'click:Quick preview', 'press:ArrowRight', 'wait:2 of 19', 'press:Escape', 'click:Breakdown'),
  p('/fixes/fix_031', 'width:390', 'click:Mark as'),
  p('/findings', 'click:All repositories', 'fill:Find a repository=infra'),
  p('/no-such-page'),
  {
    ...p('/', account, 'wait:Log out'),
    async check(page) {
      const trigger = page.getByRole('button', { name: 'Account menu for Mika Arai' })
      const settings = page.getByRole('link', { name: 'Settings' })
      const logout = page.getByRole('button', { name: 'Log out' })
      assert.equal(await trigger.getAttribute('aria-expanded'), 'true')
      const [button, first, last] = await Promise.all([trigger.boundingBox(), settings.boundingBox(), logout.boundingBox()])
      assert.ok(button && first && last && first.y < last.y && last.y + last.height <= button.y, 'Actions must appear above the account')
    },
  },
  p('/', 'width:390', 'click:Open navigation', account, 'wait:Log out'),
  {
    ...p('/?repo=payments-api', 'width:390', 'click:Open navigation', account, 'click:Settings', 'wait:Appearance'),
    async check(page) {
      assert.equal(new URL(page.url()).search, '?repo=payments-api')
      assert.equal(await page.getByRole('dialog', { name: 'Navigation' }).count(), 0)
    },
  },
  {
    ...p('/', account, 'press:Tab', 'press:Escape'),
    async check(page) {
      const trigger = page.getByRole('button', { name: 'Account menu for Mika Arai' })
      assert.equal(await trigger.getAttribute('aria-expanded'), 'false')
      await assertFocused(trigger)
      assert.equal(await page.getByRole('link', { name: 'Settings' }).count(), 0)
      assert.equal(await page.getByRole('button', { name: 'Log out' }).count(), 0)
      assert.equal(await page.getByText('Acme workspace').filter({ visible: true }).count(), 0)
    },
  },
  p('/', account, 'click:Log out', 'wait:Continue as Mika Arai'),
  p('/settings', 'wait:Appearance', account, 'click:Log out', 'click:Continue as Mika Arai', 'wait:Appearance'),
  {
    ...p('/settings/general', account, 'wait:Log out'),
    async check(page) {
      const sidebar = page.getByRole('complementary')
      const accountMenu = page.getByRole('dialog', { name: 'Acme workspace' })
      const settings = accountMenu.getByRole('link', { name: 'Settings', exact: true })
      const trigger = sidebar.getByRole('button', { name: 'Account menu for Mika Arai' })
      const label = await trigger.innerText()
      assert.match(label, /Mika Arai/)
      assert.doesNotMatch(label, /Acme workspace/)
      const workspace = accountMenu.getByText('Acme workspace')
      assert.ok(await workspace.isVisible())
      const [header, action] = await Promise.all([workspace.boundingBox(), settings.boundingBox()])
      assert.ok(header && action && header.y + header.height <= action.y, 'Workspace must appear above Settings')
      assert.equal(await settings.getAttribute('aria-current'), 'page')
      assert.match(await settings.evaluate((link) => getComputedStyle(link).backgroundColor), /^rgba\(.+,\s*0\)$/, 'Current Settings row should be transparent')
      assert.equal(await trigger.evaluate((button) => getComputedStyle(button).outlineStyle), 'none', 'Pointer opening should not outline the account row')
    },
  },
  {
    ...p('/settings/exclusions?sort=excluded'),
    async check(page) {
      const dialog = page.getByRole('dialog', { name: 'Add exclusion rule' })
      for (let i = 1; i <= 11; i++) {
        await page.getByRole('button', { name: 'Add rule' }).click()
        await dialog.getByLabel('Path pattern').fill(`generated-${i}/**`)
        await dialog.getByLabel('Reason').fill('Build output')
        await dialog.getByRole('button', { name: 'Add rule' }).click()
      }
      assert.equal(await page.getByRole('button', { name: /^Sort:/ }).innerText(), 'Sort: Newest')
      assert.equal(await page.getByRole('table').locator('code').first().innerText(), 'generated-11/**')
    },
  },
  {
    ...p('/settings/general', 'fill:Display name=Kei Ito', 'fill:Email address=kei@example.net', 'click:Save profile', 'wait:Profile saved'),
    async check(page) {
      const settings = page.getByRole('navigation', { name: 'Settings sections' })
      const profile = page.getByRole('region', { name: 'Profile' })
      const sections = await settings.boundingBox()
      const row = await profile.boundingBox()
      assert.ok(sections && row && row.width >= sections.width * 0.9, 'Profile should use the settings width')
      await page.reload()
      const trigger = page.getByRole('button', { name: 'Account menu for Kei Ito' })
      await trigger.waitFor()
      assert.equal(await page.getByLabel('Email address').inputValue(), 'kei@example.net')
      await trigger.click()
      await page.getByRole('button', { name: 'Log out' }).click()
      await page.getByText('kei@example.net').waitFor()
      await page.getByRole('button', { name: 'Continue as Kei Ito' }).click()
      await page.goto(new URL('/findings/fnd_0143', page.url()).href)
      await page.getByRole('button', { name: 'Assign', exact: true }).click()
      await page.getByRole('menuitemradio', { name: 'Kei Ito (you)' }).click()
      await page.getByRole('region', { name: 'Activity' }).getByText('Kei Ito').first().waitFor()
      await page.getByRole('complementary', { name: 'Finding properties' }).getByText('Kei Ito').waitFor()
    },
  },
  {
    ...p('/settings/general', 'wait:Upload photo'),
    async check(page) {
      const picker = page.getByLabel('Profile photo')
      const save = page.getByRole('button', { name: 'Save profile' })
      const trigger = page.getByRole('button', { name: 'Account menu for Mika Arai' })
      await picker.setInputFiles({ name: 'bad.png', mimeType: 'image/png', buffer: Buffer.from('invalid') })
      await page.getByText(/Couldn’t read this image/).waitFor()
      await picker.setInputFiles({ name: 'avatar.png', mimeType: 'image/png', buffer: await trigger.screenshot() })
      await save.click()
      await trigger.locator('img').waitFor()
      await page.reload()
      await trigger.locator('img').waitFor()
      assert.ok(await trigger.locator('img').evaluate((image) => image instanceof HTMLImageElement && image.naturalWidth > 0 && image.naturalWidth === image.naturalHeight))
      await page.getByRole('button', { name: 'Remove photo' }).click()
      await save.click()
      await trigger.locator('img').waitFor({ state: 'detached' })
      assert.match(await trigger.innerText(), /MA/)
    },
  },
  {
    ...p('/settings/general', 'width:320', 'fill:Display name=Unsaved', 'click:Open navigation', account, 'click:Log out', 'wait:Discard profile changes?'),
    async check(page) {
      await page.getByRole('button', { name: 'Cancel' }).click()
      assert.equal(await page.getByLabel('Display name').inputValue(), 'Unsaved')
      await page.getByRole('link', { name: 'Exclusions' }).click()
      await page.getByRole('button', { name: 'Discard changes' }).click()
      await page.waitForURL('**/settings/exclusions')
      await page.getByRole('link', { name: 'General' }).click()
      assert.equal(await page.getByLabel('Display name').inputValue(), 'Mika Arai')
    },
  },
  {
    ...p('/settings/general?repo=web-console', 'wait:Default view'),
    async check(page) {
      await page.getByLabel('Default view').selectOption({ label: 'Assigned to me' })
      await page.getByLabel('Sort by').selectOption({ label: 'Newest first' })
      await page.getByLabel('Rows per page').selectOption('25')
      await page.reload()
      await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: /Findings/ }).click()
      await page.getByRole('heading', { name: 'Findings', level: 1 }).waitFor()
      const params = new URL(page.url()).searchParams
      assert.equal(params.get('repo'), 'web-console')
      assert.equal(params.get('owner'), 'u_mika')
      assert.equal(params.get('order'), 'newest')
      assert.equal(params.get('rows'), '25')
      await page.goto(new URL('/findings?view=all&order=title', page.url()).href)
      await page.getByRole('button', { name: 'Title', exact: true }).waitFor()
      assert.equal(await page.getByLabel('Rows per page').inputValue(), '10')
      assert.equal(new URL(page.url()).searchParams.has('owner'), false)
    },
  },
  {
    ...p('/settings/general', 'click:System'),
    async check(page) {
      await page.emulateMedia({ colorScheme: 'dark' })
      await page.getByRole('button', { name: 'Switch to light mode' }).waitFor()
      await page.emulateMedia({ colorScheme: 'light' })
      await page.getByRole('button', { name: 'Switch to dark mode' }).waitFor()
      await page.getByLabel('Time zone').selectOption('Asia/Tokyo')
      await page.getByLabel('Time format').selectOption('12')
      await page.getByText(/Example .*7:42 PM/).waitFor()
      await page.reload()
      assert.ok(await page.getByRole('radio', { name: 'System' }).isChecked())
      await page.getByRole('link', { name: 'Overview' }).first().click()
      await page.getByText(/Updated 7:42 PM/).waitFor()
    },
  },
  {
    ...p('/settings/general', 'width:390', 'wait:Profile'),
    async check(page) {
      const name = 'A'.repeat(64)
      await page.getByLabel('Display name').fill(name)
      await page.getByRole('button', { name: 'Save profile' }).click()
      await page.getByText('Profile saved').waitFor()
      await page.goto(new URL('/findings/fnd_0143', page.url()).href)
      await page.getByRole('button', { name: 'Assign', exact: true }).click()
      await page.getByRole('menuitemradio', { name: `${name} (you)` }).click()
      const owner = page.getByRole('complementary', { name: 'Finding properties' }).getByRole('button', { name })
      await owner.waitFor()
      const rect = await owner.boundingBox()
      assert.ok(rect && rect.x + rect.width <= 390, 'A long owner name must fit the properties panel')
    },
  },
  p('/findings/fnd_0142', 'click:Raw finding data', 'wait:schemaVersion'),
  p('/findings/fnd_0142', 'click:Technical analysis', 'wait:Review checklist'),
  {
    ...p('/'),
    async check(page) {
      await page.addInitScript(() => {
        Object.defineProperty(window, 'sessionStorage', {
          get() { throw new DOMException('Storage blocked', 'SecurityError') },
        })
      })
      await page.reload({ waitUntil: 'networkidle' })
      const menu = page.getByRole('button', { name: 'Account menu for Mika Arai' })
      assert.ok(await menu.isVisible(), 'The workspace should open without session storage')
      await menu.click()
      await page.getByRole('button', { name: 'Log out' }).click()
      await page.getByRole('button', { name: 'Continue as Mika Arai' }).click()
      await menu.waitFor()
    },
  },
  {
    ...p('/findings?status=new'),
    async check(page) {
      await page.locator('main a[href*="/findings/fnd_"]').first().click()
      const next = page.getByRole('link', { name: 'Next finding' })
      const destination = await next.getAttribute('href')
      assert.ok(destination)
      const first = page.url()
      const heading = await page.getByRole('heading', { level: 1 }).innerText()
      const triage = page.getByRole('button', { name: 'Triage', exact: true })
      await triage.click()
      await triage.waitFor({ state: 'hidden' })
      assert.ok(await next.isVisible(), 'Triage should keep the next finding available')
      await next.click()
      await page.waitForURL(new URL(destination, first).href)
      const previous = page.getByRole('link', { name: 'Previous finding' })
      await previous.waitFor()
      await page.goBack()
      await page.waitForURL(first)
      await page.getByRole('heading', { level: 1, name: heading }).waitFor()
      assert.ok(await next.isVisible(), 'Browser Back should restore the same finding order')
      await next.click()
      await previous.click()
      await page.waitForURL(first)
      await next.waitFor()
    },
  },
  {
    ...p('/scans?method=continuous&q=nonmatching', 'click:1 running, 1 queued'),
    async check(page) {
      const params = new URL(page.url()).searchParams
      assert.equal(params.get('status'), 'running,queued')
      assert.equal(params.has('method'), false)
      assert.equal(params.has('q'), false)
      assert.equal(await page.locator('main a[href*="/scans/scn_"]').count(), 2)
    },
  },
  {
    ...p('/settings/budgets'),
    async check(page) {
      const amount = page.getByLabel('Workspace, monthly limit in US dollars')
      const save = page.getByRole('button', { name: 'Save limits' })
      await amount.fill('800,00')
      assert.ok(await save.isDisabled(), 'A decimal comma must not multiply the amount by 100')
      await amount.fill('1000000000000000000000')
      assert.ok(await save.isDisabled(), 'The saved limit must still be a valid decimal amount')
      await amount.fill('100000000000000.09')
      assert.ok(await save.isDisabled(), 'The saved amount must match the displayed amount to the cent')
      await amount.fill('1,200.50')
      await save.click()
      assert.equal(await amount.inputValue(), '1200.50')
    },
  },
  {
    ...p('/settings/budgets?repo=mobile-gateway'),
    async check(page) {
      const row = page.getByRole('row').filter({ hasText: 'Per scan' })
      assert.ok(await row.getByText('Pending', { exact: true }).isVisible())
      assert.equal(await row.getByRole('meter').count(), 0)
    },
  },
  {
    ...p('/settings/budgets?repo=web-console', 'fill:Per scan limit in US dollars=10'),
    async check(page) {
      const row = page.getByRole('row').filter({ hasText: 'Per scan' })
      assert.match(await row.innerText(), /\$20\.03/)
      const meter = row.getByRole('meter')
      assert.equal(await meter.getAttribute('aria-valuenow'), '100')
      assert.equal(await meter.getAttribute('aria-valuetext'), '200%')
    },
  },
]

process.exit(report(await shoot('all', PLANS)))
