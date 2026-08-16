/**
 * dsh-done-sound shared types: the host projection's wire payload and the
 * client settings shape.
 *
 * 机制（与 dsh-notification 同款，刻意简化）：
 * - host 注册 `done-sound` session 投影：纯 fold 出每个会话最后一个
 *   已结束回合的 turn 号与结束原因（reason）；
 * - client 从会话列表的 projectionValues 读该键，检测 turn 推进
 *   （推进 = 有新回合结束）→ 播放提示音；
 * - client 自己的设置（开关/音量/音色）存在本地 snapshot store，
 *   host 对此一无所知。
 *
 * 零运行时宿主依赖：本文件的 import 全部是 type-only，编译后消失。
 */
import type {} from '@deepseek-ai/dsh-session-projection/types'

/** 提示音关心的回合结束原因（映射自 TurnEndReason.kind）。 */
export type SoundReason = 'completed' | 'error' | 'aborted' | 'blocked' | 'max-tokens'

/** host 投影的线上载荷：最后一个已结束回合的最小摘要。 */
export interface DoneSoundProjectionValue {
  /** 最后结束的回合号（首个回合完成前为 0）。 */
  readonly turn: number
  /** 结束原因原文（TurnEndReason kind），client 映射为 SoundReason。 */
  readonly reason: string
}

/** 内置音色：auto = 按结果分音；ding = 统一提示音；custom = 自定义 URL。 */
export type ToneChoice = 'auto' | 'ding' | 'custom'

/** client 持久化的提示音设置。 */
export interface SoundSettings {
  /** 总开关；false 时完全不响。 */
  readonly enabled: boolean
  /** 音量 0..1（默认 0.7）。 */
  readonly volume: number
  /** 音色选择。 */
  readonly tone: ToneChoice
  /** 自定义音频 URL（tone=custom 时生效）。 */
  readonly customUrl: string
  /** 仅对失败/中断类结果播放（成功回合不响）。 */
  readonly onlyErrors: boolean
  /** 页面不可见（切走/最小化）时也尝试播放。 */
  readonly playWhenHidden: boolean
}

/** 本插件拥有的投影键（注入 SessionProjectionMap）。 */
declare module '@deepseek-ai/dsh-session-projection/types' {
  interface SessionProjectionMap {
    'done-sound': DoneSoundProjectionValue
  }
}
