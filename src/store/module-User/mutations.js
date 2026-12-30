const mutations = {
  INIT (state, user) {
    state.name = user.name
    state.group = user.group
  },

  SET_AUTH (state, flag) {
    state.auth = flag
  },

  SET_SETTINGS (state, settings) {
    state.settings = { ...state.settings, ...(settings || {}) }
  }
}

export default mutations
