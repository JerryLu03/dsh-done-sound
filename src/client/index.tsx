/**
 * dsh-done-sound — client 入口（浏览器半）
 *
 * 职责：
 * 1. 监听会话列表，从 `done-sound` 投影检测"新回合结束"（turn 推进），
 *    按设置播放提示音（Web Audio 合成或自定义 URL）；
 * 2. 注册设置面板（settings.section 插槽）+ 中英字典；
 * 3. 用户首次手势预热 AudioContext（满足浏览器自动播放策略）。
 *
 * 与 dsh-notification 相同的"投影推进"检测：第一次观察只是播种基线
 * （历史回合不补响），连接重置后重新播种（断线期间的完成不补响）。
 */
import type { ClientContext, SessionId, SessionListState, SnapshotStore } from '@deepseek-ai/dsh-client-runtime/client'
// Type-only：ctx.locale Context 合并。
import type {} from '@deepseek-ai/dsh-client-locale/client'
// Type-only：settings.section SlotMap 合并。
import type {} from '@deepseek-ai/dsh-client-ui-settings/client'
import type { DoneSoundProjectionValue, SoundReason, SoundSettings } from '../contract.ts'
import { NS, zh, en } from './locales.ts'
import { createSoundSettingsStore, loadRemoteSettings, saveRemoteSettings } from './store.ts'
import { playBuiltin, playCustomUrl, primeAudio, type BuiltinTone } from './sound.ts'
import { SettingsSection, type DoneSoundSectionInjected } from './SettingsSection.tsx'

/** 必需服务：会话列表、插槽、字典。 */
export const inject = ['sessions', 'slots', 'locale']

/** sessions 服务本插件读取的切片。 */
interface SessionsListFace {
  readonly list: { getSnapshot(): SessionListState; subscribe(listener: () => void): () => void }
}

/** TurnEndReason kind → 提示音关心的原因；未知原因返回 undefined（不响）。 */
export function asReason(raw: string | undefined): SoundReason | undefined {
  switch (raw) {
    case 'completed':
    case 'error':
    case 'aborted':
    case 'blocked':
    case 'max-tokens':
      return raw
    default:
      return undefined
  }
}

/** 一个会话的投影推进：首次观察播种（不响），此后任何推进都是新完成的回合。 */
export function projectionAdvance(
  prevTurn: number | undefined,
  projection: DoneSoundProjectionValue | undefined,
): { nextTurn: number; fresh: boolean } {
  const turn = projection?.turn ?? 0
  return { nextTurn: turn, fresh: prevTurn !== undefined && turn > prevTurn }
}

/** 播放计划：音色或自定义，null = 不响。 */
export type PlayPlan = { kind: BuiltinTone | 'custom' } | null

export function planFor(reason: SoundReason | undefined, settings: SoundSettings): PlayPlan {
  if (reason === undefined) return null
  if (settings.onlyErrors && reason === 'completed') return null
  if (settings.tone === 'custom') return settings.customUrl.length > 0 ? { kind: 'custom' } : null
  if (settings.tone === 'ding') return { kind: 'ding' }
  return { kind: reason === 'completed' ? 'success' : 'fail' }
}

export function playPlan(plan: PlayPlan, settings: SoundSettings): void {
  if (plan === null) return
  if (plan.kind === 'custom') {
    playCustomUrl(settings.customUrl, settings.volume)
  } else {
    playBuiltin(plan.kind, settings.volume)
  }
}

/** 组合 client 提示音表面。 */
export function apply(ctx: ClientContext): void {
  console.info('[dsh-done-sound] bundle loaded')
  ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'dsh-done-sound: dictionaries')

  const t = ctx.locale.bind(NS)
  const sessions = ctx.get('sessions') as unknown as SessionsListFace
  const settings: SnapshotStore<SoundSettings> = createSoundSettingsStore()
  const set = (patch: Partial<SoundSettings>): void => {
    settings.update((draft) => { Object.assign(draft, patch) })
    // 提交即持久化到 host 文件（串行队列防乱序）。
    saveRemoteSettings(settings.getSnapshot())
  }
  // 启动时异步拉取 host 保存的设置，覆盖默认值。
  loadRemoteSettings().then((saved) => {
    if (saved === null) return
    settings.update((draft) => { Object.assign(draft, saved) })
    console.info('[dsh-done-sound] settings restored from host:', JSON.stringify(saved))
  })
  const sendTest = (): void => {
    const s = settings.getSnapshot()
    console.info('[dsh-done-sound] preview')
    playPlan({ kind: s.tone === 'custom' ? 'custom' : s.tone === 'ding' ? 'ding' : 'success' }, s)
  }

  // 首次用户手势预热 AudioContext（自动播放策略）。
  const prime = (): void => { primeAudio() }
  window.addEventListener('pointerdown', prime, { once: true })
  window.addEventListener('keydown', prime, { once: true })

  // 完成监听器：投影推进 = 新回合结束。
  ctx.effect(() => {
    const observedTurn = new Map<SessionId, number>()
    const reseed = (): void => { observedTurn.clear() }
    const stopReset = ctx.on('connection/reset', reseed)
    const off = sessions.list.subscribe(() => {
      const state = sessions.list.getSnapshot()
      const current = settings.getSnapshot()
      if (!current.enabled) return
      for (const id of state.ids) {
        const summary = state.byId[id]
        if (summary.origin === 'subagent') continue // 子代理完成不响（避免嘈杂）
        const projection = summary.projectionValues?.['done-sound']
        const { nextTurn, fresh } = projectionAdvance(observedTurn.get(id), projection)
        observedTurn.set(id, nextTurn)
        if (!fresh) continue
        const reason = asReason(projection?.reason)
        const plan = planFor(reason, current)
        if (plan === null) continue
        if (!current.playWhenHidden && document.hidden) continue
        console.info(`[dsh-done-sound] turn ${nextTurn} ${id}: reason=${String(reason)} tone=${plan.kind === 'custom' ? 'custom' : plan.kind}`)
        playPlan(plan, current)
      }
      const live = new Set(state.ids)
      for (const id of [...observedTurn.keys()]) {
        if (!live.has(id)) observedTurn.delete(id)
      }
    })
    return () => { off(); stopReset() }
  }, 'dsh-done-sound: completion runner')

  // 设置面板。
  ctx.slots.inject('settings.section', () => ctx.slots.register({
    name: 'settings.section',
    id: 'done-sound',
    order: 58,
    label: () => t('nav'),
    locale: NS,
    inject: (): DoneSoundSectionInjected => ({
      settings,
      set,
      sendTest,
    }),
  }, SettingsSection))
}
