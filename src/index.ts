/**
 * dsh-done-sound — host 入口
 *
 * 职责：
 * 1. 把 `done-sound` 投影注册到 sessionProjections 缝（回合完成信号）；
 * 2. 提供设置持久化的 HTTP 路由（GET/POST /dsh-done-sound-settings，
 *    落盘到 ~/.dsh/dsh-done-sound.json）。
 *
 * 为什么设置不用浏览器 localStorage：
 * DSH web 以 --port 0 随机端口启动，而 localStorage 按 origin
 * （协议+域名+端口）隔离——每次重启端口变化，设置就"消失"。
 * host 文件持久化跨端口、跨重启稳定。
 *
 * 零运行时宿主依赖：所有 @deepseek-ai 类型均为 type-only import，
 * 编译后消失；运行时只依赖被打包进产物的 zod。
 */
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import type { Context } from '@deepseek-ai/cordis'
// Type-only：把 ctx.sessionProjections 合并进 Context 类型。
import type {} from '@deepseek-ai/dsh-session-projection'
// Type-only：把 ctx.webServer 合并进 Context 类型。
import type {} from '@deepseek-ai/dsh-host-webserver'
import { doneSoundProjection } from './projection.ts'

// Re-export 纯 fold（供测试与复用；bundle 只暴露入口的导出）。
export { applyProjectionEvent, EMPTY_PROJECTION, doneSoundProjection } from './projection.ts'
export type { DoneSoundProjectionState } from './projection.ts'

/** Cordis 插件名（Loader entry 与 client bundle id）。 */
export const name = 'dsh-done-sound'

/** 需要投影注册缝。 */
export const inject = ['sessionProjections']

/** 设置文件位置（与 DSH settings.yaml 同级，跨端口稳定）。 */
const SETTINGS_FILE = join(homedir(), '.dsh', 'dsh-done-sound.json')

const MAX_BODY_BYTES = 64 * 1024

function sendJson(response: any, status: number, payload: unknown): void {
  response.writeHead(status, {
    'cache-control': 'no-store',
    'content-type': 'application/json; charset=utf-8',
  })
  response.end(JSON.stringify(payload))
}

/** POST 请求必须同源（Origin 的 host 与请求 Host 一致），防跨站写入。 */
function sameOrigin(request: { headers: Record<string, string | undefined> }): boolean {
  const origin = request.headers.origin
  const host = request.headers.host
  if (origin === undefined || host === undefined) return false
  try {
    return new URL(origin).host === host
  } catch {
    return false
  }
}

/** 读取并解析 JSON 请求体（上限保护）。 */
async function readJsonBody(request: AsyncIterable<unknown>): Promise<unknown> {
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of request) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as Uint8Array)
    size += buffer.length
    if (size > MAX_BODY_BYTES) throw new Error('request body too large')
    chunks.push(buffer)
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'))
}

/**
 * 注册投影与设置路由；均为 effect，卸载时自动移除。
 * webServer 服务就绪后动态挂路由（dsh-global-rules 同款模式）。
 */
export function apply(ctx: Context): void {
  ctx.sessionProjections.register(doneSoundProjection())
  ctx.inject(['webServer'], (host) => {
    host.effect(() => host.webServer.register({
      kind: 'exact',
      path: '/dsh-done-sound-settings',
      handler: async (request: any, response: any) => {
        if (request.method === 'GET') {
          try {
            const content = await readFile(SETTINGS_FILE, 'utf8')
            sendJson(response, 200, { exists: true, content: JSON.parse(content) })
          } catch (error) {
            if (error && (error as NodeJS.ErrnoException).code === 'ENOENT') {
              sendJson(response, 200, { exists: false, content: null })
            } else {
              sendJson(response, 500, { error: String((error && (error as Error).message) || error) })
            }
          }
          return
        }
        if (request.method === 'POST') {
          if (!sameOrigin(request)) {
            response.writeHead(403, {})
            response.end()
            return
          }
          try {
            const body = await readJsonBody(request)
            if (typeof body !== 'object' || body === null) {
              sendJson(response, 400, { error: 'body must be a JSON object' })
              return
            }
            await mkdir(join(homedir(), '.dsh'), { recursive: true })
            await writeFile(SETTINGS_FILE, JSON.stringify(body, null, 2), 'utf8')
            sendJson(response, 200, { ok: true })
          } catch (error) {
            sendJson(response, 500, { error: String((error && (error as Error).message) || error) })
          }
          return
        }
        response.writeHead(405, { allow: 'GET, POST' })
        response.end()
      },
    }), 'dsh-done-sound: settings route')
  })
  ctx.logger?.info?.('dsh-done-sound: host projection registered')
}
