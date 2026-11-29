import { isNavigationFailure, NavigationFailureType } from 'vue-router'

const IGNORED_FAILURES =
  NavigationFailureType.aborted |
  NavigationFailureType.cancelled |
  NavigationFailureType.duplicated

export const ignoreNavigationFailure = navigation => navigation.catch((error) => {
  if (!isNavigationFailure(error, IGNORED_FAILURES)) {
    console.error('路由导航失败:', error)
  }
  return null
})
