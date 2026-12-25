/**
 * The one place the app is ever allowed to reload itself.
 *
 * There is no polling and no auto-reload anywhere else: a running session is
 * never interrupted. If a newer service worker really takes over a page that
 * was already controlled, we reload at most once per build, so an update can
 * never turn into a reload loop.
 */
declare const __BUILD_ID__: string

export const buildId = typeof __BUILD_ID__ === 'string' ? __BUILD_ID__ : 'dev'

const KEY = 'habit:reloaded-for'

export function reloadOnceForBuild(): void {
  try {
    if (window.localStorage.getItem(KEY) === buildId) return
    window.localStorage.setItem(KEY, buildId)
  } catch {
    return
  }
  window.location.reload()
}
