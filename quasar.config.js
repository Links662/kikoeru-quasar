const ESLintPlugin = require('eslint-webpack-plugin')

module.exports = function (/* ctx */) {
  return {
    boot: [
      'theme',
      'axios',
      'player',
      'socket.io'
    ],

    css: [
      'app.scss'
    ],

    extras: [
      'roboto-font',
      'material-icons'
    ],

    framework: {
      config: {
        notify: {
          timeout: 5000,
          actions: [
            {
              icon: 'close',
              color: 'white',
              round: true,
              dense: true,
              size: 'sm',
              'aria-label': '关闭通知'
            }
          ]
        }
      },

      iconSet: 'material-icons',
      lang: 'zh-CN',

      all: 'auto',

      components: [],
      directives: [],

      plugins: [
        'LocalStorage',
        'SessionStorage',
        'Notify'
      ]
    },

    build: {
      vueRouterMode: 'history',

      extendWebpack (cfg) {
        cfg.plugins.push(new ESLintPlugin({
          extensions: ['js', 'vue'],
          exclude: ['node_modules', 'dist', '.quasar']
        }))
      },

      sourceMap: true
    },

    devServer: {
      https: false,
      port: 8080,
      open: true,
      proxy: {
        '/api': 'http://localhost:8888',
        '/socket.io': {
          target: 'http://localhost:8888',
          ws: true
        },
        '/workbox': 'http://localhost:8888'
      }
    },

    animations: [],

    htmlVariables: {
      productName: 'Kikoeru',
      productDescription: '用于收听 DLsite 音声作品的自托管 Web 媒体播放器。'
    },

    ssr: {
      pwa: false
    },

    pwa: {
      workboxPluginMode: 'GenerateSW',
      workboxOptions: {
        skipWaiting: true,
        clientsClaim: true,
        exclude: [
          /manifest\.json$/,
          /.*.js.map$/
        ],
        navigateFallbackDenylist: [
          /^\/api\/.*$/,
          /\/media\/.*$/
        ]
      },

      // 避免 Quasar 默认标签引用已删除的图标；模板已提供 apple-touch-icon 和 theme-color。
      metaVariablesFn (manifest) {
        return [
          {
            tagName: 'meta',
            attributes: { name: 'mobile-web-app-capable', content: 'yes' }
          },
          {
            tagName: 'meta',
            attributes: { name: 'apple-mobile-web-app-capable', content: 'yes' }
          },
          {
            tagName: 'meta',
            attributes: {
              name: 'apple-mobile-web-app-status-bar-style',
              content: 'default'
            }
          },
          {
            tagName: 'meta',
            attributes: {
              name: 'apple-mobile-web-app-title',
              content: manifest.name
            }
          },
          {
            tagName: 'meta',
            attributes: {
              name: 'msapplication-TileImage',
              content: '/icon-192x192.png'
            }
          },
          {
            tagName: 'meta',
            attributes: {
              name: 'msapplication-TileColor',
              content: manifest.theme_color
            }
          }
        ]
      },

      manifest: {
        id: './',
        name: 'Kikoeru',
        short_name: 'Kikoeru',
        description: '用于收听 DLsite 音声作品的自托管 Web 媒体播放器。',
        lang: 'zh-CN',
        dir: 'ltr',
        display: 'standalone',
        display_override: [
          'standalone',
          'minimal-ui'
        ],
        launch_handler: {
          client_mode: 'focus-existing'
        },
        start_url: './',
        scope: './',
        orientation: 'portrait',
        background_color: '#ffffff',
        theme_color: '#1976D2',
        categories: [
          'entertainment',
          'music',
          'utilities'
        ],
        prefer_related_applications: false,
        icons: [
          {
            src: 'icon-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any'
          },
          {
            src: 'icon-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any'
          }
        ],
        shortcuts: [
          {
            name: '作品列表',
            short_name: '作品',
            description: '浏览全部音声作品',
            url: './works',
            icons: [
              {
                src: 'icon-192x192.png',
                sizes: '192x192',
                type: 'image/png'
              }
            ]
          },
          {
            name: '收听进度',
            short_name: '进度',
            description: '查看在听、听过和搁置的作品',
            url: './progress',
            icons: [
              {
                src: 'icon-192x192.png',
                sizes: '192x192',
                type: 'image/png'
              }
            ]
          }
        ]
      }
    },

    cordova: {
      id: 'org.cordova.quasar.kikoeru'
    },

    capacitor: {
      hideSplashscreen: true
    },

    electron: {
      bundler: 'builder',

      packager: {},

      builder: {
        appId: 'kikoeru-quasar'
      }
    }
  }
}
