import { createRouter, createWebHistory, createWebHashHistory } from 'vue-router'

import routes from './routes'
import { audioEngine } from '../services/AudioEngine'

export default function ({ store }) {
  const Router = createRouter({
    scrollBehavior(to, from, savedPosition) {
      if (savedPosition) {
        return savedPosition
      } else {
        return { x: 0, y: 0 }
      }
    },
    routes,

    // 路由模式和基路径由 Quasar 构建配置注入。
    history: process.env.VUE_ROUTER_MODE === 'hash'
      ? createWebHashHistory(process.env.VUE_ROUTER_BASE)
      : createWebHistory(process.env.VUE_ROUTER_BASE)
  })

  // 登录页是会话边界，其他路由切换不应打断播放。
  Router.beforeEach((to, from, next) => {
    if (to.path === '/login') {
      const engine = audioEngine()
      if (engine) engine.stop()
    }

    next()
  })

  // /work/:id 在站内保留当前页面，外链或刷新则在作品列表上打开面板。
  Router.beforeEach((to, from, next) => {
    const matched = to.path.match(/^\/work\/(\d+)\/?$/)

    if (matched === null) {
      next()
      return
    }

    store.commit('WorkPanel/OPEN', Number(matched[1]))

    if (from.matched.length === 0) {
      next({ name: 'works', replace: true })
      return
    }

    next(false)
  })

  return Router
}
