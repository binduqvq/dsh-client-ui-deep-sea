/**
 * Wind radar section of the deep-sea configuration block. The center dial is
 * a 2D pointer-driven control: the handle angle is the wind direction (0 =
 * north, clockwise) and its distance from the center is the wind speed in
 * m/s. Enabling the wind opens the same risk-confirmation primitive used by
 * the Full access permission row; disabling is immediate. While the calm
 * time is a number of seconds (not 不停滞), the whole section is locked:
 * the toggle, dial and readout are dimmed and refuse input.
 */
import { useEffect, useRef, useState } from 'react'
import { RiskConfirmation } from '@deepseek-ai/dsh-client-ui-primitives'
import { WIND_SPEED_MAX } from '../settings.ts'
import type { DeepSeaLocaleKey } from './locales.ts'
import css from './WindRadarRow.module.css'

/** Radar section data and write surface. */
export interface WindRadarRowProps {
  enabled: boolean
  direction: number
  speed: number
  /** Whether the calm-time slider is still on a seconds value. */
  locked: boolean
  t: (key: DeepSeaLocaleKey) => string
  setWindEnabled: (enabled: boolean) => void
  setWindDirection: (direction: number) => void
  setWindSpeed: (speed: number) => void
}

/** Convert direction/speed into radar handle coordinates in percent. */
function handlePosition(direction: number, speed: number): { left: number; top: number } {
  const radius = Math.max(0, Math.min(WIND_SPEED_MAX, speed)) / WIND_SPEED_MAX
  const rad = direction * Math.PI / 180
  return {
    left: 50 + Math.sin(rad) * radius * 46,
    top: 50 - Math.cos(rad) * radius * 46,
  }
}

/**
 * Render the wind radar section and its enable confirmation.
 * @param props - section data and write callbacks.
 * @returns the section element tree.
 */
export function WindRadarRow({
  enabled, direction, speed, locked, t,
  setWindEnabled, setWindDirection, setWindSpeed,
}: WindRadarRowProps) {
  const [confirming, setConfirming] = useState(false)
  const [acknowledged, setAcknowledged] = useState(false)
  const [live, setLive] = useState<{ direction: number; speed: number } | null>(null)
  const radarRef = useRef<HTMLDivElement>(null)
  const dragging = useRef(false)
  const raf = useRef(0)

  useEffect(() => () => {
    if (raf.current !== 0) cancelAnimationFrame(raf.current)
  }, [])

  useEffect(() => {
    if (locked) {
      setConfirming(false)
      setAcknowledged(false)
    }
  }, [locked])

  const shownDirection = live?.direction ?? direction
  const shownSpeed = live?.speed ?? speed
  const handle = handlePosition(shownDirection, shownSpeed)
  const directionText = `${String(Math.round(shownDirection) % 360).padStart(3, '0')}°`
  const speedText = `${shownSpeed.toFixed(1)} ${t('wind.speedUnit')}`

  const polarFromClient = (clientX: number, clientY: number): { direction: number; speed: number } => {
    const radar = radarRef.current
    const rect = radar?.getBoundingClientRect()
    if (!rect || rect.width <= 0 || rect.height <= 0) return { direction, speed }
    const cx = rect.left + rect.width / 2
    const cy = rect.top + rect.height / 2
    const dx = clientX - cx
    const dy = clientY - cy
    const degrees = (Math.atan2(dx, -dy) * 180 / Math.PI + 360) % 360
    const ratio = Math.min(1, Math.hypot(dx, dy) / (rect.width / 2))
    return {
      direction: Math.round(degrees),
      speed: Math.round(ratio * WIND_SPEED_MAX * 10) / 10,
    }
  }

  const scheduleLive = (next: { direction: number; speed: number }): void => {
    if (raf.current !== 0) cancelAnimationFrame(raf.current)
    raf.current = requestAnimationFrame(() => { setLive(next) })
  }

  const finishDrag = (next: { direction: number; speed: number }): void => {
    dragging.current = false
    if (raf.current !== 0) {
      cancelAnimationFrame(raf.current)
      raf.current = 0
    }
    setLive(null)
    setWindDirection(next.direction)
    setWindSpeed(next.speed)
  }

  return (
    <div className={`${css.windBlock} ${locked ? css.windLocked : ''}`}>
      <div className={css.windHead}>
        {/* Locked copy replaces the radar description in place: no extra row,
            so locking never changes the section height. */}
        <span className={css.desc}>{locked ? t('wind.locked.hint') : t('wind.description')}</span>
        <button
          type="button"
          className={`${css.toggle} ${enabled ? css.toggleOn : ''}`}
          aria-pressed={enabled}
          disabled={locked}
          title={locked ? t('wind.locked.hint') : undefined}
          onClick={() => {
            if (enabled) setWindEnabled(false)
            else {
              setAcknowledged(false)
              setConfirming(true)
            }
          }}
        >
          {enabled ? t('wind.disable') : t('wind.enable')}
        </button>
      </div>
      <div className={css.windBody}>
        <div
          ref={radarRef}
          className={`${css.radar} ${enabled ? '' : css.radarDisabled}`}
          role="slider"
          aria-label={t('wind.title')}
          aria-valuemin={0}
          aria-valuemax={WIND_SPEED_MAX}
          aria-valuenow={shownSpeed}
          aria-valuetext={`${directionText} ${speedText}`}
          aria-disabled={locked}
          tabIndex={locked ? -1 : 0}
          onPointerDown={(e) => {
            if (locked) return
            e.preventDefault()
            dragging.current = true
            try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* pointer capture is an enhancement */ }
            scheduleLive(polarFromClient(e.clientX, e.clientY))
          }}
          onPointerMove={(e) => {
            if (locked || !dragging.current) return
            scheduleLive(polarFromClient(e.clientX, e.clientY))
          }}
          onPointerUp={(e) => {
            if (locked || !dragging.current) return
            finishDrag(polarFromClient(e.clientX, e.clientY))
          }}
          onPointerCancel={() => {
            if (locked || !dragging.current) return
            dragging.current = false
            if (raf.current !== 0) {
              cancelAnimationFrame(raf.current)
              raf.current = 0
            }
            setLive(null)
          }}
          onKeyDown={(e) => {
            if (locked) return
            let nextDirection = Math.round(direction)
            let nextSpeed = speed
            if (e.key === 'ArrowLeft') nextDirection = (nextDirection - 5 + 360) % 360
            else if (e.key === 'ArrowRight') nextDirection = (nextDirection + 5) % 360
            else if (e.key === 'ArrowUp') nextSpeed = Math.min(WIND_SPEED_MAX, Math.round((nextSpeed + 0.5) * 10) / 10)
            else if (e.key === 'ArrowDown') nextSpeed = Math.max(0, Math.round((nextSpeed - 0.5) * 10) / 10)
            else return
            e.preventDefault()
            setWindDirection(nextDirection)
            setWindSpeed(nextSpeed)
          }}
        >
          <svg className={css.radarSvg} viewBox="-80 -80 160 160" aria-hidden="true">
            <circle className={css.ring} r="24" />
            <circle className={css.ring} r="48" />
            <circle className={css.ring} r="72" />
            {[0, 45, 90, 135].map(deg => (
              <line
                key={deg}
                className={css.spoke}
                x1={Math.sin(deg * Math.PI / 180) * -72}
                y1={Math.cos(deg * Math.PI / 180) * -72}
                x2={Math.sin(deg * Math.PI / 180) * 72}
                y2={Math.cos(deg * Math.PI / 180) * 72}
              />
            ))}
            <circle className={css.centerDot} r="2.5" />
          </svg>
          <div className={css.handle} style={{ left: `${handle.left}%`, top: `${handle.top}%` }} />
        </div>
        <div className={css.readout}>
          <div className={css.readoutLine}>
            <span>{t('wind.direction')}</span>
            <strong>{directionText}</strong>
          </div>
          <div className={css.readoutLine}>
            <span>{t('wind.speed')}</span>
            <strong>{speedText}</strong>
          </div>
        </div>
      </div>
      <RiskConfirmation
        open={confirming}
        title={t('wind.confirm.title')}
        description={t('wind.confirm.description')}
        acknowledgeLabel={t('wind.confirm.acknowledge')}
        cancelLabel={t('wind.confirm.cancel')}
        confirmLabel={t('wind.confirm.enable')}
        acknowledged={acknowledged}
        onAcknowledgedChange={setAcknowledged}
        onCancel={() => {
          setAcknowledged(false)
          setConfirming(false)
        }}
        onConfirm={() => {
          setAcknowledged(false)
          setConfirming(false)
          setWindEnabled(true)
        }}
      />
    </div>
  )
}
