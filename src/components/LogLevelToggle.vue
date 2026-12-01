<template>
  <q-card-section class="q-px-md q-py-sm">
    <q-btn-toggle
      :model-value="modelValue"
      :options="options"
      spread
      dense
      unelevated
      no-caps
      toggle-color="primary"
      class="full-width"
      @update:model-value="updateValue"
    />
  </q-card-section>
</template>

<script>
export default {
  name: 'LogLevelToggle',

  props: {
    modelValue: {
      type: String,
      default: 'all'
    }
  },

  emits: ['update:modelValue'],

  data () {
    return {
      options: [
        { label: '全部', value: 'all' },
        { label: '警告', value: 'warn' },
        { label: '错误', value: 'error' }
      ]
    }
  },

  methods: {
    updateValue (value) {
      this.$emit('update:modelValue', value)
    }
  }
}
</script>
