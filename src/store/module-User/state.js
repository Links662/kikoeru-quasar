import { DEFAULT_USER_SETTINGS } from '../../utils/userSettings'

export default function () {
  return {
    auth: false, // 是否启用用户验证
    name: '',
    group: '',
    // 当前账号的个人设置（/api/credentials/settings）。
    // 个人设置页加载/保存后写入，Works 通过它感知 pageSize 变化。
    settings: { ...DEFAULT_USER_SETTINGS }
  }
}
