<template>
  <div
    class="column flex-center full-height q-pa-md text-center text-grey-5"
    role="status"
    aria-live="polite"
  >
    <q-icon :name="icon" size="2em" class="q-mb-sm" />
    <div>{{ message }}</div>
  </div>
</template>

<script>
export default {
  name: 'LogEmptyState',

  props: {
    message: {
      type: String,
      required: true
    },

    icon: {
      type: String,
      default: 'subject'
    }
  }
}
</script>
