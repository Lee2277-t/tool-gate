import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'

const script = fileURLToPath(new URL('../tools/stats-report.mjs', import.meta.url))

test('local report rejects malformed numbers, dedupes real sessions and handles anonymous late records', (t) => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'tool-gate-report-'))
  t.after(() => fs.rmSync(home, { recursive: true, force: true }))
  const file = path.join(home, 'tool-gate', 'stats.jsonl')
  fs.mkdirSync(path.dirname(file))
  const valid = { sessionId: 'sample', turns: 12, hidden: 2, savingsPerTurn: 4, reveals: 1, firstRevealTurn: 11, shown: ['demo'] }
  const input = [
    JSON.stringify({ ...valid, turns: 11 }),
    JSON.stringify(valid),
    JSON.stringify({ ...valid, sessionId: undefined, turns: 15, savingsPerTurn: 3, firstRevealTurn: 12 }),
    JSON.stringify({ sessionId: 'bad', turns: 2, reveals: 0 }),
    '{truncated'
  ].join('\n') + '\n'
  fs.writeFileSync(file, input)
  const res = spawnSync(process.execPath, [script], { env: { ...process.env, DSH_HOME: home }, encoding: 'utf8', timeout: 10000 })
  assert.equal(res.status, 0, res.stderr)
  assert.match(res.stdout, /跳过 2 条/)
  assert.match(res.stdout, /去重后 2 个会话（原始 3 条记录），共 27 轮/)
  assert.match(res.stdout, /匿名会话/)
  assert.match(res.stdout, /理论总节省：93 tokens/)
  assert.doesNotMatch(res.stdout, /NaN/)
  assert.equal(fs.readFileSync(file, 'utf8'), input)
})
