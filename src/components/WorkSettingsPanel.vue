<template>
  <q-card
    flat
    :bordered="bordered"
    :class="{ 'work-settings-panel': bordered }"
  >
    <q-list dense separator>
      <q-item>
        <q-item-section>
          <q-item-label>作品筛选</q-item-label>
        </q-item-section>
        <q-item-section side>
          <div class="row items-center q-gutter-x-xs">
            <q-checkbox
              :model-value="filters.allAges"
              dense
              color="primary"
              label="全年龄"
              @update:model-value="setFilter('allAges', $event)"
            />
            <q-checkbox
              :model-value="filters.subtitle"
              dense
              color="primary"
              label="中文字幕"
              @update:model-value="setFilter('subtitle', $event)"
            />
          </div>
        </q-item-section>
      </q-item>
      <q-item>
        <q-item-section>
          <q-item-label>显示方式</q-item-label>
        </q-item-section>
        <q-item-section side>
          <q-btn-toggle
            :model-value="listMode"
            dense
            unelevated
            no-wrap
            toggle-color="primary"
            class="app-theme-control"
            :options="[
              { label: '详细', value: 'detail' },
              { label: '列表', value: 'list' }
            ]"
            @update:model-value="$emit('update:listMode', $event)"
          />
        </q-item-section>
      </q-item>
      <q-item v-if="listMode !== 'list'">
        <q-item-section>
          <q-item-label>封面大小</q-item-label>
        </q-item-section>
        <q-item-section side>
          <q-btn-toggle
            :model-value="detailMode"
            dense
            unelevated
            no-wrap
            toggle-color="primary"
            class="app-theme-control"
            :options="[
              { label: '放大', value: true },
              { label: '缩小', value: false }
            ]"
            @update:model-value="$emit('update:detailMode', $event)"
          />
        </q-item-section>
      </q-item>
      <q-item v-if="listMode === 'list'">
        <q-item-section>
          <q-item-label>显示作品标签</q-item-label>
        </q-item-section>
        <q-item-section side>
          <q-btn-toggle
            :model-value="showLabel"
            dense
            unelevated
            no-wrap
            toggle-color="primary"
            class="app-theme-control"
            :options="[
              { label: '显示', value: true },
              { label: '隐藏', value: false }
            ]"
            @update:model-value="$emit('update:showLabel', $event)"
          />
        </q-item-section>
      </q-item>
    </q-list>
  </q-card>
</template>

<script>
export default {
  name: 'WorkSettingsPanel',

  props: {
    filters: {
      type: Object,
      required: true
    },
    listMode: {
      type: String,
      default: 'detail'
    },
    detailMode: {
      type: Boolean,
      default: true
    },
    showLabel: {
      type: Boolean,
      default: true
    },
    bordered: {
      type: Boolean,
      default: true
    }
  },

  emits: [
    'update:filters',
    'update:listMode',
    'update:detailMode',
    'update:showLabel'
  ],

  methods: {
    setFilter (name, value) {
      this.$emit('update:filters', {
        ...this.filters,
        [name]: value
      })
    }
  }
}
</script>

<style lang="scss" scoped>
.work-settings-panel {
  border-radius: $cover-card-border-radius;
  overflow: hidden;
}
</style>
