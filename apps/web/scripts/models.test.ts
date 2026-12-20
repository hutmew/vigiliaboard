import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DEFAULT_PERIOD, parsePeriod } from '../src/features/overview/model'
import { parseQuery } from '../src/features/repositories/model'
import { check, type Draft } from '../src/features/scans/draft'
import { formatDuration } from '../src/lib/format'

test('overview periods accept only supported URL values', () => {
  for (const period of ['7d', '30d', 'all']) assert.equal(parsePeriod(period), period)
  for (const period of ['toString', 'constructor', '__proto__']) assert.equal(parsePeriod(period), DEFAULT_PERIOD)
})

test('repository sort falls back to the default for inherited names', () => {
  const sort = (key: string) => parseQuery(new URLSearchParams({ sort: key })).sort
  for (const key of ['open', 'name', 'scanned']) assert.equal(sort(key), key)
  for (const key of ['constructor', 'toString', '__proto__']) assert.equal(sort(key), 'open')
})

test('durations carry rounded seconds into minutes and hours', () => {
  assert.equal(formatDuration(59.4), '59s')
  assert.equal(formatDuration(59.5), '1m 0s')
  assert.equal(formatDuration(119.7), '2m 0s')
  assert.equal(formatDuration(3599.6), '1h 0m')
})

test('a scan budget must stay finite and positive after rounding to cents', () => {
  const draft: Draft = {
    repositoryId: 'web-console', engine: 'claude-code', model: 'demo-pro', effort: 'low',
    method: 'repository', scope: 'full', paths: '', budget: '',
  }
  const empty = check(draft)
  assert.ok('input' in empty)
  assert.equal(empty.input.budgetUsd, null)
  const rounded = check({ ...draft, budget: '10.126' })
  assert.ok('input' in rounded)
  assert.equal(rounded.input.budgetUsd, 10.13)
  for (const budget of ['0.004', '1e308']) assert.ok('problem' in check({ ...draft, budget }))
})
