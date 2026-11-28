export const COLLECTION_SCAN_EVENTS = Object.freeze({
  started: 'SCAN_STARTED',
  state: 'SCAN_STATE',
  tasks: 'SCAN_TASKS',
  failedTasks: 'SCAN_FAILED_TASKS',
  mainLogs: 'SCAN_MAIN_LOGS',
  results: 'SCAN_RESULTS',
  initState: 'SCAN_INIT_STATE',
  finished: 'SCAN_FINISHED',
  error: 'SCAN_ERROR',
  pageOpened: 'ON_SCANNER_PAGE',
  kill: 'KILL_SCAN_PROCESS'
})

export const COLLECTION_TASK_GROUPS = Object.freeze([
  {
    id: 'local',
    title: '本地入库',
    icon: 'library_add'
  },
  {
    id: 'online',
    title: '在线补全',
    icon: 'cloud_sync'
  },
  {
    id: 'maintenance',
    title: '数据维护',
    icon: 'build_circle'
  }
])

export const COLLECTION_TASKS = Object.freeze([
  {
    kind: 'scan',
    title: '扫描本地库',
    icon: 'library_add',
    group: 'local',
    socketEvent: 'PERFORM_SCAN',
    primary: true
  },
  {
    kind: 'update',
    title: '刷新在线信息',
    icon: 'cloud_sync',
    group: 'online',
    socketEvent: 'PERFORM_UPDATE',
    primary: false
  },
  {
    kind: 'tags',
    title: '同步标签词表',
    icon: 'label',
    group: 'online',
    socketEvent: 'PERFORM_TAG_SCAN',
    primary: false
  },
  {
    kind: 'subtitles',
    title: '扫描字幕',
    icon: 'subtitles',
    group: 'maintenance',
    socketEvent: 'PERFORM_SUBTITLE_SCAN',
    primary: false
  },
  {
    kind: 'covers',
    title: '修复封面',
    icon: 'image',
    group: 'maintenance',
    socketEvent: 'PERFORM_COVER_REPAIR',
    primary: false
  }
])

export const COLLECTION_TASKS_BY_KIND = Object.freeze(
  Object.fromEntries(COLLECTION_TASKS.map(task => [task.kind, task]))
)

export const COLLECTION_TASK_GROUPS_WITH_TASKS = Object.freeze(
  COLLECTION_TASK_GROUPS.map(group => Object.freeze({
    ...group,
    tasks: Object.freeze(
      COLLECTION_TASKS.filter(task => task.group === group.id)
    )
  }))
)
