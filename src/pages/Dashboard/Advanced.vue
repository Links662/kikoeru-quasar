<template>
  <q-page class="q-px-md q-pt-md q-pb-md">
    <q-form @submit="onSubmit">
      <div class="text-h5 text-weight-regular">全局设置</div>
      <div class="text-caption app-text-secondary q-mt-xs q-mb-md">
        全站配置；部分更改需要重启程序后生效。
      </div>

      <q-card
        v-for="group in parameterGroups"
        :key="group.key"
        flat
        bordered
        class="q-mb-md"
      >
        <q-toolbar>
          <q-toolbar-title>{{ group.title }}</q-toolbar-title>
        </q-toolbar>

        <q-list>
          <q-item v-for="field in group.fields" :key="field.key">
            <q-item-section>
              <q-item-label>{{ field.label }}</q-item-label>
              <q-item-label caption>{{ field.caption }}</q-item-label>
            </q-item-section>

            <q-item-section side>
              <q-input
                v-model.number="config[field.key]"
                :aria-label="field.label"
                type="number"
                :min="field.min"
                :max="field.max"
                step="1"
                input-class="text-right"
                class="admin-field"
                :rules="[value => validateParameter(field, value)]"
                lazy-rules
                dense
              />
            </q-item-section>
          </q-item>
        </q-list>
      </q-card>

      <q-card flat bordered class="q-mb-md">
        <q-toolbar>
          <q-toolbar-title>标签显示语言</q-toolbar-title>
        </q-toolbar>

        <q-list>
          <q-item>
            <q-item-section>
              <q-item-label>标签显示语言</q-item-label>
              <q-item-label caption>
                全站生效，作品导入和刷新时也使用此语言请求 DLsite；用户刷新页面后使用新的标签名称
              </q-item-label>
            </q-item-section>

            <q-item-section side>
              <div class="app-control-group">
                <q-btn-toggle v-model="config.tag_language" aria-label="标签显示语言" :options="tagLanguageOptions" dense
                  unelevated spread toggle-color="primary" />
              </div>
            </q-item-section>
          </q-item>
        </q-list>
      </q-card>

      <q-card flat bordered class="q-mb-md">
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
                v-model.number="config.expires_in"
                aria-label="token 过期时间"
                input-class="text-right"
                class="admin-field"
                dense
              />
            </q-item-section>
          </q-item>
        </q-list>
      </q-card>

      <q-card flat bordered class="q-mb-md">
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
                v-model="config.enable_gzip"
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
                v-model.number="config.listen_port"
                aria-label="服务器监听端口号"
                input-class="text-right"
                class="admin-field"
                dense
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
                v-model="config.block_remote_connection"
                dense
                color="app-accent"
                aria-label="屏蔽远程连接"
              />
            </q-item-section>
          </q-item>
        </q-list>
      </q-card>
      <div class="row justify-end q-mb-md">
        <q-btn unelevated :loading="loading" label="保存" type="submit" color="primary" />
      </div>
    </q-form>
  </q-page>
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
      parameterGroups: [
        {
          key: 'content',
          title: '内容与分页',
          fields: [
            {
              key: 'page_size',
              label: '作品列表每页数量',
              caption: '默认 12，可填 1–100',
              min: 1,
              max: 100
            },
            {
              key: 'list_page_size',
              label: '分类列表每页数量',
              caption: '默认 50，可填 1–200',
              min: 1,
              max: 200
            },
            {
              key: 'recent_count',
              label: '最近播放显示数量',
              caption: '默认 20，可填 1–100',
              min: 1,
              max: 100
            }
          ]
        },
        {
          key: 'player',
          title: '播放器设置',
          fields: [
            {
              key: 'rewind_seek_time',
              label: '后退按钮跳跃秒数',
              caption: '默认 5，可填 1–60',
              min: 1,
              max: 60
            },
            {
              key: 'forward_seek_time',
              label: '前进按钮跳跃秒数',
              caption: '默认 30，可填 1–300',
              min: 1,
              max: 300
            }
          ]
        }
      ],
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

    validateParameter (field, value) {
      const number = Number(value)
      if (value === '' || value === null || value === undefined || !Number.isInteger(number)) {
        return `${field.label}必须填写整数`
      }
      if (number < field.min || number > field.max) {
        return `${field.label}范围为 ${field.min} 到 ${field.max}`
      }
      return true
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
