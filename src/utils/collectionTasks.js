export const COLLECTION_SCAN_EVENTS = Object.freeze({
  state: 'SCAN_STATE',
  pageOpened: 'ON_SCANNER_PAGE',
  kill: 'KILL_SCAN_PROCESS'
})

export const COLLECTION_TASKS_BY_KIND = Object.freeze({
  scan: Object.freeze({
    kind: 'scan',
    title: '扫描本地作品',
    icon: 'library_add',
    socketEvent: 'PERFORM_SCAN',
    primary: true
  }),
  update: Object.freeze({
    kind: 'update',
    title: '刷新作品信息',
    icon: 'cloud_sync',
    socketEvent: 'PERFORM_UPDATE',
    primary: false
  }),
  tags: Object.freeze({
    kind: 'tags',
    title: '同步标签词表',
    icon: 'label',
    socketEvent: 'PERFORM_TAG_SCAN',
    primary: false
  })
})

export const COLLECTION_TASKS = Object.freeze(
  Object.values(COLLECTION_TASKS_BY_KIND)
)

export const COLLECTION_STAGE_LABELS = Object.freeze({
  scan: '本地扫描',
  tags: '标签扫描',
  tagTranslations: '标签翻译补齐',
  metadata: '元数据',
  subtitle: '字幕',
  cover: '封面'
})

export const getCollectionTask = kind => (
  COLLECTION_TASKS_BY_KIND[kind] || null
)

export const getCollectionTaskTitle = kind => (
  getCollectionTask(kind)?.title || kind
)
