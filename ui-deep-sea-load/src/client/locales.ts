/** `settings.deep-sea` namespace dictionaries (the configuration block copy). */

/** Simplified Chinese dictionary (the key-set source of truth). */
export const zh = {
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
  'wind.confirm.description': '开启后，海面会持续按设定风向和风速生成波浪，风向与风速会带自然浮动；这会增加 GPU 和主线程负载，性能较弱的设备上可能出现延迟。',
  'wind.confirm.acknowledge': '我已了解性能影响，并愿意继续',
  'wind.confirm.cancel': '取消',
  'wind.confirm.enable': '开启风向雷达',
  'wind.locked.hint': '将水波停滞时间设为「不停滞」后，才能调整风向与风速',
} satisfies Record<string, string>

/** The settings.deep-sea namespace key union. */
export type DeepSeaLocaleKey = keyof typeof zh

/** English dictionary, checked complete against the zh key set. */
export const en = {
  'config.title': 'Deepsea theme configuration',
  'stall.title': 'Water calm time',
  'stall.label': 'Water calm time',
  'stall.never': 'Never',
  'stall.unit': 's',
  'brightness.hero.title': 'New-session brightness',
  'brightness.hero.label': 'New-session brightness',
  'brightness.active.title': 'Active-session brightness',
  'brightness.active.label': 'Active-session brightness',
  'wind.title': 'Wind radar',
  'wind.description': 'Drag the dial to set sea-wind direction and speed; the wind fluctuates naturally',
  'wind.enable': 'Enable',
  'wind.disable': 'Disable',
  'wind.direction': 'Direction',
  'wind.speed': 'Speed',
  'wind.speedUnit': 'm/s',
  'wind.fronts.title': 'Maximum simultaneous wind fronts',
  'wind.fronts.label': 'Maximum simultaneous wind fronts',
  'sound.title': 'Ocean ambience volume',
  'sound.label': 'Ocean ambience volume',
  'wind.confirm.title': 'Enable wind radar?',
  'wind.confirm.description': 'When enabled, the water keeps generating waves in the chosen direction and speed, with natural fluctuation; this increases GPU and main-thread load and may cause latency on weaker devices.',
  'wind.confirm.acknowledge': 'I understand the performance impact and want to continue',
  'wind.confirm.cancel': 'Cancel',
  'wind.confirm.enable': 'Enable wind radar',
  'wind.locked.hint': 'Set water calm time to Never to adjust wind direction and speed',
} satisfies Record<DeepSeaLocaleKey, string>
