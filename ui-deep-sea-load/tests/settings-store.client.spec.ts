/** Deep-sea settings store: snapshot-mirror action and the revision guard. */
import { describe, expect, it } from 'vitest'
import { createDeepSeaSettingsStore } from '../src/client/settings-store.ts'

describe('createDeepSeaSettingsStore', () => {
  it('init shape: design defaults, wind off, hidden, revision at -1', () => {
    const store = createDeepSeaSettingsStore().create()
    expect(store.getSnapshot()).toEqual({
      stall: 'never',
      heroBrightness: 10,
      activeBrightness: 8,
      windEnabled: false,
      windDirection: 45,
      windSpeed: 3,
      windMaxFronts: 8,
      soundVolume: 40,
      visible: false,
      revision: -1,
    })
  })

  it('sync mirrors all settings, visibility and the revision', () => {
    const store = createDeepSeaSettingsStore().create()
    store.actions.sync(60, 12, 6, true, 180, 5.5, 10, 55, true, 0)
    expect(store.getSnapshot()).toEqual({
      stall: 60,
      heroBrightness: 12,
      activeBrightness: 6,
      windEnabled: true,
      windDirection: 180,
      windSpeed: 5.5,
      windMaxFronts: 10,
      soundVolume: 55,
      visible: true,
      revision: 0,
    })
    store.actions.sync('never', 10, 8, false, 45, 3, 8, 40, true, 2)
    expect(store.getSnapshot().stall).toBe('never')
    expect(store.getSnapshot().windEnabled).toBe(false)
    expect(store.getSnapshot().revision).toBe(2)
  })

  it('revision guard drops stale and duplicate writes', () => {
    const store = createDeepSeaSettingsStore().create()
    store.actions.sync(30, 9, 7, false, 90, 4, 6, 20, true, 3)
    store.actions.sync(40, 12, 6, true, 270, 8, 12, 80, true, 2)
    store.actions.sync(40, 12, 6, true, 270, 8, 12, 80, true, 3)
    expect(store.getSnapshot()).toEqual({
      stall: 30,
      heroBrightness: 9,
      activeBrightness: 7,
      windEnabled: false,
      windDirection: 90,
      windSpeed: 4,
      windMaxFronts: 6,
      soundVolume: 20,
      visible: true,
      revision: 3,
    })
  })
})
