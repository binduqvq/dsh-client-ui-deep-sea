// @vitest-environment jsdom
/** Deep-sea settings rows: one undivided block for the three sliders, the wind
 * radar row below it, and the risk-confirmation gate before enabling wind. */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { createSnapshotStore, type SessionListState, type WorkspaceListState } from '@deepseek-ai/dsh-client-runtime/client'
import { bindSnapshotSelector } from '@deepseek-ai/dsh-client-web-react'
import { DeepSeaRows } from '../src/client/DeepSeaRows.tsx'
import type { DeepSeaRowsComponentProps } from '../src/client/DeepSeaRows.tsx'
// Type-only: pulls the client entrypoint so the LocaleNamespaceMap merge
// ('settings.deep-sea') is visible to this test program.
import type {} from '../src/client/index.ts'
import { createDeepSeaSettingsStore } from '../src/client/settings-store.ts'
import type { DeepSeaStall } from '../src/settings.ts'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const COPY: Record<string, string> = {
  'config.title': '深海主题配置',
  'stall.title': '水波停滞时间',
  'stall.label': '水面停滞时间',
  'stall.never': '不停滞',
  'stall.unit': '秒',
  'brightness.hero.title': '新会话平均亮度',
  'brightness.hero.label': '新会话平均亮度',
  'brightness.active.title': '活跃会话平均亮度',
  'brightness.active.label': '活跃会话平均亮度',
  'wind.title': '风向雷达',
  'wind.description': '拖动圆盘设置海风的方向与风速，风力会带自然浮动',
  'wind.enable': '开启',
  'wind.disable': '关闭',
  'wind.direction': '风向',
  'wind.speed': '风速',
  'wind.speedUnit': 'm/s',
  'wind.fronts.title': '同时存在锋面的最大个数',
  'wind.fronts.label': '同时存在锋面的最大个数',
  'sound.title': '海洋背景音音量',
  'sound.label': '海洋背景音音量',
  'wind.confirm.title': '开启风向雷达？',
  'wind.confirm.description': '开启风向雷达会增加 GPU 和主线程负载。',
  'wind.confirm.acknowledge': '我已了解性能影响，并愿意继续',
  'wind.confirm.cancel': '取消',
  'wind.confirm.enable': '开启风向雷达',
  'wind.locked.hint': '将水波停滞时间设为「不停滞」后，才能调整风向与风速',
}

/** Empty global standard-kit hooks (the rows read neither). */
function emptySessions() {
  const store = createSnapshotStore<SessionListState>(
    { ids: [], byId: {}, current: undefined, phase: 'ready', subagentsByParent: {}, jobsBySession: {}, currentAddress: undefined })
  return bindSnapshotSelector(store)
}
function emptyWorkspaces() {
  const store = createSnapshotStore<WorkspaceListState>({
    items: [], archivedSessionIds: [], state: 'idle', phase: 'ready', error: null,
    baselinesReady: true, recentWorkspaceId: undefined,
  })
  return bindSnapshotSelector(store)
}

interface MountArgs {
  stall?: DeepSeaStall
  hero?: number
  active?: number
  windEnabled?: boolean
  windDirection?: number
  windSpeed?: number
  windMaxFronts?: number
  soundVolume?: number
  visible?: boolean
}

function mount(args: MountArgs = {}) {
  const {
    stall = 'never', hero = 10, active = 8,
    windEnabled = false, windDirection = 45, windSpeed = 3, windMaxFronts = 8, soundVolume = 40, visible = true,
  } = args
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => setTimeout(() => {
    cb(performance.now())
  }, 0))
  vi.stubGlobal('cancelAnimationFrame', (id: number) => {
    clearTimeout(id)
  })
  const store = createDeepSeaSettingsStore().create()
  store.actions.sync(stall, hero, active, windEnabled, windDirection, windSpeed, windMaxFronts, soundVolume, visible, 0)
  const setStall = vi.fn()
  const setHeroBrightness = vi.fn()
  const setActiveBrightness = vi.fn()
  const setWindEnabled = vi.fn()
  const setWindDirection = vi.fn()
  const setWindSpeed = vi.fn()
  const setWindMaxFronts = vi.fn()
  const setSoundVolume = vi.fn()
  const props: DeepSeaRowsComponentProps = {
    useSessions: emptySessions(),
    useWorkspaces: emptyWorkspaces(),
    useStore: bindSnapshotSelector(store),
    actions: store.actions,
    t: (key: string) => COPY[key] ?? key,
    setStall,
    setHeroBrightness,
    setActiveBrightness,
    setWindEnabled,
    setWindDirection,
    setWindSpeed,
    setWindMaxFronts,
    setSoundVolume,
  }
  const view = render(<DeepSeaRows {...props} />)
  return {
    view, store, setStall, setHeroBrightness, setActiveBrightness, setWindEnabled,
    setWindDirection, setWindSpeed, setWindMaxFronts, setSoundVolume,
  }
}

function trackRect(el: Element, width = 1000, height = 32): void {
  vi.spyOn(el, 'getBoundingClientRect').mockReturnValue({
    left: 0, top: 0, right: width, bottom: height, width, height,
    x: 0, y: 0, toJSON: () => ({}),
  })
}

function dragAt(el: Element, x: number, y = 16): void {
  fireEvent.pointerDown(el, { pointerId: 1, clientX: x, clientY: y })
  fireEvent.pointerUp(el, { pointerId: 1, clientX: x, clientY: y })
}

describe('DeepSeaRows', () => {
  it('renders nothing while the deep-sea theme is inactive', () => {
    mount({ visible: false })
    expect(screen.queryByText('深海主题配置')).toBeNull()
    expect(screen.queryByText('水波停滞时间')).toBeNull()
    expect(screen.queryByText('新会话平均亮度')).toBeNull()
    expect(screen.queryByText('风向雷达')).toBeNull()
  })

  it('shows the config header, five compact sliders, the radar dial, and their values', () => {
    mount({ stall: 60, hero: 12, active: 6 })
    expect(screen.getByText('深海主题配置')).toBeDefined()
    expect(screen.getByText('水波停滞时间')).toBeDefined()
    expect(screen.getByText('新会话平均亮度')).toBeDefined()
    expect(screen.getByText('活跃会话平均亮度')).toBeDefined()
    expect(screen.getByText('海洋背景音音量')).toBeDefined()
    expect(screen.getByRole('slider', { name: /风向雷达/ })).toBeDefined()
    expect(screen.getByDisplayValue('60 秒')).toBeDefined()
    expect(screen.getByDisplayValue('12')).toBeDefined()
    expect(screen.getByDisplayValue('6')).toBeDefined()
    expect(screen.getByText('045°')).toBeDefined()
    expect(screen.getByText('3.0 m/s')).toBeDefined()
    expect(screen.getAllByRole('slider').length).toBe(6)
    expect(screen.getAllByRole('textbox').length).toBe(5)
  })

  it('stall commits 100 seconds at the right end of the continuous range', () => {
    const b = mount()
    trackRect(screen.getByRole('slider', { name: /停滞时间/ }))
    dragAt(screen.getByRole('slider', { name: /停滞时间/ }), 750)
    expect(b.setStall).toHaveBeenCalledWith(100)
  })

  it('stall released inside the gap snaps back to 100 seconds', () => {
    const b = mount()
    trackRect(screen.getByRole('slider', { name: /停滞时间/ }))
    dragAt(screen.getByRole('slider', { name: /停滞时间/ }), 760)
    expect(b.setStall).toHaveBeenCalledWith(100)
  })

  it('stall commits never at the end detent', () => {
    const b = mount()
    trackRect(screen.getByRole('slider', { name: /停滞时间/ }))
    dragAt(screen.getByRole('slider', { name: /停滞时间/ }), 1000)
    expect(b.setStall).toHaveBeenCalledWith('never')
  })

  it('stall keyboard jumps the gap to never with ArrowRight and End', () => {
    const b = mount({ stall: 100 })
    const slider = screen.getByRole('slider', { name: /停滞时间/ })
    fireEvent.keyDown(slider, { key: 'ArrowRight' })
    expect(b.setStall).toHaveBeenCalledWith('never')
    fireEvent.keyDown(slider, { key: 'End' })
    expect(b.setStall).toHaveBeenCalledWith('never')
  })

  it('stall keyboard ArrowLeft leaves never and snaps to 100 seconds', () => {
    const b = mount({ stall: 'never' })
    fireEvent.keyDown(screen.getByRole('slider', { name: /停滞时间/ }), { key: 'ArrowLeft' })
    expect(b.setStall).toHaveBeenCalledWith(100)
  })

  it('hero brightness commits the continuous 5-25 value under the pointer', () => {
    const b = mount()
    const slider = screen.getByRole('slider', { name: /新会话平均亮度/ })
    trackRect(slider)
    dragAt(slider, 150)
    expect(b.setHeroBrightness).toHaveBeenCalledWith(8)
    dragAt(slider, 1000)
    expect(b.setHeroBrightness).toHaveBeenCalledWith(25)
  })

  it('active brightness commits 5 at the left edge', () => {
    const b = mount()
    const slider = screen.getByRole('slider', { name: /活跃会话平均亮度/ })
    trackRect(slider)
    dragAt(slider, 0)
    expect(b.setActiveBrightness).toHaveBeenCalledWith(5)
  })

  it('brightness keyboard moves by one step and Home/End commit the bounds', () => {
    const b = mount()
    const slider = screen.getByRole('slider', { name: /新会话平均亮度/ })
    fireEvent.keyDown(slider, { key: 'ArrowLeft' })
    fireEvent.keyDown(slider, { key: 'ArrowDown' })
    fireEvent.keyDown(slider, { key: 'ArrowRight' })
    fireEvent.keyDown(slider, { key: 'ArrowUp' })
    expect(b.setHeroBrightness).toHaveBeenNthCalledWith(1, 9)
    expect(b.setHeroBrightness).toHaveBeenNthCalledWith(2, 9)
    expect(b.setHeroBrightness).toHaveBeenNthCalledWith(3, 11)
    expect(b.setHeroBrightness).toHaveBeenNthCalledWith(4, 11)
    fireEvent.keyDown(slider, { key: 'Home' })
    fireEvent.keyDown(slider, { key: 'End' })
    fireEvent.keyDown(slider, { key: 'Enter' })
    expect(b.setHeroBrightness).toHaveBeenNthCalledWith(5, 5)
    expect(b.setHeroBrightness).toHaveBeenNthCalledWith(6, 25)
    expect(b.setHeroBrightness).toHaveBeenCalledTimes(6)
  })

  it('brightness value inputs clamp typed values to 5-25 on blur', async () => {
    const b = mount()
    const hero = screen.getByDisplayValue('10') as HTMLInputElement
    fireEvent.change(hero, { target: { value: '30' } })
    fireEvent.blur(hero)
    expect(b.setHeroBrightness).toHaveBeenCalledWith(25)
    fireEvent.change(hero, { target: { value: '2' } })
    fireEvent.blur(hero)
    expect(b.setHeroBrightness).toHaveBeenCalledWith(5)
    const active = screen.getByRole('textbox', { name: '活跃会话平均亮度' }) as HTMLInputElement
    fireEvent.focus(active)
    fireEvent.change(active, { target: { value: '12' } })
    await act(async () => {})
    fireEvent.keyDown(active, { key: 'Enter' })
    fireEvent.blur(active)
    expect(b.setActiveBrightness).toHaveBeenCalledWith(12)
  })

  it('sound and wind-front value inputs clamp to their bounds', () => {
    const b = mount()
    const sound = screen.getByDisplayValue('40%') as HTMLInputElement
    fireEvent.change(sound, { target: { value: '120' } })
    fireEvent.blur(sound)
    expect(b.setSoundVolume).toHaveBeenCalledWith(100)
    fireEvent.change(sound, { target: { value: '-5' } })
    fireEvent.blur(sound)
    expect(b.setSoundVolume).toHaveBeenCalledWith(0)
    const fronts = screen.getByRole('textbox', { name: '同时存在锋面的最大个数' }) as HTMLInputElement
    fireEvent.change(fronts, { target: { value: '15' } })
    fireEvent.blur(fronts)
    expect(b.setWindMaxFronts).toHaveBeenCalledWith(12)
  })

  it('stall value input clamps to 10-100 and leaves 不停滞 untouched', () => {
    const b = mount({ stall: 'never' })
    const stall = screen.getByDisplayValue('不停滞') as HTMLInputElement
    fireEvent.change(stall, { target: { value: '999' } })
    fireEvent.blur(stall)
    expect(b.setStall).toHaveBeenCalledWith(100)
    fireEvent.change(stall, { target: { value: '2' } })
    fireEvent.blur(stall)
    expect(b.setStall).toHaveBeenCalledWith(10)
    fireEvent.change(stall, { target: { value: '不停滞' } })
    fireEvent.blur(stall)
    expect(b.setStall).toHaveBeenCalledTimes(2)
  })

  it('invalid typed text reverts without committing', () => {
    const b = mount()
    const sound = screen.getByRole('textbox', { name: '海洋背景音音量' }) as HTMLInputElement
    fireEvent.change(sound, { target: { value: 'abc' } })
    fireEvent.blur(sound)
    expect(b.setSoundVolume).not.toHaveBeenCalled()
    fireEvent.focus(sound)
    fireEvent.blur(sound)
    expect(b.setSoundVolume).not.toHaveBeenCalled()
  })

  it('Escape drops a value draft before blur', async () => {
    const b = mount()
    const sound = screen.getByRole('textbox', { name: '海洋背景音音量' }) as HTMLInputElement
    fireEvent.change(sound, { target: { value: '50%' } })
    fireEvent.keyDown(sound, { key: 'a' })
    fireEvent.keyDown(sound, { key: 'Escape' })
    fireEvent.blur(sound)
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 0))
    })
    expect(b.setSoundVolume).not.toHaveBeenCalled()
  })

  it('stall value input reverts on empty and invalid text', () => {
    const b = mount({ stall: 'never' })
    const stall = screen.getByRole('textbox', { name: '水面停滞时间' }) as HTMLInputElement
    fireEvent.change(stall, { target: { value: '' } })
    fireEvent.blur(stall)
    fireEvent.change(stall, { target: { value: 'abc' } })
    fireEvent.blur(stall)
    expect(b.setStall).not.toHaveBeenCalled()
  })

  it('slider ignores stray pointer moves, ups and cancels', () => {
    const b = mount()
    const slider = screen.getByRole('slider', { name: /新会话平均亮度/ })
    trackRect(slider)
    fireEvent.pointerMove(slider, { pointerId: 1, clientX: 500, clientY: 16 })
    fireEvent.pointerUp(slider, { pointerId: 1, clientX: 500, clientY: 16 })
    fireEvent.pointerCancel(slider, { pointerId: 1 })
    expect(b.setHeroBrightness).not.toHaveBeenCalled()
  })

  it('slider pointer cancel drops a pending live frame without committing', () => {
    const b = mount()
    const slider = screen.getByRole('slider', { name: /新会话平均亮度/ })
    trackRect(slider)
    fireEvent.pointerDown(slider, { pointerId: 1, clientX: 150, clientY: 16 })
    fireEvent.pointerCancel(slider, { pointerId: 1 })
    expect(b.setHeroBrightness).not.toHaveBeenCalled()
  })

  it('slider unmount cancels a pending live frame', () => {
    const b = mount()
    const slider = screen.getByRole('slider', { name: /新会话平均亮度/ })
    trackRect(slider)
    fireEvent.pointerDown(slider, { pointerId: 1, clientX: 150, clientY: 16 })
    b.view.unmount()
    expect(b.setHeroBrightness).not.toHaveBeenCalled()
  })

  it('slider commits when the animation frame id is zero', () => {
    const b = mount()
    vi.stubGlobal('requestAnimationFrame', () => 0)
    const slider = screen.getByRole('slider', { name: /新会话平均亮度/ })
    trackRect(slider)
    dragAt(slider, 150)
    expect(b.setHeroBrightness).toHaveBeenCalledWith(8)
  })

  it('slider live frames show the pointer position before commit', async () => {
    const b = mount()
    const slider = screen.getByRole('slider', { name: /新会话平均亮度/ })
    trackRect(slider)
    fireEvent.pointerDown(slider, { pointerId: 1, clientX: 250, clientY: 16 })
    fireEvent.pointerDown(slider, { pointerId: 1, clientX: 700, clientY: 16 })
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 0))
    })
    expect(screen.getByDisplayValue('19')).toBeDefined()
    fireEvent.pointerMove(slider, { pointerId: 1, clientX: 400, clientY: 16 })
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 0))
    })
    expect(screen.getByDisplayValue('13')).toBeDefined()
    fireEvent.pointerUp(slider, { pointerId: 1, clientX: 400, clientY: 16 })
    expect(b.setHeroBrightness).toHaveBeenCalledWith(13)
  })

  it('slider pointer cancel with a zero animation id commits nothing', () => {
    const b = mount()
    vi.stubGlobal('requestAnimationFrame', () => 0)
    const slider = screen.getByRole('slider', { name: /新会话平均亮度/ })
    trackRect(slider)
    fireEvent.pointerDown(slider, { pointerId: 1, clientX: 150, clientY: 16 })
    fireEvent.pointerCancel(slider, { pointerId: 1 })
    expect(b.setHeroBrightness).not.toHaveBeenCalled()
  })

  it('wind-front cap slider commits 2-12 values', () => {
    const b = mount()
    const slider = screen.getByRole('slider', { name: /最大个数/ })
    trackRect(slider)
    dragAt(slider, 0)
    expect(b.setWindMaxFronts).toHaveBeenCalledWith(2)
    dragAt(slider, 1000)
    expect(b.setWindMaxFronts).toHaveBeenCalledWith(12)
  })

  it('sound volume slider commits 0-100 values', () => {
    const b = mount()
    const slider = screen.getByRole('slider', { name: /背景音音量/ })
    trackRect(slider)
    dragAt(slider, 0)
    expect(b.setSoundVolume).toHaveBeenCalledWith(0)
    dragAt(slider, 1000)
    expect(b.setSoundVolume).toHaveBeenCalledWith(100)
  })

  it('enabling wind requires the performance acknowledgement', () => {
    const b = mount()
    fireEvent.click(screen.getByRole('button', { name: '开启' }))
    expect(b.setWindEnabled).not.toHaveBeenCalled()
    expect(screen.getByRole('dialog', { name: '开启风向雷达？' })).toBeTruthy()
    fireEvent.click(screen.getByRole('checkbox'))
    fireEvent.click(screen.getByRole('button', { name: '开启风向雷达' }))
    expect(b.setWindEnabled).toHaveBeenCalledWith(true)
  })

  it('disabling wind is immediate', () => {
    const b = mount({ windEnabled: true })
    fireEvent.click(screen.getByRole('button', { name: '关闭' }))
    expect(b.setWindEnabled).toHaveBeenCalledWith(false)
  })

  it('locks every wind control while the calm time is a seconds value', () => {
    const b = mount({ stall: 60 })
    const toggle = screen.getByRole('button', { name: '开启' }) as HTMLButtonElement
    expect(toggle.disabled).toBe(true)
    expect(screen.getByText('将水波停滞时间设为「不停滞」后，才能调整风向与风速')).toBeDefined()
    const radar = screen.getByRole('slider', { name: /风向雷达/ })
    expect(radar.getAttribute('aria-disabled')).toBe('true')
    trackRect(radar, 200, 200)
    fireEvent.click(toggle)
    fireEvent.keyDown(radar, { key: 'ArrowLeft' })
    fireEvent.pointerMove(radar, { pointerId: 1, clientX: 200, clientY: 100 })
    fireEvent.pointerUp(radar, { pointerId: 1, clientX: 200, clientY: 100 })
    fireEvent.pointerCancel(radar, { pointerId: 1 })
    dragAt(radar, 200, 100)
    expect(b.setWindDirection).not.toHaveBeenCalled()
    expect(b.setWindSpeed).not.toHaveBeenCalled()
    expect(b.setWindEnabled).not.toHaveBeenCalled()
  })

  it('unlocks wind controls at the never detent', () => {
    mount()
    const toggle = screen.getByRole('button', { name: '开启' }) as HTMLButtonElement
    expect(toggle.disabled).toBe(false)
    const radar = screen.getByRole('slider', { name: /风向雷达/ })
    expect(radar.getAttribute('aria-disabled')).toBe('false')
    expect(screen.queryByText('将水波停滞时间设为「不停滞」后，才能调整风向与风速')).toBeNull()
  })

  it('radar drag commits direction and speed from the pointer polar position', () => {
    const b = mount()
    const radar = screen.getByRole('slider', { name: /风向雷达/ })
    trackRect(radar, 200, 200)
    dragAt(radar, 200, 100)
    expect(b.setWindDirection).toHaveBeenCalledWith(90)
    expect(b.setWindSpeed).toHaveBeenCalledWith(12)
  })

  it('radar keyboard adjusts direction and speed and ignores unknown keys', () => {
    const b = mount()
    const radar = screen.getByRole('slider', { name: /风向雷达/ })
    fireEvent.keyDown(radar, { key: 'ArrowLeft' })
    fireEvent.keyDown(radar, { key: 'ArrowRight' })
    fireEvent.keyDown(radar, { key: 'ArrowUp' })
    fireEvent.keyDown(radar, { key: 'ArrowDown' })
    fireEvent.keyDown(radar, { key: 'Enter' })
    expect(b.setWindDirection).toHaveBeenNthCalledWith(1, 40)
    expect(b.setWindDirection).toHaveBeenNthCalledWith(2, 50)
    expect(b.setWindDirection).toHaveBeenNthCalledWith(3, 45)
    expect(b.setWindDirection).toHaveBeenNthCalledWith(4, 45)
    expect(b.setWindSpeed).toHaveBeenNthCalledWith(1, 3)
    expect(b.setWindSpeed).toHaveBeenNthCalledWith(2, 3)
    expect(b.setWindSpeed).toHaveBeenNthCalledWith(3, 3.5)
    expect(b.setWindSpeed).toHaveBeenNthCalledWith(4, 2.5)
    expect(b.setWindDirection).toHaveBeenCalledTimes(4)
    expect(b.setWindSpeed).toHaveBeenCalledTimes(4)
  })

  it('radar ignores stray moves, ups and cancels while unlocked', () => {
    const b = mount()
    const radar = screen.getByRole('slider', { name: /风向雷达/ })
    trackRect(radar, 200, 200)
    fireEvent.pointerMove(radar, { pointerId: 1, clientX: 200, clientY: 100 })
    fireEvent.pointerUp(radar, { pointerId: 1, clientX: 200, clientY: 100 })
    fireEvent.pointerCancel(radar, { pointerId: 1 })
    expect(b.setWindDirection).not.toHaveBeenCalled()
    expect(b.setWindSpeed).not.toHaveBeenCalled()
  })

  it('radar falls back to the committed values when the dial has no rect', () => {
    const b = mount()
    const radar = screen.getByRole('slider', { name: /风向雷达/ })
    dragAt(radar, 200, 100)
    expect(b.setWindDirection).toHaveBeenCalledWith(45)
    expect(b.setWindSpeed).toHaveBeenCalledWith(3)
  })

  it('radar unmount cancels a pending live frame', () => {
    const b = mount()
    const radar = screen.getByRole('slider', { name: /风向雷达/ })
    trackRect(radar, 200, 200)
    fireEvent.pointerDown(radar, { pointerId: 1, clientX: 200, clientY: 100 })
    b.view.unmount()
    expect(b.setWindDirection).not.toHaveBeenCalled()
    expect(b.setWindSpeed).not.toHaveBeenCalled()
  })

  it('radar commits when the animation frame id is zero', () => {
    const b = mount()
    vi.stubGlobal('requestAnimationFrame', () => 0)
    const radar = screen.getByRole('slider', { name: /风向雷达/ })
    trackRect(radar, 200, 200)
    dragAt(radar, 200, 100)
    expect(b.setWindDirection).toHaveBeenCalledWith(90)
    expect(b.setWindSpeed).toHaveBeenCalledWith(12)
  })

  it('radar live frames show the polar position before commit', async () => {
    const b = mount()
    const radar = screen.getByRole('slider', { name: /风向雷达/ })
    trackRect(radar, 200, 200)
    fireEvent.pointerDown(radar, { pointerId: 1, clientX: 200, clientY: 100 })
    fireEvent.pointerDown(radar, { pointerId: 1, clientX: 250, clientY: 100 })
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 0))
    })
    expect(screen.getByText('090°')).toBeDefined()
    expect(screen.getByText('12.0 m/s')).toBeDefined()
    fireEvent.pointerMove(radar, { pointerId: 1, clientX: 200, clientY: 50 })
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 0))
    })
    expect(screen.getByText('063°')).toBeDefined()
    fireEvent.pointerUp(radar, { pointerId: 1, clientX: 200, clientY: 50 })
    expect(b.setWindDirection).toHaveBeenCalledWith(63)
    expect(b.setWindSpeed).toHaveBeenCalledWith(12)
  })

  it('radar pointer cancel drops a pending live frame', () => {
    const b = mount()
    const radar = screen.getByRole('slider', { name: /风向雷达/ })
    trackRect(radar, 200, 200)
    fireEvent.pointerDown(radar, { pointerId: 1, clientX: 200, clientY: 100 })
    fireEvent.pointerCancel(radar, { pointerId: 1 })
    expect(b.setWindDirection).not.toHaveBeenCalled()
    expect(b.setWindSpeed).not.toHaveBeenCalled()
  })

  it('radar pointer cancel with a zero animation id commits nothing', () => {
    const b = mount()
    vi.stubGlobal('requestAnimationFrame', () => 0)
    const radar = screen.getByRole('slider', { name: /风向雷达/ })
    trackRect(radar, 200, 200)
    fireEvent.pointerDown(radar, { pointerId: 1, clientX: 200, clientY: 100 })
    fireEvent.pointerCancel(radar, { pointerId: 1 })
    expect(b.setWindDirection).not.toHaveBeenCalled()
    expect(b.setWindSpeed).not.toHaveBeenCalled()
  })

  it('cancelling the wind confirmation keeps wind off', () => {
    const b = mount()
    fireEvent.click(screen.getByRole('button', { name: '开启' }))
    expect(screen.getByRole('dialog', { name: '开启风向雷达？' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '取消' }))
    expect(screen.queryByRole('dialog', { name: '开启风向雷达？' })).toBeNull()
    expect(b.setWindEnabled).not.toHaveBeenCalled()
  })

  it('moving the calm time to seconds closes an open wind confirmation', () => {
    const b = mount()
    fireEvent.click(screen.getByRole('button', { name: '开启' }))
    expect(screen.getByRole('dialog', { name: '开启风向雷达？' })).toBeTruthy()
    act(() => {
      b.store.actions.sync(60, 10, 8, false, 45, 3, 8, 40, true, 1)
    })
    expect(screen.queryByRole('dialog', { name: '开启风向雷达？' })).toBeNull()
  })
})
