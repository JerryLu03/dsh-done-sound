/**
 * dsh-done-sound — `done-sound` 投影的纯 fold
 *
 * 只追踪两件事：回合是否打开（turn/start）与回合是否结束（turn/end），
 * 产出 { turn, reason }。相比 dsh-notification 的投影，刻意不做
 * 回复文本与工具名统计——提示音不需要，保持投影最小、状态最小。
 *
 * fold 是纯函数（单元测试友好）；注册是唯一的副作用。
 */
import { z } from 'zod'
import type { ProjectionDefinition } from '@deepseek-ai/dsh-session-projection'
import type { SessionEvent } from '@deepseek-ai/dsh-session'
import type { DoneSoundProjectionValue } from './contract.ts'

/** 会话内累计状态：打开的回合 + 最后结束的回合。 */
export interface DoneSoundProjectionState {
  /** 当前打开的回合号；null = 不在回合中。 */
  readonly openTurn: number | null
  /** 最后结束回合的摘要；首个回合结束前为 null。 */
  readonly last: DoneSoundProjectionValue | null
}

/** 空日志视图（尚无结束回合）。 */
export const EMPTY_PROJECTION: DoneSoundProjectionValue = Object.freeze({
  turn: 0,
  reason: '',
})

/**
 * 应用一个已提交事件到 fold 状态。无关事件返回同一引用
 * （Object.is 门控变更推送）。
 */
export function applyProjectionEvent(
  state: DoneSoundProjectionState,
  event: SessionEvent,
): DoneSoundProjectionState {
  switch (event.type) {
    case 'turn/start':
      return { ...state, openTurn: event.data.turn }
    case 'turn/end': {
      if (state.openTurn === null || state.openTurn !== event.data.turn) return state
      return {
        openTurn: null,
        last: { turn: event.data.turn, reason: event.data.reason.kind },
      }
    }
    default:
      return state
  }
}

/** 构建 `done-sound` 投影单元，注册到 sessionProjections 缝。 */
export function doneSoundProjection(): ProjectionDefinition<'done-sound', DoneSoundProjectionState> {
  return {
    key: 'done-sound',
    schema: z.object({
      turn: z.number().int().nonnegative(),
      reason: z.string(),
    }).strict(),
    init: () => ({ openTurn: null, last: null }),
    apply: (state, event) => applyProjectionEvent(state, event),
    view: (state) => state.last ?? EMPTY_PROJECTION,
    stateVersion: 1,
  }
}
