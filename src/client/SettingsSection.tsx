/**
 * dsh-done-sound — 设置面板（settings.section 插槽）
 *
 * 交互原则（重要）：
 * - 高频控件（音量滑块、URL 输入框）**拖动/打字期间只走本地 state**，
 *   提交时机（松手 / 失焦 / 回车）才写 snapshot store 并持久化——
 *   否则每次 input 事件都触发 store 更新 + localStorage 写入 + 全面板
 *   重渲染，交互会明显卡顿；
 * - 低频控件（开关、下拉）直接写 store（点击频率低，无感知）。
 */
import { useState, useSyncExternalStore } from 'react'
import type { PropsRuntime, InjectFace, PropsLocale, TranslateNS } from '@deepseek-ai/dsh-client-ui-slots'
import type { SnapshotStore } from '@deepseek-ai/dsh-client-runtime/client'
// Type-only：settings.section SlotMap 合并。
import type {} from '@deepseek-ai/dsh-client-ui-settings/client'
import type { SoundSettings, ToneChoice } from '../contract.ts'
import { NS, type DoneSoundKey } from './locales.ts'

/** inject() 交给组件的句柄。 */
export interface DoneSoundSectionInjected {
  readonly settings: SnapshotStore<SoundSettings>
  set(patch: Partial<SoundSettings>): void
  sendTest(): void
}

/** 完整组件 props：运行时座位 + 注入面 + locale 座位。 */
export type DoneSoundSectionProps = PropsRuntime<'settings.section'> & InjectFace<DoneSoundSectionInjected> & PropsLocale<typeof NS>

/** 音色选项（与 locales 的 tone* 文案对应）。 */
const TONE_OPTIONS: ReadonlyArray<{ value: ToneChoice; labelKey: DoneSoundKey }> = [
  { value: 'auto', labelKey: 'toneAuto' },
  { value: 'ding', labelKey: 'toneDing' },
  { value: 'custom', labelKey: 'toneCustom' },
]

/**
 * 音量滑块：拖动期间只更新本地 state（value 显示流畅），
 * 松手 / 键盘结束 / 失焦时一次性提交到 store 并持久化。
 */
function VolumeSlider({
  value,
  onCommit,
  t,
}: {
  value: number
  onCommit(v: number): void
  t: TranslateNS<typeof NS>
}): JSX.Element {
  const [local, setLocal] = useState<number | null>(null)
  const display = local ?? Math.round(value * 100)
  const commit = (): void => {
    if (local === null) return
    onCommit(local / 100)
    setLocal(null)
  }
  return (
    <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <span style={{ minWidth: 64 }}>{t('volume')}</span>
      <input
        type="range"
        min={0}
        max={100}
        value={display}
        onChange={(e) => setLocal(Number(e.target.value))}
        onMouseUp={commit}
        onTouchEnd={commit}
        onKeyUp={commit}
        onBlur={commit}
        style={{ flex: 1 }}
      />
      <span style={{ minWidth: 32, fontVariantNumeric: 'tabular-nums' }}>{display}%</span>
    </label>
  )
}

/**
 * 自定义 URL 输入框：打字期间只更新本地 state，
 * 失焦 / 回车时提交（避免每个按键都写 store）。
 */
function CustomUrlInput({
  value,
  onCommit,
  t,
}: {
  value: string
  onCommit(v: string): void
  t: TranslateNS<typeof NS>
}): JSX.Element {
  const [local, setLocal] = useState<string | null>(null)
  const display = local ?? value
  const commit = (): void => {
    if (local === null) return
    onCommit(local)
    setLocal(null)
  }
  return (
    <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <span style={{ minWidth: 64 }}>{t('customUrl')}</span>
      <input
        type="url"
        value={display}
        placeholder="https://example.com/ding.mp3"
        onChange={(e) => setLocal(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }}
        style={{ flex: 1 }}
      />
    </label>
  )
}

export function SettingsSection(props: DoneSoundSectionProps): JSX.Element {
  const { settings, set, sendTest, t } = props
  // 订阅 store：更新后本组件自动重渲染（否则提交后 UI 不会跟随，
  // 滑块会回弹到旧值）。引用保持稳定（bind 防止 this 丢失）。
  const s = useSyncExternalStore(
    (fn) => settings.subscribe(fn),
    () => settings.getSnapshot(),
  )

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <input
          type="checkbox"
          checked={s.enabled}
          onChange={(e) => set({ enabled: e.target.checked })}
        />
        <span>{t('enabled')}</span>
      </label>

      <VolumeSlider value={s.volume} onCommit={(v) => set({ volume: v })} t={t} />

      <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ minWidth: 64 }}>{t('tone')}</span>
        <select
          value={s.tone}
          onChange={(e) => set({ tone: e.target.value as ToneChoice })}
        >
          {TONE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {t(opt.labelKey)}
            </option>
          ))}
        </select>
      </label>

      {s.tone === 'custom' && (
        <CustomUrlInput value={s.customUrl} onCommit={(v) => set({ customUrl: v })} t={t} />
      )}

      <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <input
          type="checkbox"
          checked={s.onlyErrors}
          onChange={(e) => set({ onlyErrors: e.target.checked })}
        />
        <span>{t('onlyErrors')}</span>
      </label>

      <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <input
          type="checkbox"
          checked={s.playWhenHidden}
          onChange={(e) => set({ playWhenHidden: e.target.checked })}
        />
        <span>{t('playWhenHidden')}</span>
      </label>

      <div>
        <button type="button" onClick={sendTest} disabled={!s.enabled}>
          {t('sendTest')}
        </button>
      </div>
    </div>
  )
}
