/**
 * dsh-done-sound — 双语字典（zh/en）。
 *
 * 命名空间通过 LocaleNamespaceMap 扩展声明（与 dsh-notification 同款），
 * 设置面板的 locale 座位与 ctx.locale.register 都据此获得类型约束。
 */
import type { LocaleNamespaceMap } from '@deepseek-ai/dsh-client-ui-slots'

export const NS = 'dsh-done-sound'

/** 中文字典为键集合的事实来源（en 必须键集一致，类型会校验）。 */
export const zh = {
  nav: '完成提示音',
  sectionDescription: 'Agent 回答结束或执行结束时播放提示音',
  enabled: '启用提示音',
  volume: '音量',
  tone: '音色',
  toneAuto: '自动（成功/失败区分音色）',
  toneDing: '统一「叮」声',
  toneCustom: '自定义音频 URL',
  customUrl: '音频 URL（mp3/wav/ogg）',
  onlyErrors: '仅失败/中断时响（成功回合不响）',
  playWhenHidden: '页面切走时也尝试播放',
  sendTest: '试听',
  testTitle: '试听提示音',
}

export const en = {
  nav: 'Completion Sound',
  sectionDescription: 'Play a sound when the agent finishes a turn',
  enabled: 'Enable completion sound',
  volume: 'Volume',
  tone: 'Tone',
  toneAuto: 'Auto (distinct success/error tones)',
  toneDing: 'Single ding',
  toneCustom: 'Custom audio URL',
  customUrl: 'Audio URL (mp3/wav/ogg)',
  onlyErrors: 'Only on error/aborted (silent on success)',
  playWhenHidden: 'Also play when the page is hidden',
  sendTest: 'Preview',
  testTitle: 'Preview sound',
}

export type DoneSoundKey = keyof typeof zh

/** 声明本插件的 locale 命名空间（settings 插槽类型约束所需）。 */
declare module '@deepseek-ai/dsh-client-ui-slots' {
  interface LocaleNamespaceMap {
    [NS]: DoneSoundKey
  }
}
