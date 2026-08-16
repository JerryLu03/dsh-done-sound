/**
 * dsh-done-sound — Web Audio 提示音合成
 *
 * 用 Web Audio API 现场合成提示音（正弦 + 指数衰减包络），
 * 无任何外部音频文件，插件开箱即响。
 *
 * 内置三种音色：
 * - ding：880Hz 单音，柔和收尾（通用完成）
 * - success：660→990Hz 上扬双音（成功）
 * - fail：330→220Hz 下沉双音（失败/中断）
 *
 * 浏览器自动播放策略：AudioContext 需要一次用户手势后才能出声。
 * primeAudio() 挂一次性的 pointerdown/keydown 监听完成预热；
 * 设置面板的「试听」按钮本身就是用户手势，天然满足策略。
 */

/** 惰性单例 AudioContext。 */
let audioContext: AudioContext | null = null

export function ensureAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (AC === undefined) return null
  if (audioContext === null) audioContext = new AC()
  if (audioContext.state === 'suspended') {
    audioContext.resume().catch(() => {})
  }
  return audioContext
}

/** 用户手势后预热：首次交互即创建并恢复 AudioContext。 */
export function primeAudio(): void {
  ensureAudioContext()
}

/** 播放一段正弦音：freq 起点、可选的滑向终点、时长与音量。 */
function tone(ac: AudioContext, freq: number, endFreq: number | undefined, start: number, duration: number, volume: number): void {
  const osc = ac.createOscillator()
  const gain = ac.createGain()
  osc.type = 'sine'
  osc.frequency.setValueAtTime(freq, start)
  if (endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, endFreq), start + duration)
  }
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.exponentialRampToValueAtTime(Math.max(0.001, volume), start + 0.02)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration)
  osc.connect(gain)
  gain.connect(ac.destination)
  osc.start(start)
  osc.stop(start + duration + 0.05)
}

/** 音色清单：kind → 播放函数。 */
export type BuiltinTone = 'ding' | 'success' | 'fail'

export function playBuiltin(kind: BuiltinTone, volume: number): void {
  const ac = ensureAudioContext()
  if (ac === null) return
  const v = Math.min(1, Math.max(0, volume))
  const t0 = ac.currentTime + 0.01
  if (kind === 'ding') {
    tone(ac, 880, undefined, t0, 0.45, v)
  } else if (kind === 'success') {
    tone(ac, 660, undefined, t0, 0.18, v)
    tone(ac, 990, undefined, t0 + 0.16, 0.35, v)
  } else {
    tone(ac, 330, undefined, t0, 0.22, v)
    tone(ac, 220, undefined, t0 + 0.2, 0.4, v)
  }
}

/** 播放自定义 URL 音频（失败静默，不打断主流程）。 */
export function playCustomUrl(url: string, volume: number): void {
  if (typeof Audio === 'undefined') return
  try {
    const audio = new Audio(url)
    audio.volume = Math.min(1, Math.max(0, volume))
    audio.play().catch(() => {})
  } catch {
    // 无音频元素/坏 URL：静默。
  }
}
