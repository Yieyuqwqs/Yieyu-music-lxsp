// 管理端身份校验：本地不再保存任何口令材料，认证事实完全由 GitHub（服务端）决定。
//
// 判据只有一条：这把令牌对名单仓库 Yieyu-Update 拥有 write（push）权限。
//   · 别人自己建的令牌 → GitHub 不给他这个仓库的权限 → 进不去，也写不进名单
//   · 令牌被撤销 / 过期 → 下一次校验立即失败（吊销在服务端生效，不用发新版）
//   · 令牌只落 Android Keystore（SecureTokenStore），不进 APK、不进 AsyncStorage
//
// 注意：这不是"离线可绕过"的校验 —— 真正的权限判定发生在 GitHub 每次 PUT 时；
// 这里只是提前问一次，把没有权限的令牌挡在登录页。
import { AUTHZ_OWNER, AUTHZ_REPO } from '@/config/authz'

const VERIFY_URL = `https://api.github.com/repos/${AUTHZ_OWNER}/${AUTHZ_REPO}`
const VERIFY_TIMEOUT = 12000

/** 允许的 classic token scope 一律没有；查出这些就说明令牌过宽 */
const BROAD_SCOPES = ['repo', 'public_repo', 'delete_repo', 'admin:org', 'write:org', 'admin:public_key']

export type AdminAuthReason =
  | 'no-token'
  | 'network'
  | 'invalid'
  | 'no-access'
  | 'read-only'
  | 'broad-scope'

export interface AdminAuthResult {
  ok: boolean
  reason?: AdminAuthReason
  /** GitHub 返回的该仓库权限 */
  push?: boolean
  /** classic token 会带这个头；fine-grained token 为空 */
  scopes?: string
  detail?: string
}

export const verifyAdminToken = async(rawToken: string): Promise<AdminAuthResult> => {
  const value = String(rawToken ?? '').trim()
  if (!value) return { ok: false, reason: 'no-token' }

  const controller = new AbortController()
  const timer = setTimeout(() => { controller.abort() }, VERIFY_TIMEOUT)
  try {
    const res = await fetch(VERIFY_URL, {
      headers: {
        Authorization: 'token ' + value,
        Accept: 'application/vnd.github+json',
        'User-Agent': 'Yieyu-Admin',
      },
      signal: controller.signal,
    })
    const scopes = String(res.headers.get('x-oauth-scopes') ?? '').trim()

    if (res.status === 401) return { ok: false, reason: 'invalid', scopes }
    if (res.status === 404) return { ok: false, reason: 'no-access', scopes }
    if (res.status === 403) return { ok: false, reason: 'no-access', scopes, detail: 'GitHub 返回 403（限流或权限不足）' }
    if (!res.ok) return { ok: false, reason: 'network', scopes, detail: `HTTP ${res.status}` }

    const data = await res.json() as { permissions?: { push?: boolean, admin?: boolean } }
    if (data?.permissions?.push !== true) return { ok: false, reason: 'read-only', scopes }

    const listed = scopes.split(',').map(item => item.trim().toLowerCase()).filter(Boolean)
    if (listed.some(item => BROAD_SCOPES.includes(item))) return { ok: false, reason: 'broad-scope', scopes }

    return { ok: true, push: true, scopes }
  } catch (err) {
    return { ok: false, reason: 'network', detail: (err as Error)?.message ?? 'unknown' }
  } finally {
    clearTimeout(timer)
  }
}

export const authErrorText = (result: AdminAuthResult): string => {
  switch (result.reason) {
    case 'no-token':
      return '请先粘贴 GitHub 令牌'
    case 'invalid':
      return '令牌无效或已过期（GitHub 返回 401）'
    case 'no-access':
      return `这把令牌没有 ${AUTHZ_OWNER}/${AUTHZ_REPO} 的访问权限：请新建 fine-grained token，只勾选该仓库`
    case 'read-only':
      return '令牌对该仓库只有读权限：令牌设置里把 Contents 改成 Read and write'
    case 'broad-scope':
      return `这是 classic token（scope: ${result.scopes}），权限覆盖你名下所有仓库。请改用只授权 ${AUTHZ_REPO} 的 fine-grained token`
    case 'network':
      return `连不上 GitHub，服务端校验没完成（${result.detail ?? '网络错误'}）。校验必须在线，请检查网络后重试`
    default:
      return '校验失败'
  }
}
