/**
 * dsh-done-sound — client 设置持久化
 *
 * 持久化不走 localStorage：DSH web 以 --port 0 随机端口启动，
 * localStorage 按 origin（含端口）隔离，端口一变设置就"消失"。
 * 改为 host 文件持久化（~/.dsh/dsh-done-sound.json）：
 * - 启动时 loadRemoteSettings() 异步拉取（失败用默认值）；
 * - 每次提交后 saveRemoteSettings() 串行写回（队列保证顺序，防乱序覆盖）。
 *
 * store 本身仍是本地快照（UI 即时响应），持久化是背后的异步通道。
 */
import { createSnapshotStore, type SnapshotStore } from '@deepseek-ai/dsh-client-runtime/client'
import type { SoundSettings } from '../contract.ts'

/** 出厂默认设置。 */
export function defaultSoundSettings(): SoundSettings {
  return {
    enabled: true,
    volume: 0.7,
    tone: 'auto',
    customUrl: '',
    onlyErrors: false,
    playWhenHidden: true,
  }
}

/** 创建本地设置 store（不持久化到 localStorage）。 */
export function createSoundSettingsStore(): SnapshotStore<SoundSettings> {
  return createSnapshotStore<SoundSettings>(defaultSoundSettings())
}

const SETTINGS_URL = '/dsh-done-sound-settings'

/** 从 host 拉取已保存的设置；无文件或失败返回 null（调用方用默认值）。 */
export async function loadRemoteSettings(): Promise<Partial<SoundSettings> | null> {
  try {
    const response = await fetch(SETTINGS_URL, { headers: { accept: 'application/json' } })
    if (!response.ok) return null
    const data = await response.json() as { exists?: boolean; content?: unknown }
    if (data.exists === true && typeof data.content === 'object' && data.content !== null) {
      return data.content as Partial<SoundSettings>
    }
    return null
  } catch {
    return null
  }
}

/** 串行保存队列：保证写回顺序与提交顺序一致（防旧值覆盖新值）。 */
let saveChain: Promise<void> = Promise.resolve()

/** 把当前设置全量写回 host（fire-and-forget，失败静默）。 */
export function saveRemoteSettings(settings: SoundSettings): void {
  const snapshot = settings
  saveChain = saveChain
    .then(async () => {
      await fetch(SETTINGS_URL, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(snapshot),
      })
    })
    .catch(() => {})
}
