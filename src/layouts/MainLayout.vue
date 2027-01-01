<template>
  <q-layout
    view="hHh Lpr lFf"
    class="app-page-bg"
    :style="layoutStyle"
    @click.capture="handleRouteLinkClick"
  >
    <q-header ref="header" class="app-main-header shadow-1">
      <q-toolbar>
        <q-toolbar-title shrink class="row items-center no-wrap">
          <router-link
            :to="'/'"
            class="row items-center no-wrap text-white text-weight-bold"
            aria-label="Kikoeru 首页"
          >
            <span
              class="nav-logo-tile col-auto row items-center justify-center no-wrap"
              :class="$q.screen.gt.xs ? 'q-mr-sm' : ''"
              aria-hidden="true"
            >
              <img
                src="~assets/logo.png"
                alt=""
                width="28"
                height="28"
                draggable="false"
              >
            </span>
            <span class="gt-xs">Kikoeru</span>
          </router-link>
        </q-toolbar-title>

        <div class="nav-scroll col row no-wrap items-center overflow-hidden">
          <q-btn
            v-for="(item, index) in navItems"
            :key="'nav' + index"
            flat
            dense
            class="nav-btn col-auto q-mr-xs q-px-xs text-white"
            :class="{ 'nav-active': item.active === true }"
            :icon="item.icon"
            :label="showNavItemLabel(item) ? item.title : undefined"
            :aria-label="showNavItemLabel(item) ? undefined : item.title"
            :to="item.path"
            exact
            active-class="nav-active"
            @click="onNavClick(item)"
          />
        </div>

        <UserMenu
          class="col-auto q-ml-xs"
          :user-name="userName"
          :auth-enabled="authEnabled"
          :is-admin="isAdmin"
          :nsfw-mode="nsfwMode"
          :is-dark="themeIsDark"
          :theme-auto="themeAuto"
          :sleep-mode="sleepMode"
          @toggle-nsfw="toggleNsfwMode"
          @toggle-theme="toggleThemeMode"
          @auto-theme="activateThemeAutoMode"
          @open-sleep="showTimer = true"
          @open-password="passwordOpen = true"
          @logout="confirm = true"
        />

        <!-- 搜索不放在顶栏：媒体库页面内有搜索框，其他页面用 / 或 Ctrl+K 跳过去 -->
      </q-toolbar>

      <AudioPlayer />
    </q-header>

    <q-dialog
      v-model="confirm"
      aria-labelledby="logout-dialog-title"
      aria-describedby="logout-dialog-description"
    >
      <q-card class="logout-dialog">
        <q-card-section class="q-pb-sm">
          <div id="logout-dialog-title" class="text-h6">退出登录？</div>
          <div id="logout-dialog-description" class="text-body2 app-text-secondary q-mt-sm">
            退出后将停止播放，并清除本机的登录状态。
          </div>
          <div
            v-if="userName"
            class="logout-dialog__account row items-center no-wrap q-mt-md q-px-sm q-py-sm rounded-borders text-app-accent"
          >
            <q-icon name="person_outline" size="xs" />
            <span class="q-ml-sm text-caption app-text-secondary">当前账号</span>
            <span class="col q-ml-sm ellipsis text-body2 text-weight-medium app-text">{{ userName }}</span>
          </div>
        </q-card-section>

        <q-card-actions align="right">
          <q-btn
            flat
            color="app-accent"
            label="取消"
            v-close-popup
          />
          <q-btn
            flat
            color="app-danger"
            label="退出"
            @click="logout()"
            v-close-popup
          />
        </q-card-actions>
      </q-card>
    </q-dialog>

    <SleepMode v-model="showTimer" />
    <ChangePasswordDialog v-model="passwordOpen" :auth-enabled="authEnabled" />

    <!-- 作品详情面板（桌面端）：从左侧滑出并顶开内容，右侧作品列表仍可滚动 -->
    <q-drawer
      v-if="!isMobilePanel"
      side="left"
      :model-value="workId !== null"
      @update:model-value="$event === false && closePanel()"
      :width="panelWidth"
      bordered
      elevated
      content-class="app-surface"
    >
      <WorkPanel
        v-if="workId !== null"
        :key="workId"
        :workid="workId"
        @close="closePanel"
      />
    </q-drawer>

    <q-page-container>
      <router-view v-slot="{ Component }">
        <keep-alive include="Works">
          <component :is="Component" />
        </keep-alive>
      </router-view>
      <q-page-scroller v-if="workId === null || !isMobilePanel" position="bottom-right" :scroll-offset="150" :offset="[18, 18]">
        <q-btn fab-mini icon="keyboard_arrow_up" color="accent" />
      </q-page-scroller>

      <!-- 作品详情面板（移动端）：只覆盖内容区，header/footer 保持可见可操作 -->
      <transition name="work-panel-slide">
        <div
          v-if="isMobilePanel && workId !== null"
          class="work-panel-mobile fixed-top app-surface"
        >
          <WorkPanel :key="workId" :workid="workId" @close="closePanel" />
        </div>
      </transition>
    </q-page-container>

    <q-footer ref="footer" class="q-pa-none">
      <PlayerBar />
    </q-footer>
  </q-layout>
</template>

<script>
import PlayerBar from 'components/PlayerBar'
import AudioPlayer from 'components/AudioPlayer'
import SleepMode from 'components/SleepMode'
import UserMenu from 'components/UserMenu'
import ChangePasswordDialog from 'components/ChangePasswordDialog'
import WorkPanel from 'components/WorkPanel'
import NotifyMixin from '../mixins/Notification.js'
import { audioEngine } from '../services/AudioEngine'
import { endSession } from '../services/session'
import { setThemeMode } from '../services/theme'
import { ignoreNavigationFailure } from '../utils/navigation'
import { mapGetters, mapMutations, mapState } from 'vuex'

export default {
  name: 'MainLayout',

  mixins: [NotifyMixin],

  components: {
    PlayerBar,
    AudioPlayer,
    SleepMode,
    UserMenu,
    ChangePasswordDialog,
    WorkPanel
  },

  data () {
    return {
      confirm: false,
      showTimer: false,
      passwordOpen: false,
      headerHeight: 0,
      footerHeight: 0,
      chromeObserver: null,
      nsfwMode: false, // 封面打码模式，存 localStorage（每台设备各自记）
      sharedConfig: {}
    }
  },

  watch: {
    sharedConfig (config) {
      this.SET_REWIND_SEEK_TIME(config.rewindSeekTime);
      this.SET_FORWARD_SEEK_TIME(config.forwardSeekTime);
    },

    // 移动端播放器展开后会盖住详情面板，此时自动收起面板
    playerExpanded (expanded) {
      if (expanded === true && this.isMobilePanel === true) {
        this.closePanel()
      }
    },

    // 浮层面板打开时锁住背后页面的滚动，关掉（或切到桌面端抽屉）时解锁。
    // immediate：直接访问 /work/:id 时，路由守卫会在 Layout 创建前就打开面板
    mobilePanelOpen: {
      immediate: true,
      handler (open) {
        this.toggleBodyScrollLock(open)

        // 浮层面板占满整个内容区，展开的播放器卡片固定在右下角，两块叠在同
        // 一块屏幕上会互相遮挡，这里让面板留下、把播放器收回播放条
        if (open === true) this.collapsePlayer()
      }
    },

    // 窗口从浮层档跨到桌面档时先收起面板：Quasar 的抽屉要用新的布局宽度判断
    // 自己是不是浮层，旧宽度会让它把自己当成浮层并锁死页面滚动
    isMobilePanel (isMobile, wasMobile) {
      if (wasMobile === true && isMobile === false && this.workId !== null) {
        this.closePanel()
      }
    },

    // 兼容旧 /settings 链接：路由会重定向到 /works?password=1，
    // 这里打开修改密码对话框并把参数从地址栏清掉。
    '$route.query.password' (value) {
      if (value === '1') this.openPasswordFromQuery()
    },

    // 弹窗打开时切到别的页面（包括浏览器后退）就收起，避免页面变了弹窗还盖着。
    // 从 /settings 重定向过来的那次跳转带 password=1，不能在这里关掉。
    '$route.path' (to, from) {
      if (to === from || this.$route.query.password === '1') return
      this.passwordOpen = false
    },
  },

  created () {
    // 主界面也会保持一条带当前账号身份的 socket 连接，用于接收历史记录等
    // 只属于当前用户的实时事件。管理员进入 /admin 后沿用同一条连接。
    const token = this.$q.localStorage.getItem('jwt-token') || ''
    this.$socket.io.opts.query.auth_token = token

    if (!this.$socket.connected) {
      this.$socket.open()
    }
  },

  sockets: {
    // 服务端主动断开表示账号已经被禁用或删除，主界面也需要立即结束会话
    disconnect (reason) {
      if (reason !== 'io server disconnect') return

      if (endSession(this)) {
        this.showWarnNotif('当前账号已被禁用或删除，已退出登录')
      }
    }
  },

  mounted () {
    this.initUser();
    this.readSharedConfig();
    this.measureChrome();

    // 放在 mounted 里也能用：封面在本布局的 router-view 里渲染，
    // 这里挂类不晚于首屏封面出现
    this.readNsfwMode();
    this.openPasswordFromQuery();

    window.addEventListener('resize', this.measureChrome);
    window.addEventListener('keydown', this.handlePanelKeyEvent);
    window.addEventListener('keydown', this.handleSearchShortcut);

    if (typeof ResizeObserver !== 'undefined') {
      this.chromeObserver = new ResizeObserver(this.measureChrome);
      [this.$refs.header, this.$refs.footer].forEach((ref) => {
        ref && this.chromeObserver.observe(ref.$el);
      });
    }

  },

  beforeUnmount () {
    window.removeEventListener('resize', this.measureChrome);
    window.removeEventListener('keydown', this.handlePanelKeyEvent);
    window.removeEventListener('keydown', this.handleSearchShortcut);
    this.chromeObserver && this.chromeObserver.disconnect();
    this.toggleBodyScrollLock(false);
  },

  computed: {
    ...mapState('User', {
      userName: 'name',
      authEnabled: 'auth',
      userGroup: 'group'
    }),

    ...mapState('WorkPanel', {
      workId: 'workId',
      panelWidth: 'panelWidth'
    }),

    ...mapState('AudioPlayer', {
      playerHide: 'hide',
      sleepMode: 'sleepMode'
    }),

    ...mapGetters('AudioPlayer', [
      'hasTrack'
    ]),

    isLabelRoute () {
      return ['/circles', '/tags', '/vas'].includes(this.$route.path)
    },

    isAdmin () {
      return this.userGroup === 'administrator'
    },

    themeIsDark () {
      return this.$q.dark.isActive === true
    },

    themeAuto () {
      return this.$q.dark.mode === 'auto'
    },

    // 顶部导航只保留业务入口；播放定时、修改密码、控制台、退出登录
    // 以及封面打码、深色模式都收进了头像菜单。
    navItems () {
      return [
        {
          title: '音声',
          icon: 'widgets',
          path: '/works',
          primary: true
        },
        {
          title: '进度',
          icon: 'bookmarks',
          path: '/progress',
          primary: true
        },
        {
          title: '分类',
          icon: 'category',
          path: this.isLabelRoute ? this.$route.path : '/circles',
          primary: true
        }
      ]
    },

    showNavItemLabel () {
      return (item) => item.primary === true
    },

    // 播放器卡片是否正在展开显示
    playerExpanded () {
      return this.playerHide === false && this.hasTrack
    },

    // 移动端详情面板是浮层，打开时要盖住内容并且不让背后页面滚动
    mobilePanelOpen () {
      return this.workId !== null && this.isMobilePanel === true
    },

    isMobilePanel () {
      return this.$q.screen.lt.md
    },

    // 把 header 实际高度通过 CSS 变量暴露给页面，
    // 页面里的吸顶搜索条要刚好贴在 header 下面（播放器展开时 header 会变高）
    layoutStyle () {
      return {
        '--app-header-height': `${this.headerHeight}px`,
        '--app-footer-height': `${this.footerHeight}px`
      }
    },

  },

  methods: {
    ...mapMutations('AudioPlayer', [
      'SET_REWIND_SEEK_TIME',
      'SET_FORWARD_SEEK_TIME',
      'SET_HIDE'
    ]),
    ...mapMutations('WorkPanel', {
      closeWorkPanel: 'CLOSE'
    }),

    measureChrome () {
      const header = this.$refs.header && this.$refs.header.$el;
      const footer = this.$refs.footer && this.$refs.footer.$el;
      this.headerHeight = header ? header.offsetHeight : 0;
      this.footerHeight = footer ? footer.offsetHeight : 0;
    },

    // 面板打开期间锁住页面滚动，避免滚动"漏"到底下看不到的列表上
    toggleBodyScrollLock (locked) {
      if (locked === true) {
        document.body.classList.add('work-panel-locked')
      } else {
        document.body.classList.remove('work-panel-locked')
      }
    },

    // 浮层（中/小屏）详情面板和展开的播放器卡片抢的是同一块屏幕，只能留一个：
    // 面板打开时把播放器收回底部播放条。反方向见 playerExpanded——展开播放器
    // 就收起面板；两边都是"后动手的那个留下"，不会出现两个都开着、互相遮挡
    // 而且播放条还跟着消失（连播放控制都够不到）的状态。
    //
    // 只在播放器真的展开时收：hide 的初值就是 false（还没播过也算"展开"），
    // 这时去写它会让之后第一次播放直接以收起态出现
    collapsePlayer () {
      if (this.playerExpanded === true) {
        this.SET_HIDE(true)
      }
    },

    closePanel () {
      this.closeWorkPanel();
    },

    // 重复导航不会改变 $route，也就不会触发 App.vue 里的路由监听。
    // 因此要在路由链接被点击时先收起浮层，再让 Vue Router 决定是否真正跳转。
    handleRouteLinkClick (event) {
      if (event.defaultPrevented || event.button !== 0) return
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return

      const link = event.target.closest('a[href]')
      if (!link) return

      const href = new URL(link.href, window.location.href)
      if (href.origin !== window.location.origin) return

      this.collapsePlayer()
      if (this.workId !== null) this.closePanel()
    },

    handlePanelKeyEvent (event) {
      if (event.key !== 'Escape' || this.workId === null) return;

      // 面板里的评论弹层等自己会处理 Esc，不要跟着把面板一起关掉
      if (document.querySelector('.q-dialog') !== null) return;

      this.closePanel();
    },

    // 顶栏不再放搜索按钮：用 / 或 Ctrl/Cmd+K 跳到媒体库并聚焦页面里的搜索框
    handleSearchShortcut (event) {
      const isSlash = event.key === '/' && !event.ctrlKey && !event.metaKey && !event.altKey
      const isCmdK = (event.ctrlKey || event.metaKey) && (event.key === 'k' || event.key === 'K')
      if (isSlash !== true && isCmdK !== true) return

      // 正在输入框里打字、或弹层打开时不要抢键
      const el = document.activeElement
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable === true)) return
      if (document.querySelector('.q-dialog') !== null) return

      event.preventDefault()
      const query = this.$route.name === 'works'
        ? { ...this.$route.query, focusSearch: '1' }
        : { focusSearch: '1' }
      ignoreNavigationFailure(this.$router.push({ path: '/works', query }))
    },

    initUser () {
      this.$axios.get('/api/auth/me')
        .then((res) => {
          this.$store.commit('User/INIT', res.data.user)
          this.$store.commit('User/SET_AUTH', res.data.auth)
        })
        .catch((error) => {
          if (error.response) {
            // 请求已发出，但服务器响应的状态码不在 2xx 范围内
            if (error.response.status === 401) {
              // token 失效 / 账号被禁用或被删除：清干净本地会话再回登录页
              // （两个请求同时 401 时只有先到的那个提示）
              if (endSession(this)) {
                this.showWarnNotif(error.response.data.error || '登录状态已失效，请重新登录')
              }
            } else {
              this.showErrNotif(error.response.data.error || `${error.response.status} ${error.response.statusText}`)
            }
          } else {
            this.showErrNotif(error.message || error)
          }
        })
    },

    readSharedConfig(){
      this.$axios.get('/api/config/shared')
        .then((response) => {
           this.sharedConfig = response.data.sharedConfig;
        })
        .catch((error) => {
          if (error.response) {
            // 请求已发出，但服务器响应的状态码不在 2xx 范围内
            if (error.response.status === 401) {
              // token 失效 / 账号被禁用或被删除：清干净本地会话再回登录页
              // （两个请求同时 401 时只有先到的那个提示）
              if (endSession(this)) {
                this.showWarnNotif(error.response.data.error || '登录状态已失效，请重新登录')
              }
            } else {
              this.showErrNotif(error.response.data.error || `${error.response.status} ${error.response.statusText}`)
            }
          } else {
            this.showErrNotif(error.message || error)
          }
        })
    },

    // 路由项由 Vue Router 处理；这里只执行主题、定时器等无路由的导航动作
    onNavClick (item) {
      item.action && item.action()
    },

    toggleThemeMode () {
      setThemeMode(this.$q, this.$q.dark.isActive === true ? 'light' : 'dark')
    },

    activateThemeAutoMode () {
      if (this.$q.dark.mode === 'auto') return

      setThemeMode(this.$q, 'auto')
      this.showSuccNotif('已进入跟随系统模式')
    },

    // 从 /settings 重定向过来时打开修改密码对话框，并移除地址栏里的临时参数。
    openPasswordFromQuery () {
      if (this.$route.query.password !== '1') return

      this.passwordOpen = true
      const query = { ...this.$route.query }
      delete query.password
      ignoreNavigationFailure(this.$router.replace({ path: this.$route.path, query }))
    },

    // NSFW 模式：本地偏好，逻辑全在 CSS（body.nsfw-mode .cover-mask），
    // 所以这里只负责读写 localStorage 和挂类
    readNsfwMode () {
      this.nsfwMode = localStorage.getItem('nsfwMode') === 'true'
      this.applyNsfwMode()
    },

    applyNsfwMode () {
      document.body.classList.toggle('nsfw-mode', this.nsfwMode === true)
    },

    toggleNsfwMode () {
      this.nsfwMode = this.nsfwMode !== true
      this.applyNsfwMode()
      localStorage.setItem('nsfwMode', String(this.nsfwMode))

      // 锁屏 / 通知栏的封面不在 CSS 管辖范围，要重新推一次媒体信息
      const engine = audioEngine()
      if (engine) engine.setMediaSession()
    },

    logout () {
      // 主动登出：停播 + 清本地会话 + 断开 socket + 回登录页，细节见 services/session.js
      endSession(this)
    }
  },
}
</script>


<style lang="scss" scoped>
// 导航栏 logo 的粉色圆角矩形底由代码绘制，图片本体保持透明；
// Quasar 的 rounded-borders 固定 4px 且主题色里没有这个粉色，
// 无法用工具类还原设计，因此只补最小范围的尺寸、底色和圆角，
// 内部布局与居中仍交给 Quasar 的 row / items-center / justify-center。
.nav-logo-tile {
  width: 32px;
  height: 32px;
  background: #ffc7d9;
  border-radius: 7px;
}

.logout-dialog {
  width: min(360px, calc(100vw - 32px));
}

.logout-dialog__account {
  background: color-mix(in srgb, currentColor 8%, transparent);
}

// 移动端作品详情面板：只覆盖内容区（header 与 footer 之间）
  .work-panel-mobile {
    top: var(--app-header-height, 0px);
    bottom: var(--app-footer-height, 0px);
    z-index: 2500;
  }

// 移动端详情面板的滑入/滑出（与桌面端一致，从左侧进出）
  .work-panel-slide-enter-active,
  .work-panel-slide-leave-active {
    transition: transform 0.3s cubic-bezier(0.215, 0.61, 0.355, 1);
  }

  .work-panel-slide-enter-from,
  .work-panel-slide-leave-to {
    transform: translate3d(-100%, 0, 0);
  }
</style>
