export const COLLECTION_SCAN_EVENTS = Object.freeze({
  SCAN_STATE: 'SCAN_STATE',
  ON_SCANNER_PAGE: 'ON_SCANNER_PAGE',
  KILL_SCAN_PROCESS: 'KILL_SCAN_PROCESS'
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

export const getCollectionTask = kind => (
  COLLECTION_TASKS_BY_KIND[kind] || null
)

export const getCollectionTaskTitle = kind => (
  getCollectionTask(kind)?.title || kind
)
