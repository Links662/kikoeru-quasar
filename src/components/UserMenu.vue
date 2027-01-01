<template>
  <q-btn
    flat
    dense
    rounded
    no-caps
    no-wrap
    class="user-menu-trigger"
    :aria-label="triggerLabel"
    aria-haspopup="dialog"
    :aria-expanded="menuOpen"
  >
    <q-avatar
      v-if="userInitial"
      size="28px"
      color="white"
      text-color="primary"
      font-size="14px"
      class="text-weight-bold"
    >
      {{ userInitial }}
    </q-avatar>
    <q-icon v-else name="person" size="22px" class="text-white" aria-hidden="true" />
    <span
      v-if="userName"
      class="user-menu-trigger__name gt-xs ellipsis q-ml-sm text-white text-weight-medium"
    >
      {{ userName }}
    </span>
    <q-icon
      name="expand_more"
      size="18px"
      class="q-ml-xs text-white"
      :class="{ 'rotate-180': menuOpen }"
      aria-hidden="true"
    />

    <q-menu
      v-model="menuOpen"
      class="user-menu"
      anchor="bottom right"
      self="top right"
      :offset="[0, 16]"
      :auto-close="false"
      role="dialog"
      aria-label="用户菜单"
      @show="clearPendingAction"
      @hide="runPendingAction"
    >
      <q-card flat class="user-menu__card app-surface app-text">
        <q-card-section class="q-pa-sm">
          <div class="row q-col-gutter-sm">
            <div
              v-for="tile in quickTiles"
              :key="tile.key"
              :class="tile.fullWidth ? 'col-12' : 'col-6'"
            >
              <q-btn
                class="user-quick-tile full-width"
                unelevated
                no-caps
                no-wrap
                align="left"
                padding="6px 10px"
                :icon="tile.icon"
                :label="tile.label"
                :color="tile.active ? 'app-accent' : undefined"
                :text-color="tile.active ? 'app-accent-contrast' : undefined"
                :aria-label="tile.ariaLabel"
                :aria-pressed="tile.pressed"
                @click="tile.action"
                v-touch-hold:550.mouse="tile.holdAction"
              />
            </div>
          </div>
        </q-card-section>

        <q-separator />

        <q-list dense>
          <q-item class="user-menu__item" clickable v-ripple @click="openSleep">
            <q-item-section avatar class="user-menu__item-avatar">
              <q-icon name="schedule" />
            </q-item-section>
            <q-item-section class="text-caption">{{ sleepLabel }}</q-item-section>
            <q-item-section side>
              <div class="row items-center no-wrap">
                <span
                  v-if="sleepMode"
                  class="text-caption app-text-secondary q-mr-sm"
                >已开启</span>
                <q-icon name="chevron_right" size="sm" aria-hidden="true" />
              </div>
            </q-item-section>
          </q-item>

          <q-item class="user-menu__item" clickable v-ripple @click="openPassword">
            <q-item-section avatar class="user-menu__item-avatar">
              <q-icon name="vpn_key" />
            </q-item-section>
            <q-item-section class="text-caption">修改密码</q-item-section>
            <q-item-section side>
              <q-icon name="chevron_right" aria-hidden="true" />
            </q-item-section>
          </q-item>

          <q-item
            v-if="isAdmin"
            class="user-menu__item"
            clickable
            v-ripple
            to="/admin"
            @click="closeMenu"
          >
            <q-item-section avatar class="user-menu__item-avatar">
              <q-icon name="tune" />
            </q-item-section>
            <q-item-section class="text-caption">控制台</q-item-section>
            <q-item-section side>
              <q-icon name="chevron_right" aria-hidden="true" />
            </q-item-section>
          </q-item>

          <template v-if="authEnabled">
            <q-separator />
            <q-item
              class="user-menu__item text-app-danger"
              clickable
              v-ripple
              @click="requestLogout"
            >
              <q-item-section avatar class="user-menu__item-avatar">
                <q-icon name="logout" />
              </q-item-section>
              <q-item-section class="text-caption">退出登录</q-item-section>
            </q-item>
          </template>
        </q-list>
      </q-card>
    </q-menu>
  </q-btn>
</template>

<script>
export default {
  name: 'UserMenu',

  props: {
    userName: {
      type: String,
      default: ''
    },
    authEnabled: {
      type: Boolean,
      default: false
    },
    isAdmin: {
      type: Boolean,
      default: false
    },
    nsfwMode: {
      type: Boolean,
      default: false
    },
    isDark: {
      type: Boolean,
      default: false
    },
    themeAuto: {
      type: Boolean,
      default: false
    },
    sleepMode: {
      type: Boolean,
      default: false
    }
  },

  emits: [
    'toggle-nsfw',
    'toggle-theme',
    'auto-theme',
    'open-sleep',
    'open-password',
    'logout'
  ],

  data () {
    return {
      menuOpen: false,
      pendingAction: null
    }
  },

  computed: {
    userInitial () {
      const name = this.userName.trim()
      if (!name) return ''
      return Array.from(name)[0].toUpperCase()
    },

    triggerLabel () {
      return this.userName ? `打开 ${this.userName} 的用户菜单` : '打开用户菜单'
    },

    themeLabel () {
      if (this.themeAuto) return '跟随系统'
      return this.isDark ? '深色模式' : '浅色模式'
    },

    sleepLabel () {
      return '播放定时'
    },

    quickTiles () {
      const coverState = this.nsfwMode ? '已开启' : '已关闭'
      const themeLabel = this.themeLabel

      return [
        {
          key: 'nsfw',
          icon: this.nsfwMode ? 'hide_image' : 'image',
          label: '封面打码',
          active: this.nsfwMode,
          pressed: this.nsfwMode,
          ariaLabel: `封面打码，当前${coverState}`,
          action: () => this.$emit('toggle-nsfw')
        },
        {
          key: 'theme',
          icon: this.isDark ? 'dark_mode' : 'light_mode',
          label: themeLabel,
          active: this.isDark,
          pressed: this.isDark,
          ariaLabel: themeLabel,
          action: () => this.$emit('toggle-theme'),
          holdAction: () => this.$emit('auto-theme')
        }
      ]
    }
  },

  methods: {
    closeMenu () {
      this.menuOpen = false
    },

    openSleep () {
      this.pendingAction = 'sleep'
      this.menuOpen = false
    },

    openPassword () {
      this.pendingAction = 'password'
      this.menuOpen = false
    },

    requestLogout () {
      this.pendingAction = 'logout'
      this.menuOpen = false
    },

    // 如果在收起动画结束前又点开了菜单，取消尚未执行的弹窗动作。
    clearPendingAction () {
      this.pendingAction = null
    },

    // 等菜单收起后再打开弹窗，避免两个浮层同时抢焦点。
    runPendingAction () {
      const action = this.pendingAction
      this.pendingAction = null
      if (action === 'sleep') this.$emit('open-sleep')
      if (action === 'password') this.$emit('open-password')
      if (action === 'logout') this.$emit('logout')
    }
  }
}
</script>

<style lang="scss" scoped>
// Quasar 没有在弹性布局中限制文本最大宽度的工具类；配合 ellipsis 防止长用户名挤压导航。
.user-menu-trigger__name {
  max-width: 10rem;
}

// QMenu 会被 teleport 到 body，Vue 不会把本组件的 scoped data-v 属性加到
// q-menu 根节点上；宽度、圆角和按钮样式必须用 :global 才能命中。
// 之前 .user-menu[data-v-xxx] 从未匹配，菜单回退到 QMenu 的 max-content，
// 所以移动端没有按 100vw - 24px 撑开。
// 桌面端宽度 280px：两列按钮各约 120px，内容宽约 100px；
// 图标 24px + 间距 12px + 四字标签 56px = 92px，容纳后仍有余量，避免换行。
:global(.q-menu.user-menu) {
  width: 280px;
  max-width: calc(100vw - 24px);
  border-radius: $cover-card-border-radius;
}

:global(.user-quick-tile) {
  border-radius: $cover-card-border-radius;
  background: color-mix(in srgb, var(--app-text) 8%, transparent);
  color: var(--app-text);
}

// 快捷按钮图标列在菜单左侧 26px、文字列在 62px（卡片 16 + 按钮左内边距 10）；
// 下方入口沿用同一网格：列表左内边距 26px + 头像列 36px = 文字列 62px。
:global(.user-menu__item) {
  padding-left: 26px;
}

:global(.user-menu__item-avatar) {
  min-width: 36px;
  padding-right: 12px;
}

@media (max-width: $breakpoint-xs-max) {
  :global(.q-menu.user-menu) {
    width: calc(100vw - 24px);
  }
}
</style>
