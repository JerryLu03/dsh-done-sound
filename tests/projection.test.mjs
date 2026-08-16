/**
 * dsh-done-sound — host 投影 fold 单元测试（node:test，零额外依赖）
 *
 * 直接 import 构建产物 lib/index.js（zod 已打包，无宿主运行时依赖），
 * 验证 turn/start → turn/end 的折叠逻辑与 EMPTY 基线。
 */

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applyProjectionEvent, EMPTY_PROJECTION, doneSoundProjection } from '../lib/index.js'

const INIT = { openTurn: null, last: null }

function turnStart(turn) {
  return { type: 'turn/start', data: { turn }, seq: 1 }
}

function turnEnd(turn, reason) {
  return { type: 'turn/end', data: { turn, reason: { kind: reason } }, seq: 2 }
}

test('EMPTY_PROJECTION: 基线为 turn 0 / 空原因', () => {
  assert.equal(EMPTY_PROJECTION.turn, 0)
  assert.equal(EMPTY_PROJECTION.reason, '')
})

test('turn/start 打开回合，turn/end 产出 last', () => {
  const afterStart = applyProjectionEvent(INIT, turnStart(5))
  assert.equal(afterStart.openTurn, 5)
  assert.equal(afterStart.last, null)
  const afterEnd = applyProjectionEvent(afterStart, turnEnd(5, 'completed'))
  assert.equal(afterEnd.openTurn, null)
  assert.deepEqual(afterEnd.last, { turn: 5, reason: 'completed' })
})

test('turn/end 与打开回合不匹配时忽略', () => {
  const afterStart = applyProjectionEvent(INIT, turnStart(3))
  const afterEnd = applyProjectionEvent(afterStart, turnEnd(7, 'error'))
  assert.equal(afterEnd.last, null) // 回合号不匹配，忽略
})

test('无 turn/start 的 turn/end 被忽略', () => {
  const afterEnd = applyProjectionEvent(INIT, turnEnd(1, 'completed'))
  assert.equal(afterEnd.last, null)
})

test('无关事件返回同一引用（变更门控）', () => {
  const unrelated = { type: 'user/message', data: {}, seq: 1 }
  const result = applyProjectionEvent(INIT, unrelated)
  assert.equal(result, INIT)
})

test('reason 透传原文（client 侧映射）', () => {
  const afterStart = applyProjectionEvent(INIT, turnStart(9))
  const afterEnd = applyProjectionEvent(afterStart, turnEnd(9, 'max-tokens'))
  assert.equal(afterEnd.last?.reason, 'max-tokens')
})

test('投影定义：key/schema/view 契约', () => {
  const def = doneSoundProjection()
  assert.equal(def.key, 'done-sound')
  assert.equal(def.stateVersion, 1)
  const empty = def.init()
  assert.deepEqual(def.view(empty), EMPTY_PROJECTION)
  const st = def.apply(empty, turnStart(2))
  const st2 = def.apply(st, turnEnd(2, 'aborted'))
  assert.deepEqual(def.view(st2), { turn: 2, reason: 'aborted' })
  // schema 拒绝非法载荷
  assert.equal(def.schema.safeParse({ turn: -1, reason: 'x' }).success, false)
  assert.equal(def.schema.safeParse({ turn: 1, reason: 'x' }).success, true)
})
