<template>
  <q-form @submit="onSubmit">
    <q-card class="q-ma-md">
      <q-toolbar>
        <q-toolbar-title>内容与分页</q-toolbar-title>
      </q-toolbar>

      <q-list>
        <q-item>
          <q-item-section>
            <q-item-label>作品列表每页数量</q-item-label>
            <q-item-label caption>默认 12</q-item-label>
          </q-item-section>

          <q-item-section side>
            <q-input
              v-model.number="config.pageSize"
              aria-label="作品列表每页数量"
              type="number"
              input-class="text-right"
              class="admin-field"
            />
          </q-item-section>
        </q-item>

        <q-item>
          <q-item-section>
            <q-item-label>分类列表每页数量</q-item-label>
            <q-item-label caption>默认 50</q-item-label>
          </q-item-section>

          <q-item-section side>
            <q-input
              v-model.number="config.listPageSize"
              aria-label="分类列表每页数量"
              type="number"
              input-class="text-right"
              class="admin-field"
            />
          </q-item-section>
        </q-item>

        <q-item>
          <q-item-section>
            <q-item-label>最近播放显示数量</q-item-label>
            <q-item-label caption>默认 20</q-item-label>
          </q-item-section>

          <q-item-section side>
            <q-input
              v-model.number="config.recentCount"
              aria-label="最近播放显示数量"
              type="number"
              input-class="text-right"
              class="admin-field"
            />
          </q-item-section>
        </q-item>

        <q-item>
          <q-item-section>
            <q-item-label>标签显示语言</q-item-label>
            <q-item-label caption>全站生效，用户刷新页面后使用新的标签名称</q-item-label>
          </q-item-section>

          <q-item-section side>
            <q-btn-toggle
              v-model="config.tagLanguage"
              aria-label="标签显示语言"
              :options="tagLanguageOptions"
              dense
              unelevated
              spread
              no-caps
              class="admin-language-toggle"
            />
          </q-item-section>
        </q-item>
      </q-list>
    </q-card>

    <q-card class="q-ma-md">
      <q-toolbar>
        <q-toolbar-title>播放器设置</q-toolbar-title>
      </q-toolbar>

      <q-list>
        <q-item>
          <q-item-section>
            <q-item-label>后退按钮跳跃秒数</q-item-label>
            <q-item-label caption>播放时后退按钮跳跃秒数</q-item-label>
          </q-item-section>

          <q-item-section side>
            <q-input
              v-model.number="config.rewindSeekTime"
              aria-label="后退按钮跳跃秒数"
              type="number"
              min="1"
              suffix="秒"
              input-class="text-right"
              class="admin-field"
            />
          </q-item-section>
        </q-item>

        <q-item>
          <q-item-section>
            <q-item-label>前进按钮跳跃秒数</q-item-label>
            <q-item-label caption>播放时前进按钮跳跃秒数</q-item-label>
          </q-item-section>

          <q-item-section side>
            <q-input
              v-model.number="config.forwardSeekTime"
              aria-label="前进按钮跳跃秒数"
              type="number"
              min="1"
              suffix="秒"
              input-class="text-right"
              class="admin-field"
            />
          </q-item-section>
        </q-item>
      </q-list>
    </q-card>

    <q-card class="q-ma-md">
      <q-toolbar>
        <q-toolbar-title>认证与会话</q-toolbar-title>
      </q-toolbar>

      <q-list>
        <q-item>
          <q-item-section>
            <q-item-label>token 过期时间</q-item-label>
            <q-item-label caption>默认 2592000 秒</q-item-label>
          </q-item-section>

          <q-item-section side>
            <q-input
              v-model.number="config.expiresIn"
              aria-label="token 过期时间"
              type="number"
              input-class="text-right"
              class="admin-field"
            />
          </q-item-section>
        </q-item>
      </q-list>
    </q-card>

    <q-card class="q-ma-md">
      <q-toolbar>
        <q-toolbar-title>Web 服务器相关设置</q-toolbar-title>
        <div class="q-pr-xs">更改此设置需要重启程序</div>
      </q-toolbar>

      <q-list>
        <q-item>
          <q-item-section>
            <q-item-label>用户验证</q-item-label>
            <q-item-label caption>是否启用用户验证（生产环境下无法修改此设置）</q-item-label>
          </q-item-section>

          <q-item-section side>
            <q-checkbox
              v-model="config.auth"
              dense
              color="app-accent"
              aria-label="启用用户验证"
              :disable="config.production"
            />
          </q-item-section>
        </q-item>

        <q-item>
          <q-item-section>
            <q-item-label>启用Gzip</q-item-label>
            <q-item-label caption>对网络传输启用Gzip压缩</q-item-label>
          </q-item-section>

          <q-item-section side>
            <q-checkbox
              v-model="config.enableGzip"
              dense
              color="app-accent"
              aria-label="启用 Gzip"
            />
          </q-item-section>
        </q-item>

        <q-item>
          <q-item-section>
            <q-item-label>设置端口号</q-item-label>
            <q-item-label caption>服务器监听端口号</q-item-label>
          </q-item-section>

          <q-item-section side>
            <q-input
              v-model.number="config.listenPort"
              aria-label="服务器监听端口号"
              type="number"
              input-class="text-right"
              class="admin-field"
            />
          </q-item-section>
        </q-item>

        <q-item>
          <q-item-section>
            <q-item-label>屏蔽远程连接</q-item-label>
            <q-item-label caption>只允许本地访问，默认关闭。更改此设置需要重启程序</q-item-label>
          </q-item-section>

          <q-item-section side>
            <q-checkbox
              v-model="config.blockRemoteConnection"
              dense
              color="app-accent"
              aria-label="屏蔽远程连接"
            />
          </q-item-section>
        </q-item>
      </q-list>
    </q-card>
    <div class="q-ma-lg row justify-end">
      <q-btn unelevated :loading="loading" label="保存" type="submit" color="primary" />
    </div>
  </q-form>
</template>

<script>
import NotifyMixin from '../../mixins/Notification.js'

export default {
  name: 'Advanced',

  mixins: [NotifyMixin],

  data () {
    return {
      config: {},
      loading: false,
      tagLanguageOptions: [
        { label: '日文', value: 'ja-jp' },
        { label: '简中', value: 'zh-cn' },
        { label: '繁中', value: 'zh-tw' }
      ]
    }
  },

  methods: {
    requestConfig () {
      this.$axios.get('/api/config/admin')
        .then((response) => {
          this.config = response.data.config;
        })
        .catch((error) => {
          if (error.response) {
            // 请求已发出，但服务器响应的状态码不在 2xx 范围内
            if (error.response.status !== 401) {
              this.showErrNotif(error.response.data.error || `${error.response.status} ${error.response.statusText}`)
            }
          } else {
            this.showErrNotif(error.message || error)
          }
        })
    },

    onSubmit () {
      this.loading = true
      this.$axios.put('/api/config/admin', {
        config: this.config
      })
        .then(() => {
          this.loading = false
          this.showSuccNotif('设置已保存')
        })
        .catch((error) => {
          this.loading = false
          if (error.response) {
            // 请求已发出，但服务器响应的状态码不在 2xx 范围内
            this.showErrNotif(error.response.data.error || `${error.response.status} ${error.response.statusText}`)
          } else {
            this.showErrNotif(error.message || error)
          }
        })
    },
  },

  created () {
    this.requestConfig()
  }
}
</script>
