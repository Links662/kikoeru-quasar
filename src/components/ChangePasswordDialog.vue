<template>
  <q-dialog
    :model-value="modelValue"
    aria-labelledby="change-password-dialog-title"
    @update:model-value="$emit('update:modelValue', $event)"
  >
    <q-card class="change-password-dialog app-surface app-text overflow-hidden">
      <q-card-section class="row items-start no-wrap q-px-md q-pt-md q-pb-sm">
        <div class="col">
          <div id="change-password-dialog-title" class="text-h6">修改密码</div>
          <div class="text-caption app-text-secondary q-mt-xs">
            <template v-if="userName">当前账号：{{ userName }}。 </template>
            <template v-if="authEnabled">修改成功后会自动退出登录，请使用新密码重新登录。</template>
            <template v-else>当前未启用用户验证，无需修改密码。</template>
          </div>
        </div>
        <q-btn
          flat
          round
          dense
          icon="close"
          aria-label="关闭修改密码"
          @click="closeDialog"
        />
      </q-card-section>

      <template v-if="authEnabled">
        <q-separator />
        <q-card-section class="q-px-md q-py-md">
          <q-form @submit="changePassword">
            <div class="row q-col-gutter-sm">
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

            <div class="row justify-end q-mt-md">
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
      </template>
    </q-card>
  </q-dialog>
</template>

<script>
import { mapState } from 'vuex'
import NotifyMixin from '../mixins/Notification.js'
import { endSession } from '../services/session'

const EMPTY_PASSWORD_FORM = {
  currentPassword: '',
  newPassword: '',
  confirmPassword: ''
}

export default {
  name: 'ChangePasswordDialog',

  mixins: [NotifyMixin],

  props: {
    modelValue: {
      type: Boolean,
      default: false
    },
    authEnabled: {
      type: Boolean,
      default: false
    }
  },

  emits: ['update:modelValue'],

  data () {
    return {
      passwordForm: { ...EMPTY_PASSWORD_FORM },
      changingPassword: false
    }
  },

  computed: {
    ...mapState('User', {
      userName: 'name'
    })
  },

  watch: {
    modelValue (visible) {
      if (visible) this.passwordForm = { ...EMPTY_PASSWORD_FORM }
    }
  },

  methods: {
    closeDialog () {
      this.$emit('update:modelValue', false)
    },

    async changePassword () {
      if (this.changingPassword || !this.authEnabled) return

      this.changingPassword = true
      try {
        await this.$axios.put('/api/credentials/password', {
          current_password: this.passwordForm.currentPassword,
          new_password: this.passwordForm.newPassword
        })
        this.passwordForm = { ...EMPTY_PASSWORD_FORM }
        this.showSuccNotif('密码已修改，请重新登录')
        endSession(this)
        this.closeDialog()
      } catch (error) {
        this.showRequestError(error, '修改密码失败')
      } finally {
        this.changingPassword = false
      }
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
/* QDialog 没有宽度属性；桌面 760px，移动端接近满宽。 */
.change-password-dialog {
  width: min(760px, calc(100vw - 24px));
  max-width: min(760px, calc(100vw - 24px));
}
</style>
