<template>
  <q-dialog
    :model-value="modelValue"
    aria-labelledby="user-settings-dialog-title"
    @update:model-value="$emit('update:modelValue', $event)"
  >
    <q-card class="user-settings-dialog app-surface app-text column no-wrap overflow-hidden">
      <q-card-section class="col-auto row items-start no-wrap q-px-md q-pt-md q-pb-sm">
        <div class="col">
          <div id="user-settings-dialog-title" class="text-h6">个人设置</div>
          <div class="text-caption app-text-secondary q-mt-xs">
            <template v-if="userName">当前账号：{{ userName }}。 </template>这些设置仅对当前账号生效，不同账号可以分别配置。
          </div>
        </div>
        <q-btn
          flat
          round
          dense
          icon="close"
          aria-label="关闭个人设置"
          @click="closeDialog"
        />
      </q-card-section>

      <q-separator />

      <q-card-section class="col-shrink scroll q-px-md q-py-md">
        <q-banner v-if="settingsLoadError" class="bg-warning text-dark q-mb-md" dense>
          加载个人设置失败，当前无法保存，请重试。
          <template v-slot:action>
            <q-btn
              flat
              no-caps
              color="dark"
              label="重新加载"
              :loading="loadingSettings"
              @click="requestSettings"
            />
          </template>
        </q-banner>

        <q-form @submit="saveSettings">
          <q-card flat bordered no-shadow class="q-mb-md">
            <q-toolbar>
              <q-toolbar-title>内容与分页</q-toolbar-title>
            </q-toolbar>

            <q-list>
              <q-item v-for="field in contentFields" :key="field.key">
                <q-item-section>
                  <q-item-label>{{ field.label }}</q-item-label>
                  <q-item-label caption>{{ field.caption }}</q-item-label>
                </q-item-section>

                <q-item-section side>
                  <q-input
                    v-model.number="settings[field.key]"
                    :aria-label="field.label"
                    type="number"
                    :min="field.min"
                    :max="field.max"
                    step="1"
                    input-class="text-right"
                    class="admin-field"
                    :disable="loadingSettings || !settingsLoaded"
                    :rules="[value => validateSetting(field, value)]"
                    lazy-rules
                    dense
                  />
                </q-item-section>
              </q-item>
            </q-list>

            <q-separator />

            <q-toolbar>
              <q-toolbar-title>播放器设置</q-toolbar-title>
            </q-toolbar>

            <q-list>
              <q-item v-for="field in playerFields" :key="field.key">
                <q-item-section>
                  <q-item-label>{{ field.label }}</q-item-label>
                  <q-item-label caption>{{ field.caption }}</q-item-label>
                </q-item-section>

                <q-item-section side>
                  <q-input
                    v-model.number="settings[field.key]"
                    :aria-label="field.label"
                    type="number"
                    :min="field.min"
                    :max="field.max"
                    step="1"
                    input-class="text-right"
                    class="admin-field"
                    :disable="loadingSettings || !settingsLoaded"
                    :rules="[value => validateSetting(field, value)]"
                    lazy-rules
                    dense
                  />
                </q-item-section>
              </q-item>
            </q-list>

            <q-inner-loading :showing="loadingSettings" label="正在加载设置…" />
          </q-card>

          <div class="row justify-end q-mb-md">
            <q-btn
              unelevated
              no-caps
              color="primary"
              label="保存设置"
              type="submit"
              :loading="savingSettings"
              :disable="loadingSettings || !settingsLoaded"
            />
          </div>
        </q-form>

        <q-form v-if="authEnabled" @submit="changePassword">
          <q-card flat bordered no-shadow class="q-mb-md">
            <q-toolbar>
              <q-toolbar-title>修改密码</q-toolbar-title>
            </q-toolbar>

            <q-card-section class="q-pt-none">
              <div class="text-caption app-text-secondary">
                修改成功后会自动退出登录，请使用新密码重新登录。
              </div>

              <div class="row q-col-gutter-md q-mt-xs">
                <div class="col-12 col-md-4">
                  <q-input
                    v-model="passwordForm.currentPassword"
                    type="password"
                    autocomplete="current-password"
                    label="当前密码"
                    outlined
                    dense
                    :disable="changingPassword"
                    :rules="[validateCurrentPassword]"
                    lazy-rules
                  />
                </div>

                <div class="col-12 col-md-4">
                  <q-input
                    v-model="passwordForm.newPassword"
                    type="password"
                    autocomplete="new-password"
                    label="新密码"
                    outlined
                    dense
                    :disable="changingPassword"
                    :rules="[validateNewPassword]"
                    lazy-rules
                  />
                </div>

                <div class="col-12 col-md-4">
                  <q-input
                    v-model="passwordForm.confirmPassword"
                    type="password"
                    autocomplete="new-password"
                    label="确认新密码"
                    outlined
                    dense
                    :disable="changingPassword"
                    :rules="[validateConfirmPassword]"
                    lazy-rules
                  />
                </div>
              </div>
            </q-card-section>
          </q-card>

          <div class="row justify-end q-mb-md">
            <q-btn
              unelevated
              no-caps
              color="primary"
              label="修改密码"
              type="submit"
              :loading="changingPassword"
            />
          </div>
        </q-form>
      </q-card-section>
    </q-card>
  </q-dialog>
</template>

<script>
import { mapState } from 'vuex'
import NotifyMixin from '../mixins/Notification.js'
import { endSession } from '../services/session'
import {
  DEFAULT_USER_SETTINGS,
  USER_SETTING_LIMITS,
  isValidUserSetting,
  normalizeUserSettings
} from '../utils/userSettings'

const EMPTY_PASSWORD_FORM = {
  currentPassword: '',
  newPassword: '',
  confirmPassword: ''
}

export default {
  name: 'UserSettingsDialog',

  mixins: [NotifyMixin],

  props: {
    modelValue: {
      type: Boolean,
      default: false
    }
  },

  emits: ['update:modelValue'],

  data () {
    const limit = (key) => USER_SETTING_LIMITS[key]

    return {
      settings: { ...DEFAULT_USER_SETTINGS },
      loadingSettings: false,
      settingsLoaded: false,
      settingsLoadError: false,
      savingSettings: false,
      settingsRequestId: 0,
      contentFields: [
        {
          key: 'pageSize',
          label: '作品列表每页数量',
          caption: '默认 12，可填 1–100',
          ...limit('pageSize')
        },
        {
          key: 'listPageSize',
          label: '分类列表每页数量',
          caption: '默认 50，可填 1–200',
          ...limit('listPageSize')
        },
        {
          key: 'recentCount',
          label: '最近播放显示数量',
          caption: '默认 20，可填 1–100',
          ...limit('recentCount')
        }
      ],
      playerFields: [
        {
          key: 'rewindSeekTime',
          label: '后退按钮跳跃秒数',
          caption: '默认 5，可填 1–60',
          ...limit('rewindSeekTime')
        },
        {
          key: 'forwardSeekTime',
          label: '前进按钮跳跃秒数',
          caption: '默认 30，可填 1–300',
          ...limit('forwardSeekTime')
        }
      ],
      passwordForm: { ...EMPTY_PASSWORD_FORM },
      changingPassword: false
    }
  },

  computed: {
    ...mapState('User', {
      authEnabled: 'auth',
      userName: 'name'
    })
  },

  watch: {
    modelValue: {
      immediate: true,
      handler (visible) {
        if (!visible) return

        this.passwordForm = { ...EMPTY_PASSWORD_FORM }
        this.requestSettings()
      }
    }
  },

  methods: {
    requestSettings () {
      const currentRequestId = ++this.settingsRequestId
      this.loadingSettings = true
      this.settingsLoadError = false
      this.$axios.get('/api/credentials/settings')
        .then((response) => {
          // 关闭后重新打开会再次请求；丢弃上一次打开遗留的过期响应。
          if (currentRequestId !== this.settingsRequestId) return
          const settings = normalizeUserSettings(response.data && response.data.settings)
          this.settings = settings
          this.settingsLoaded = true
          this.applySettings(settings)
        })
        .catch((error) => {
          if (currentRequestId !== this.settingsRequestId) return
          // 没拿到服务端数据时保持表单禁用，避免用默认值覆盖用户已保存的设置。
          this.settingsLoaded = false
          this.settingsLoadError = true
          this.showRequestError(error, '加载设置失败')
        })
        .finally(() => {
          if (currentRequestId === this.settingsRequestId) {
            this.loadingSettings = false
          }
        })
    },

    async saveSettings () {
      if (this.savingSettings || this.loadingSettings || !this.settingsLoaded) return

      const payload = {}
      Object.keys(DEFAULT_USER_SETTINGS).forEach((key) => {
        payload[key] = Number(this.settings[key])
      })

      this.savingSettings = true
      try {
        const response = await this.$axios.put('/api/credentials/settings', {
          settings: payload
        })
        const saved = normalizeUserSettings(
          response.data && response.data.settings ? response.data.settings : payload
        )
        this.settings = saved
        this.applySettings(saved)
        this.showSuccNotif('设置已保存')
      } catch (error) {
        this.showRequestError(error, '保存设置失败')
      } finally {
        this.savingSettings = false
      }
    },

    // 个人设置是每账号的：写进 User 让缓存中的 Works 感知 pageSize；
    // 播放器跳跃秒数写进 AudioPlayer，当前播放立即使用新值。
    applySettings (settings) {
      this.$store.commit('User/SET_SETTINGS', settings)
      this.$store.commit('AudioPlayer/SET_REWIND_SEEK_TIME', settings.rewindSeekTime)
      this.$store.commit('AudioPlayer/SET_FORWARD_SEEK_TIME', settings.forwardSeekTime)
    },

    async changePassword () {
      if (this.changingPassword) return

      this.changingPassword = true
      try {
        await this.$axios.put('/api/credentials/password', {
          currentPassword: this.passwordForm.currentPassword,
          newPassword: this.passwordForm.newPassword
        })
        this.passwordForm = { ...EMPTY_PASSWORD_FORM }
        this.showSuccNotif('密码已修改，请重新登录')
        endSession(this)
        // 修改密码会跳转登录页并卸载布局；主动关闭可避免跳转失败时弹窗仍停留在页面上。
        this.closeDialog()
      } catch (error) {
        this.showRequestError(error, '修改密码失败')
      } finally {
        this.changingPassword = false
      }
    },

    closeDialog () {
      this.$emit('update:modelValue', false)
    },

    validateSetting (field, value) {
      const number = Number(value)
      if (value === '' || value === null || value === undefined || !Number.isInteger(number)) {
        return `${field.label}必须填写整数`
      }
      if (!isValidUserSetting(field.key, number)) {
        return `${field.label}范围为 ${field.min} 到 ${field.max}`
      }
      return true
    },

    validateCurrentPassword (value) {
      return Boolean(value) || '请输入当前密码'
    },

    validateNewPassword (value) {
      if (!value) return '请输入新密码'
      return value.length >= 5 || '新密码长度至少为 5'
    },

    validateConfirmPassword (value) {
      if (!value) return '请再次输入新密码'
      return value === this.passwordForm.newPassword || '两次输入的新密码不一致'
    },

    // 401 走会话边界；其他错误（包括当前密码错误 422）用通知展示。
    showRequestError (error, fallback) {
      if (!error.response) {
        this.showErrNotif(error.message || fallback)
        return
      }
      if (error.response.status === 401) {
        if (endSession(this)) {
          this.showWarnNotif(
            (error.response.data && error.response.data.error) || '登录状态已失效，请重新登录'
          )
        }
        return
      }

      const data = error.response.data || {}
      const message = data.error || data.message ||
        (Array.isArray(data.errors) && data.errors[0] && data.errors[0].msg)

      if (message) {
        this.showErrNotif(message)
      } else {
        this.showErrNotif(`${error.response.status} ${error.response.statusText || fallback}`)
      }
    }
  }
}
</script>

<style scoped>
/* q-dialog 没有宽度属性，且桌面端会把 minimized 卡片限宽到 560px；这里只声明弹窗尺寸和滚动高度。 */
.user-settings-dialog {
  width: min(760px, calc(100vw - 24px));
  max-width: min(760px, calc(100vw - 24px));
  max-height: calc(var(--q-dialog-viewport-height, 100dvh) - 48px);
}
</style>
