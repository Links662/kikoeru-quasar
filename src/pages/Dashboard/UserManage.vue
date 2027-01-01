<template>
  <q-page class="q-px-md q-pt-md q-pb-md">
    <div class="row no-wrap items-center justify-between q-mb-sm">
      <div class="user-heading col">
        <div class="text-h5 text-weight-regular">用户管理</div>
        <div class="text-caption app-text-secondary">
          共 {{ users.length }} 个账号，其中 {{ enabledUserCount }} 个已启用
        </div>
      </div>
    </div>

    <div class="row items-center justify-end q-mb-sm">
      <div class="col-auto">
        <q-btn
          outline
          no-caps
          color="app-accent"
          icon="person_add"
          label="新增用户"
          aria-label="新增用户"
          @click="openCreateDialog"
        />
      </div>
    </div>

    <q-table
      class="list-table admin-data-table"
      :rows="users"
      :columns="columns"
      row-key="name"
      :loading="tableLoading"
      :rows-per-page-options="[]"
      v-model:pagination="tablePagination"
      :visible-columns="visibleColumns"
      binary-state-sort
      flat
      bordered
      dense
      wrap-cells
      no-data-label="暂无账号"
      loading-label="正在加载用户..."
      table-header-class="app-text"
    >
      <template v-slot:no-data="{ message }">
        <template v-if="!tableLoading">
          <q-icon class="q-table__bottom-nodata-icon" name="warning" />
          {{ message }}
        </template>
      </template>

      <template v-slot:bottom>
        <div class="row items-center justify-center full-width">
          <q-pagination
            :model-value="tablePagination.page"
            :max="tablePages"
            direction-links
            color="app-accent"
            input
            @update:model-value="changeTablePage"
          />
        </div>
      </template>

      <template v-slot:body-cell-index="props">
        <q-td :props="props" class="app-text-secondary">
          {{ props.rowIndex + 1 }}
        </q-td>
      </template>

      <template v-slot:body-cell-name="props">
        <q-td :props="props">
          <span>{{ props.row.name }}</span>
          <span v-if="props.row.name === 'admin'" class="text-caption app-text-secondary q-ml-xs">
            （内置）
          </span>
        </q-td>
      </template>

      <template v-slot:body-cell-group="props">
        <q-td :props="props">
          {{ groupLabel(props.row.group) }}
        </q-td>
      </template>

      <template v-slot:body-cell-status="props">
        <q-td :props="props">
          <span
            class="text-weight-medium"
            :class="isEnabled(props.row) ? 'text-positive' : 'text-app-danger'"
          >
            {{ isEnabled(props.row) ? '已启用' : '已禁用' }}
          </span>
        </q-td>
      </template>

      <template v-slot:body-cell-actions="props">
        <q-td :props="props">
          <q-btn
            flat
            dense
            no-caps
            color="app-accent"
            icon="edit"
            :label="showActionLabels ? '修改' : undefined"
            :disable="props.row.name === 'admin'"
            :aria-label="`修改用户 ${props.row.name}`"
            @click="openEditDialog(props.row)"
          />
          <q-btn
            flat
            dense
            no-caps
            color="app-accent"
            icon="lock_reset"
            :label="showActionLabels ? '重置密码' : undefined"
            :aria-label="`重置用户 ${props.row.name} 的密码`"
            @click="openResetPasswordDialog(props.row)"
          />
          <q-btn
            flat
            dense
            no-caps
            :color="isEnabled(props.row) ? 'app-danger' : 'app-accent'"
            :icon="isEnabled(props.row) ? 'block' : 'check_circle'"
            :label="showActionLabels ? (isEnabled(props.row) ? '禁用' : '启用') : undefined"
            :loading="loadingStatusUser === props.row.name"
            :aria-label="`${isEnabled(props.row) ? '禁用' : '启用'}用户 ${props.row.name}`"
            @click="setUserStatus(props.row, !isEnabled(props.row))"
          />
          <q-btn
            flat
            dense
            no-caps
            color="app-danger"
            icon="delete"
            :label="showActionLabels ? '删除' : undefined"
            :disable="props.row.name === 'admin'"
            :aria-label="`删除用户 ${props.row.name}`"
            @click="openDeleteDialog(props.row)"
          />
        </q-td>
      </template>
    </q-table>

    <div class="text-caption app-text-secondary q-mt-sm">
      禁用账号会立即使其登录会话失效，但会保留评语、收藏和历史记录；删除账号会一并清除这些数据，且无法恢复。内置 admin 的用户组固定，无法修改；如需改密，请使用“重置密码”。
    </div>
  </q-page>

  <q-dialog v-model="userDialog">
    <q-card class="admin-form-dialog">
      <q-form ref="userForm" @submit="saveUser">
        <q-card-section class="row items-center no-wrap q-px-md q-pt-md q-pb-none">
          <div class="col">
            <div class="text-h6">{{ isEditing ? '修改用户' : '新增用户' }}</div>
          </div>
          <q-btn
            flat
            round
            dense
            icon="close"
            aria-label="关闭"
            :disable="savingUser"
            @click="closeUserDialog"
          />
        </q-card-section>

        <q-card-section class="q-px-md q-pt-sm q-pb-none">
          <q-input
            v-model.trim="userForm.name"
            outlined
            dense
            label="用户名"
            :disable="isEditing"
            :rules="[
              val => val.length >= 5 || '用户名长度至少为 5',
              validateUniqueName,
            ]"
            lazy-rules
            hide-bottom-space
            class="q-mb-sm"
          />

          <q-select
            v-model="userForm.group"
            :options="groupOptions"
            emit-value
            map-options
            outlined
            dense
            label="用户组"
            :disable="isProtectedAdmin"
            class="q-mb-sm"
          />

          <q-input
            v-if="!isEditing"
            v-model="userForm.password"
            outlined
            dense
            type="password"
            label="初始密码"
            autocomplete="new-password"
            :rules="[validatePassword]"
            lazy-rules
          />

          <div v-if="isProtectedAdmin" class="text-caption app-text-secondary q-mt-sm">
            内置 admin 的用户组固定为管理员，用户名不可修改；如需改密，请在操作列使用“重置密码”。
          </div>
          <div v-else-if="isEditing" class="text-caption app-text-secondary q-mt-sm">
            用户名创建后不可修改；用户组可在此修改。密码由用户在头像菜单的“修改密码”中修改，或使用重置密码。
          </div>
        </q-card-section>

        <q-card-actions align="right" class="q-px-md q-pt-sm q-pb-sm">
          <q-btn
            flat
            no-caps
            label="取消"
            color="app-accent"
            :disable="savingUser"
            @click="closeUserDialog"
          />
          <q-btn
            flat
            no-caps
            type="submit"
            :label="isEditing ? '保存' : '创建'"
            color="app-accent"
            :loading="savingUser"
            :disable="isEditing && !editHasChanges"
          />
        </q-card-actions>
      </q-form>
    </q-card>
  </q-dialog>

  <q-dialog v-model="deleteDialog">
    <q-card style="width: 420px; max-width: 90vw">
      <q-card-section class="q-pb-sm">
        <div class="text-h6">删除用户</div>
        <div class="text-body2 app-text-secondary q-mt-sm">
          确定删除用户“{{ deletingUser ? deletingUser.name : '' }}”？
          该账号的评语、收藏与历史记录会一并删除，且无法恢复。
        </div>
      </q-card-section>

      <q-card-actions align="right">
        <q-btn
          flat
          label="取消"
          color="primary"
          :disable="deletingUserLoading"
          v-close-popup
        />
        <q-btn
          flat
          label="删除"
          color="negative"
          :loading="deletingUserLoading"
          @click="deleteUser"
        />
      </q-card-actions>
    </q-card>
  </q-dialog>

  <q-dialog v-model="resetPasswordDialog" :persistent="resetPasswordLoading">
    <q-card class="admin-form-dialog">
      <q-card-section class="q-pb-sm">
        <div class="text-h6">重置密码</div>
        <div class="text-body2 app-text-secondary q-mt-sm">
          确定将用户“{{ resetPasswordTarget ? resetPasswordTarget.name : '' }}”的密码重置为随机密码？
          该用户当前密码会立即失效。
        </div>
        <div
          v-if="authEnabled && resetPasswordTarget && resetPasswordTarget.name === currentUserName"
          class="text-body2 text-app-danger q-mt-sm"
        >
          这是当前登录账号；关闭结果对话框后需要重新登录。
        </div>
      </q-card-section>

      <q-card-actions align="right" class="q-px-md q-pb-sm">
        <q-btn
          flat
          no-caps
          label="取消"
          color="app-accent"
          :disable="resetPasswordLoading"
          v-close-popup
        />
        <q-btn
          flat
          no-caps
          label="确认重置"
          color="app-danger"
          :loading="resetPasswordLoading"
          @click="resetUserPassword"
        />
      </q-card-actions>
    </q-card>
  </q-dialog>

  <q-dialog v-model="resetResultDialog" persistent @hide="handleResetResultHidden">
    <q-card class="admin-form-dialog">
      <q-card-section class="q-pb-sm">
        <div class="text-h6">密码已重置</div>
        <div class="text-body2 app-text-secondary q-mt-sm">
          用户“{{ resetResult ? resetResult.name : '' }}”的新密码如下。请立即复制并转交；关闭后无法再次查看。
        </div>

        <q-input
          :model-value="resetResult ? resetResult.password : ''"
          readonly
          outlined
          dense
          label="新密码"
          aria-label="新密码"
          class="q-mt-md"
        />

        <div v-if="resetResult && resetResult.self" class="text-body2 text-app-danger q-mt-sm">
          你重置的是当前登录账号的密码。关闭此对话框后将退出登录，请使用新密码重新登录。
        </div>
      </q-card-section>

      <q-card-actions align="right" class="q-px-md q-pb-sm">
        <q-btn
          flat
          no-caps
          color="app-accent"
          icon="content_copy"
          label="复制密码"
          @click="copyResetPassword"
        />
        <q-btn
          flat
          no-caps
          color="app-accent"
          :label="resetResult && resetResult.self ? '关闭并重新登录' : '关闭'"
          v-close-popup
        />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script>
import { copyToClipboard } from 'quasar'
import NotifyMixin from '../../mixins/Notification.js'
import { endSession } from '../../services/session'

const USER_GROUP_LABELS = {
  user: '普通用户',
  administrator: '管理员'
}

const USER_GROUPS = Object.entries(USER_GROUP_LABELS)
  .map(([value, label]) => ({ label, value }))

export default {
  mixins: [NotifyMixin],

  data () {
    return {
      users: [],
      tableLoading: false,
      tablePagination: {
        page: 1,
        rowsPerPage: 25,
        sortBy: 'name',
        descending: false
      },
      columns: [
        {
          name: 'index',
          label: '#',
          align: 'right',
          headerStyle: 'width: 3%'
        },
        {
          name: 'name',
          required: true,
          label: '用户名',
          align: 'left',
          field: 'name',
          sortable: true,
          headerStyle: 'width: 20%'
        },
        {
          name: 'group',
          required: true,
          label: '用户组',
          align: 'left',
          field: 'group',
          sortable: true,
          headerStyle: 'width: 12%'
        },
        {
          name: 'status',
          required: true,
          label: '状态',
          align: 'center',
          field: row => Number(row.disabled),
          sortable: true,
          headerStyle: 'width: 12%'
        },
        {
          name: 'actions',
          label: '操作',
          align: 'center',
          field: 'actions',
          sortable: false,
          headerStyle: 'width: 53%'
        }
      ],
      groupOptions: USER_GROUPS,
      loadingStatusUser: '',
      userDialog: false,
      editingUser: null,
      userForm: {
        name: '',
        password: '',
        group: 'user'
      },
      savingUser: false,
      deleteDialog: false,
      deletingUser: null,
      deletingUserLoading: false,
      resetPasswordDialog: false,
      resetPasswordTarget: null,
      resetPasswordLoading: false,
      resetResultDialog: false,
      resetResult: null
    }
  },

  computed: {
    isEditing () {
      return this.editingUser !== null
    },

    isProtectedAdmin () {
      return this.isEditing && this.editingUser.name === 'admin'
    },

    editHasChanges () {
      if (!this.editingUser) return false
      return !this.isProtectedAdmin &&
        this.userForm.group !== this.editingUser.group
    },

    currentUserName () {
      return this.$store.state.User.name
    },

    // 关闭认证时没有真正的登录会话，接口返回的 self 恒为 false，这里也不提示“当前账号”。
    authEnabled () {
      return this.$store.state.User.auth === true
    },

    enabledUserCount () {
      return this.users.filter(user => this.isEnabled(user)).length
    },

    isNarrowScreen () {
      return this.$q.screen.lt.sm
    },

    showActionLabels () {
      return this.$q.screen.gt.sm
    },

    visibleColumns () {
      if (this.isNarrowScreen) return ['name', 'status', 'actions']
      if (this.$q.screen.lt.md) return ['name', 'group', 'status', 'actions']
      return void 0
    },

    tablePages () {
      return Math.max(1, Math.ceil(this.users.length / this.tablePagination.rowsPerPage))
    }
  },

  watch: {
    users (rows) {
      const lastPage = Math.max(1, Math.ceil(rows.length / this.tablePagination.rowsPerPage))
      if (this.tablePagination.page > lastPage) {
        this.tablePagination.page = lastPage
      }
    }
  },

  methods: {
    groupLabel (group) {
      return USER_GROUP_LABELS[group] || group
    },

    // SQLite 返回 0 / 1；统一转成数字，避免字符串 "0" 被当成 true。
    isDisabled (user) {
      return Number(user.disabled) === 1
    },

    isEnabled (user) {
      return !this.isDisabled(user)
    },

    changeTablePage (page) {
      if (!page || page === this.tablePagination.page) return
      this.tablePagination.page = page
    },

    validateUniqueName (name) {
      if (this.isEditing) return true
      return !this.users.some(user => user.name === name) || '该用户名已存在'
    },

    validatePassword (password) {
      return Boolean(password && password.length >= 5) || '密码长度至少为 5'
    },

    showRequestError (error, fallback = '操作失败') {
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
      if (Array.isArray(data.errors) && data.errors.length > 0) {
        this.showErrNotif(data.errors[0].msg)
      } else if (error.response.status === 403) {
        this.showWarnNotif(data.error || '没有权限执行此操作')
      } else {
        this.showErrNotif(
          data.error || `${error.response.status} ${error.response.statusText || fallback}`
        )
      }
    },

    openCreateDialog () {
      this.editingUser = null
      this.userForm = {
        name: '',
        password: '',
        group: 'user'
      }
      this.userDialog = true
    },

    openEditDialog (user) {
      this.editingUser = user
      this.userForm = {
        name: user.name,
        password: '',
        group: user.group
      }
      this.userDialog = true
    },

    dismissUserDialog () {
      this.userDialog = false
      this.editingUser = null
      this.userForm = {
        name: '',
        password: '',
        group: 'user'
      }
    },

    closeUserDialog () {
      if (this.savingUser) return
      this.dismissUserDialog()
    },

    async saveUser () {
      if (this.savingUser) return

      if (this.isEditing && !this.editHasChanges) {
        this.showWarnNotif('没有需要保存的修改')
        return
      }

      this.savingUser = true
      try {
        if (this.isEditing) {
          // 编辑只允许改用户组；密码由用户自己在“修改密码”中修改，或走重置密码。
          const update = {
            name: this.userForm.name
          }
          if (!this.isProtectedAdmin) update.group = this.userForm.group

          const response = await this.$axios.put('/api/credentials/user', update)

          this.dismissUserDialog()
          this.showSuccNotif('用户信息已修改')

          // 修改自己的用户组后，原会话的权限不再有效。
          if (response.data.self && response.data.group_changed) {
            endSession(this)
          } else {
            this.requestUsers()
          }
        } else {
          await this.$axios.post('/api/credentials/user', {
            name: this.userForm.name,
            password: this.userForm.password,
            group: this.userForm.group
          })

          this.dismissUserDialog()
          this.showSuccNotif('用户已创建')
          this.requestUsers()
        }
      } catch (error) {
        this.showRequestError(error, this.isEditing ? '修改用户失败' : '创建用户失败')
      } finally {
        this.savingUser = false
      }
    },

    openResetPasswordDialog (user) {
      this.resetPasswordTarget = user
      this.resetPasswordDialog = true
    },

    async resetUserPassword () {
      if (this.resetPasswordLoading || !this.resetPasswordTarget) return

      const user = this.resetPasswordTarget
      this.resetPasswordLoading = true
      try {
        const response = await this.$axios.post('/api/credentials/user/reset-password', {
          name: user.name
        })
        const data = response.data || {}

        this.resetPasswordDialog = false
        this.resetResult = {
          name: user.name,
          password: data.password || '',
          self: data.self === true
        }
        this.resetResultDialog = true
        this.showSuccNotif(`已重置用户 ${user.name} 的密码`)
      } catch (error) {
        this.showRequestError(error, '重置密码失败')
      } finally {
        this.resetPasswordLoading = false
      }
    },

    copyResetPassword () {
      const password = this.resetResult && this.resetResult.password
      if (!password) {
        this.showErrNotif('没有可复制的密码')
        return
      }

      copyToClipboard(password)
        .then(() => this.showSuccNotif('密码已复制'))
        .catch(() => this.showErrNotif('复制失败，请手动选择密码复制'))
    },

    // 关闭结果对话框后：重置的是自己则结束会话并要求重新登录，否则刷新用户列表。
    handleResetResultHidden () {
      const result = this.resetResult
      this.resetResult = null

      if (result && result.self === true) {
        const wasLoggedIn = endSession(this)
        if (wasLoggedIn) {
          this.showWarnNotif('当前账号密码已重置，请使用新密码重新登录')
        }
        return
      }

      this.requestUsers()
    },

    openDeleteDialog (user) {
      if (user.name === 'admin') return
      this.deletingUser = user
      this.deleteDialog = true
    },

    async deleteUser () {
      if (!this.deletingUser) return

      const user = this.deletingUser
      this.deletingUserLoading = true
      try {
        const response = await this.$axios.delete('/api/credentials/user', {
          data: { users: [{ name: user.name }] }
        })
        this.deleteDialog = false
        this.deletingUser = null
        this.showSuccNotif(`已删除用户 ${user.name}`)

        if (response.data.deleted.includes(this.$store.state.User.name)) {
          endSession(this)
        } else {
          this.requestUsers()
        }
      } catch (error) {
        this.showRequestError(error, '删除用户失败')
      } finally {
        this.deletingUserLoading = false
      }
    },

    async requestUsers () {
      this.tableLoading = true
      try {
        const response = await this.$axios.get('/api/credentials/users')
        this.users = response.data.users
      } catch (error) {
        this.showRequestError(error, '加载用户失败')
      } finally {
        this.tableLoading = false
      }
    },

    async setUserStatus (user, enabled) {
      this.loadingStatusUser = user.name
      try {
        const response = await this.$axios.put('/api/credentials/user/status', {
          name: user.name,
          disabled: !enabled
        })

        this.showSuccNotif(`已${enabled ? '启用' : '禁用'}用户 ${user.name}`)

        if (response.data.self && this.isDisabled(response.data.user)) {
          if (endSession(this)) {
            this.showWarnNotif('当前账号已被禁用，已退出登录')
          }
        } else {
          this.requestUsers()
        }
      } catch (error) {
        this.showRequestError(error, '修改账号状态失败')
      } finally {
        this.loadingStatusUser = ''
      }
    }
  },

  created () {
    this.requestUsers()
  }
}
</script>

<style lang="scss" scoped>
.user-heading {
  overflow-wrap: anywhere;
}
</style>
