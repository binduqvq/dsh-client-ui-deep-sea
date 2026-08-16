/**
 * Deep-sea ink-wash water engine.
 *
 * Physics follows the classic 2D wave-equation heightfield used by Evan
 * Wallace's WebGL Water: h'' = c2 * laplacian(h) with per-step damping, so
 * every disturbance decays exponentially into a calm surface — nothing ever
 * freezes. The simulation advances in FIXED 1/60s steps decoupled from the
 * display refresh rate, so wave speed and decay are identical on 60/120/144Hz
 * screens and no frame-rate throttling can make the waves appear to jump.
 *
 * Disturbances come in two shapes: clicks are multi-lobe ring pulses
 * (gaussian x radial cosine) that fan out into fine concentric ripples,
 * while pointer movement and scrolling feed CONTINUOUS line sources — each
 * pointer event adds a capsule disturbance spanning the real path segment,
 * so the wake has no gaps regardless of speed. Because the wave equation is
 * non-dispersive, a source moving faster than the wave speed automatically
 * builds the V-shaped Mach wake behind it (a Kelvin-like pattern whose
 * angle widens as the pointer slows), while slow drags leave an even ribbon
 * of fine ripples. Amplitude scales continuously with pointer speed.
 *
 * Rendering: the ink-wash gradient + soft input-card glow, gentle crest/trough
 * shading, slow low-contrast ink diffusion refracted by the surface, a faint
 * gathered light at the resting pointer (which never stirs the water), and a
 * mirrored "veil" canvas over the composer seat so the transcript fades under
 * the input card into the same water.
 *
 * Coordinates are GL bottom-left everywhere (splats, card/pointer uniforms and
 * the heightfield sample mapping share one frame), keeping cursor, contact
 * light and ripples exactly aligned. All pointer events stay with the app
 * (canvases are pointer-events: none; wheel is passive).
 *
 * Performance: half-ish-resolution simulation, two texture fetches in the
 * render pass (screen-space derivatives for normals), a 1.0 dpr cap, a
 * per-frame disturbance-pass budget, deterministic whole-display-frame
 * skipping for the full (~60fps) and calm (~15fps) repaint rates, a throttled
 * veil copy taken synchronously after rendering (no preserved drawing
 * buffer), and a configurable calm time — after that many still seconds the
 * surface stops stepping, or never calms at all when the user picks 不停滞
 * (any touch resumes full rate instantly). Wind forcing only runs at the
 * 不停滞 detent, so a seconds calm time always settles.
 */
import { BRIGHTNESS_ACTIVE_DEFAULT, BRIGHTNESS_GAIN_DIVISOR, BRIGHTNESS_HERO_DEFAULT, BRIGHTNESS_MAX, BRIGHTNESS_MIN, STALL_NEVER, WIND_DIRECTION_DEFAULT, WIND_ENABLED_DEFAULT, WIND_FRONTS_DEFAULT, WIND_FRONTS_MAX, WIND_FRONTS_MIN, WIND_SPEED_DEFAULT, WIND_SPEED_MAX, } from "../settings.js";
const CONF = {
    simScale: 0.35, // heightfield resolution = canvas * simScale
    dprCap: 1.0, // render resolution cap (soft ink style stays crisp)
    stepDt: 1 / 60, // fixed physics timestep (seconds)
    c2: 0.45, // wave speed squared (stability: <= 0.5)
    damp: 0.985, // per-step decay (~1.1s tail; waves visibly calm in ~3-4s)
    norm: 7.0, // height -> normal strength
    glowSigmaFrac: 0.38, // input glow falloff = frac * min(vw, vh)
    splatRadius: 12, // point-pulse radius in sim px (clicks)
    ringFreq: 0.55, // radial ring frequency: fine concentric ripples
    trailAmpMin: 0.02, // continuous wake amplitude floor (slow drags)
    trailAmpMax: 0.45, // continuous wake amplitude cap (fast sweeps)
    trailAmpPerSpeed: 0.0016, // wake amplitude per px/s
    trailRadius: 6, // wake line-source thickness in sim px
    clickAmp: 0.55, // pointer-down tap
    wheelAmpMin: 0.04, // scroll wake amplitude
    wheelAmpPerPx: 0.0003,
    cardStirAmpMin: 0.05, // input-card edge stir on scroll
    cardStirPerPx: 0.00012,
    seatFadePx: 36, // transcript fade band under the card
    renderInterval: 11.1, // full-rate repaint target (~90fps where the display allows)
    idleRenderInterval: 66.7, // deep-idle repaint budget (~15fps)
    uiScrollYieldMs: 180, // idle-render window after a non-water wheel scroll
    veilIntervalMs: 100, // veil band copy budget (~10fps)
    measureIntervalMs: 80, // DOM/layout measurement budget (~12.5Hz)
    glowTauMs: 180, // card glow smoothing time constant
    pointerRenderWindow: 0.5, // s of full-rate repaint after pointer movement
    splatBudgetPerFrame: 24, // max disturbance passes drained per animation frame
    splatQueueCap: 128, // disturbance queue bound (drain latency stays short)
    sidebarTintRgb: { r: 6, g: 14, b: 48 }, // deep-blue sidebar selection base
    windStepDt: 1 / 30, // fixed wind-source update (30Hz)
    windBasePxPerSec: 10, // gust travel floor, px/s
    windPxPerMps: 14, // gust travel addition, px/s per m/s
    windAmpMin: 0.03, // wind wake amplitude floor
    windAmpPerMps: 0.012, // wind wake amplitude per m/s
    windAmpMax: 0.30, // wind wake amplitude cap
    windDirSwayDeg: 7, // base directional sway in degrees
    windDirJitterDeg: 3, // secondary directional jitter in degrees
    windSpeedSway: 0.10, // base speed fluctuation ratio
    windSpeedJitter: 0.06, // secondary speed fluctuation ratio
};
const VS = `#version 300 es
in vec2 a_pos;
out vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;
// Wave propagation step: h2 = (2*h1 - h0 + c2 * laplacian(h1)) * damp
const FS_SIM = `#version 300 es
precision highp float;
in vec2 v_uv;
uniform sampler2D u_prev;
uniform sampler2D u_cur;
uniform vec2 u_texel;
uniform float u_c2;
uniform float u_damp;
out vec4 outColor;
void main() {
  vec2 t = u_texel;
  float c  = texture(u_cur, v_uv).r;
  float p  = texture(u_prev, v_uv).r;
  float l  = texture(u_cur, v_uv + vec2(-t.x, 0.0)).r;
  float r  = texture(u_cur, v_uv + vec2( t.x, 0.0)).r;
  float u  = texture(u_cur, v_uv + vec2(0.0, -t.y)).r;
  float d  = texture(u_cur, v_uv + vec2(0.0,  t.y)).r;
  float lap = l + r + u + d - 4.0 * c;
  float n = (2.0 * c - p) + u_c2 * lap;
  outColor = vec4(n * u_damp, 0.0, 0.0, 1.0);
}
`;
// Disturbance pulse: mode 0 draws a multi-lobe ring pulse around u_p0 (one
// tap fans out into several fine concentric ripples); mode 1 draws a
// continuous line-source capsule along u_p0->u_p1, so a sweep leaves one
// gapless wake that the wave equation turns into the V-shaped pattern.
const FS_SPLAT = `#version 300 es
precision highp float;
in vec2 v_uv;
uniform vec2 u_simSize;
uniform vec2 u_p0;
uniform vec2 u_p1;
uniform float u_radius;
uniform float u_freq;
uniform float u_amp;
uniform float u_mode;
out vec4 outColor;
void main() {
  vec2 p = v_uv * u_simSize;
  float d;
  if (u_mode < 0.5) {
    d = length(p - u_p0);
  } else {
    vec2 ab = u_p1 - u_p0;
    float t = clamp(dot(p - u_p0, ab) / max(dot(ab, ab), 1e-6), 0.0, 1.0);
    d = length(p - (u_p0 + ab * t));
  }
  float g = exp(-d * d / (2.0 * u_radius * u_radius));
  if (u_mode < 0.5) g *= cos(d * u_freq);
  outColor = vec4(g * u_amp, 0.0, 0.0, 1.0);
}
`;
const FS_RENDER = `#version 300 es
precision highp float;
in vec2 v_uv;
out vec4 outColor;
uniform sampler2D u_cur;
uniform sampler2D u_prev;
uniform vec2 u_res;
uniform vec2 u_simSize;
uniform float u_t;
uniform vec2 u_cardC;
uniform float u_cardR;
uniform float u_glowSigma;
uniform float u_norm;
uniform float u_pointer;
uniform vec2 u_pointerP;
uniform float u_gain;
void main() {
  vec2 px = gl_FragCoord.xy;
  vec2 uv = px / u_res;
  float hc = texture(u_cur, v_uv).r;
  float hp = texture(u_prev, v_uv).r;
  float v = hc - hp;
  // surface normal from screen-space derivatives (two fetches total)
  vec3 n = normalize(vec3(
    -dFdx(hc) * u_norm * u_simSize.x,
    -dFdy(hc) * u_norm * u_simSize.y,
    1.0));
  float slope = clamp(length(n.xy), 0.0, 1.0);
  float energy = clamp(slope * 1.4 + abs(v) * u_norm * 0.5, 0.0, 1.0);

  // ink base: near-black at the depths, faint blue-grey light from above
  vec3 base = mix(vec3(0.004, 0.007, 0.016), vec3(0.020, 0.034, 0.052),
                  smoothstep(0.0, 1.0, uv.y));
  float moon = exp(-length(uv - vec2(0.5, 0.86)) * 3.0);
  base += vec3(0.010, 0.020, 0.036) * moon * 0.4;

  // input-card glow: muted ink blue at the card edge, fading wide and soft
  vec2 dCard = px - u_cardC;
  float dist = length(dCard);
  float edge = smoothstep(u_cardR * 1.25, u_cardR * 0.97, dist);
  float halo = exp(-max(dist - u_cardR * 0.95, 0.0) / u_glowSigma);
  float glow = halo * (0.30 + 0.20 * edge);
  float tint = clamp(1.0 - dist / (u_glowSigma * 2.6), 0.0, 1.0);
  vec3 glowCol = mix(vec3(0.012, 0.030, 0.068), vec3(0.030, 0.076, 0.150), tint);
  glow *= 1.0 + 0.06 * n.y + 0.04 * sin(u_t * 0.9);
  vec3 col = base + glowCol * glow;

  // gentle ink shading: crests catch a little light, troughs fall darker
  col *= clamp(1.0 + hc * 0.28, 0.72, 1.35);

  // slow large-scale ink diffusion, faintly refracted by the surface
  vec2 cuv = uv * 3.2 + n.xy * 12.0;
  float c1 = sin(cuv.x * 2.2 + cuv.y * 1.6 + u_t * 0.10 + hc * 1.4);
  float c2 = sin(cuv.y * 2.8 - cuv.x * 1.1 - u_t * 0.08 + v * 0.9);
  float ca = smoothstep(-0.30, 0.50, c1 * c2);
  float shafts = 0.5 + 0.5 * sin(uv.x * 1.7 + uv.y * 0.6 + n.x * 6.0 + n.y * 3.5 + u_t * 0.06);
  float rays = smoothstep(0.55, 0.92, shafts) * (0.35 + 0.65 * smoothstep(0.0, 0.5, uv.y));
  float detail = ca * rays * (0.35 + 0.65 * energy);
  col += vec3(0.03, 0.06, 0.11) * detail * 0.20;

  // resting pointer: a faint gathered light, no surface disturbance
  if (u_pointer > 0.5) {
    float pd = length(px - u_pointerP);
    float touch = exp(-pd / 30.0) * 0.10 + exp(-pd / 160.0) * 0.06;
    touch *= 1.0 + 0.06 * sin(u_t * 1.4);
    col += vec3(0.03, 0.09, 0.18) * touch;
  }

  // vignette
  vec2 vp = uv - 0.5;
  float vig = 1.0 - 0.30 * pow(clamp(length(vp) * 1.25, 0.0, 1.0), 2.4);
  col *= vig;
  col *= u_gain;
  outColor = vec4(col, 1.0);
}
`;
/**
 * The water engine: owns its canvases, GL resources and listeners; the
 * plugin activates it while `deep-sea` is the active theme and disposes it
 * otherwise. `activate()` polls briefly for the app frame because the
 * plugin tree applies before the React shell has mounted.
 */
export class DeepSeaEngine {
    running = false;
    failed = false;
    disposed = false;
    gl = null;
    canvas = null;
    veil = null;
    vctx = null;
    W = 0;
    H = 0;
    SW = 0;
    SH = 0;
    dpr = 1;
    simTex = { cur: null, prev: null, next: null };
    simFbo = { cur: null, prev: null, next: null };
    prog = {};
    quadVao = null;
    els = null;
    workLeft = 0;
    splats = [];
    pointer = { x: 0, y: 0, inside: false, lastMove: 0, lastX: 0, lastY: 0, lastStamp: 0 };
    lastActivity = 0;
    lastNow = 0;
    acc = 0;
    glowC = { x: 0, y: 0, cardR: 200, init: false };
    seatRect = null;
    phase = 'hero';
    rafId = 0;
    resizeTimer = 0;
    finder = 0;
    lastMeasureT = 0;
    lastVeilT = 0;
    vw = 1;
    vh = 1;
    /** Fractional render debt toward the current full/idle frame interval. */
    renderAcc = 0;
    lastFrameT = 0;
    settingsOpen = false;
    lastSuspended = false;
    uiScrollUntil = 0;
    /** Seconds of stillness before the water calms down; Infinity = never. */
    stallMs = Infinity;
    heroBrightness = BRIGHTNESS_HERO_DEFAULT;
    activeBrightness = BRIGHTNESS_ACTIVE_DEFAULT;
    windEnabled = WIND_ENABLED_DEFAULT;
    windDirection = WIND_DIRECTION_DEFAULT;
    windSpeed = WIND_SPEED_DEFAULT;
    windMaxFronts = WIND_FRONTS_DEFAULT;
    windGusts = [];
    windSpawnAt = 0;
    windSeed = Math.random() * 1000;
    windAcc = 0;
    listeners = [];
    reduced = typeof matchMedia === 'undefined'
        ? null
        : matchMedia('(prefers-reduced-motion: reduce)');
    /** Start the engine when the deep-sea theme becomes active. */
    activate() {
        if (this.running || this.failed || this.disposed || this.reduced?.matches === true)
            return;
        this.running = true;
        this.find();
    }
    /**
     * Set the calm time: after this many seconds without any disturbance the
     * surface stops stepping and repaints drop to the idle rate; the `never`
     * sentinel keeps the water animating forever.
     * @param stall - seconds of stillness, or the `never` sentinel.
     */
    setStall(stall) {
        this.stallMs = stall === STALL_NEVER ? Infinity : stall * 1000;
    }
    /**
     * Set the hero (blank-session) average brightness, 5-25.
     * @param brightness - target average brightness.
     */
    setHeroBrightness(brightness) {
        this.heroBrightness = this.clampBrightness(brightness, this.heroBrightness);
        this.publishSidebarTint();
        this.wakeRender();
    }
    /**
     * Set the active (text-bearing) average brightness, 5-25.
     * @param brightness - target average brightness.
     */
    setActiveBrightness(brightness) {
        this.activeBrightness = this.clampBrightness(brightness, this.activeBrightness);
        this.publishSidebarTint();
        this.wakeRender();
    }
    /** Clamp a brightness value into the slider range. */
    clampBrightness(value, fallback) {
        if (!Number.isFinite(value))
            return fallback;
        return Math.min(BRIGHTNESS_MAX, Math.max(BRIGHTNESS_MIN, value));
    }
    /** Publish the phase-brightness-driven sidebar selection color as CSS variables. */
    publishSidebarTint() {
        const value = this.phase === 'active' ? this.activeBrightness : this.heroBrightness;
        const gain = value / BRIGHTNESS_GAIN_DIVISOR;
        const r = Math.round(CONF.sidebarTintRgb.r * gain);
        const g = Math.round(CONF.sidebarTintRgb.g * gain);
        const b = Math.round(CONF.sidebarTintRgb.b * gain);
        document.documentElement.style.setProperty('--dsh-deep-sea-select-rgb', `${r} ${g} ${b}`);
    }
    /**
     * Enable or disable wind-driven wave generation.
     * @param enabled - whether the wind source runs.
     */
    setWindEnabled(enabled) {
        this.windEnabled = enabled;
        this.windGusts.length = 0;
        this.windSpawnAt = 0;
        this.wakeRender();
    }
    /**
     * Set the wind direction in degrees (0 = north, clockwise).
     * @param direction - base direction.
     */
    setWindDirection(direction) {
        if (!Number.isFinite(direction))
            return;
        this.windDirection = ((Math.round(direction) % 360) + 360) % 360;
    }
    /**
     * Set the wind speed in m/s.
     * @param speed - base speed, clamped to the radar range.
     */
    setWindSpeed(speed) {
        if (!Number.isFinite(speed))
            return;
        this.windSpeed = Math.min(WIND_SPEED_MAX, Math.max(0, speed));
    }
    /**
     * Set the maximum number of simultaneous wind fronts.
     * @param maxFronts - front cap, clamped to the radar slider range.
     */
    setWindMaxFronts(maxFronts) {
        if (!Number.isFinite(maxFronts))
            return;
        this.windMaxFronts = Math.min(WIND_FRONTS_MAX, Math.max(WIND_FRONTS_MIN, Math.round(maxFronts)));
        if (this.windGusts.length > this.windMaxFronts) {
            this.windGusts.length = this.windMaxFronts;
        }
    }
    /** Force one full-rate repaint so a brightness change is visible instantly. */
    wakeRender() {
        this.lastActivity = performance.now();
    }
    /** Stop the engine and retract everything it added. */
    deactivate() {
        if (!this.running && this.els === null && this.canvas === null)
            return;
        this.running = false;
        this.teardown();
    }
    /** Final teardown (plugin fiber disposal). */
    dispose() {
        this.disposed = true;
        this.deactivate();
    }
    find() {
        if (this.boot(this.locate()))
            return;
        let tries = 0;
        this.finder = window.setInterval(() => {
            tries++;
            if (this.boot(this.locate()) || tries > 150 || !this.running) {
                window.clearInterval(this.finder);
                if (tries > 150)
                    this.running = false;
            }
        }, 200);
    }
    boot(els) {
        if (els === null)
            return false;
        this.els = els;
        try {
            this.initGL();
            this.bind();
            document.documentElement.classList.add('dsh-water');
            this.lastNow = performance.now();
            this.rafId = requestAnimationFrame(this.tick);
        }
        catch (err) {
            this.failed = true;
            this.running = false;
            this.teardown();
            console.warn('[ui-deep-sea] engine disabled:', err instanceof Error ? err.message : err);
        }
        return true;
    }
    /** Locate the app frame, conversation column and composer by their stable data attributes. */
    locate() {
        const scroll = document.querySelector('[data-conversation-scroll]');
        const card = document.querySelector('[data-composer-card]');
        const seat = document.querySelector('[data-composer-seat]');
        if (scroll === null || card === null || seat === null)
            return null;
        const root = scroll.parentElement;
        if (root === null || !root.hasAttribute('data-phase'))
            return null;
        let frame = null;
        for (const el of Array.from(document.querySelectorAll('div'))) {
            const st = getComputedStyle(el);
            if (st.display !== 'grid')
                continue;
            if (!(parseFloat(st.height) > 300))
                continue;
            if (!st.gridTemplateColumns.includes('px'))
                continue;
            const r = el.getBoundingClientRect();
            if (r.width > window.innerWidth - 60 && r.height > 300 && r.left < 4) {
                frame = el;
                break;
            }
        }
        if (frame === null)
            return null;
        return { frame, root, scroll, card, seat };
    }
    teardown() {
        window.clearInterval(this.finder);
        cancelAnimationFrame(this.rafId);
        for (const [target, type, fn] of this.listeners)
            target.removeEventListener(type, fn);
        this.listeners.length = 0;
        document.documentElement.classList.remove('dsh-water');
        document.documentElement.style.removeProperty('--dsh-deep-sea-select-rgb');
        this.canvas?.remove();
        this.veil?.remove();
        this.canvas = null;
        this.veil = null;
        this.vctx = null;
        this.gl = null;
        this.els = null;
    }
    on(target, type, fn) {
        target.addEventListener(type, fn, { passive: true });
        this.listeners.push([target, type, fn]);
    }
    bind() {
        this.on(window, 'pointermove', (e) => { this.onPointerMove(e); });
        this.on(window, 'pointerdown', (e) => { this.onPointerDown(e); });
        this.on(window, 'wheel', (e) => { this.onWheel(e); });
        this.on(document, 'pointerleave', () => { this.onPointerLeave(); });
        this.on(window, 'blur', () => { this.onPointerLeave(); });
        this.on(window, 'resize', () => {
            window.clearTimeout(this.resizeTimer);
            this.resizeTimer = window.setTimeout(() => { if (this.gl !== null)
                this.resize(); }, 150);
        });
    }
    // ------------------------------------------------------------ GL plumbing
    /** The live GL context; every caller runs after initGL established it. */
    requireGl() {
        if (this.gl === null)
            throw new Error('webgl2 context unavailable');
        return this.gl;
    }
    /** A linked GL program; initGL links all three before any draw call. */
    requireProgram(name) {
        const program = this.prog[name];
        if (program === undefined)
            throw new Error(`${name} program unavailable`);
        return program;
    }
    uni(pr, name) {
        let loc = pr.u.get(name);
        if (loc === undefined) {
            loc = this.requireGl().getUniformLocation(pr.p, name);
            pr.u.set(name, loc);
        }
        return loc;
    }
    shader(type, src) {
        const gl = this.requireGl();
        const sh = gl.createShader(type);
        if (sh === null)
            throw new Error('createShader failed');
        gl.shaderSource(sh, src);
        gl.compileShader(sh);
        if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
            throw new Error(`shader: ${gl.getShaderInfoLog(sh)}`);
        }
        return sh;
    }
    link(vs, fs) {
        const gl = this.requireGl();
        const p = gl.createProgram();
        gl.attachShader(p, this.shader(gl.VERTEX_SHADER, vs));
        gl.attachShader(p, this.shader(gl.FRAGMENT_SHADER, fs));
        gl.bindAttribLocation(p, 0, 'a_pos');
        gl.linkProgram(p);
        if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
            throw new Error(`program: ${gl.getProgramInfoLog(p)}`);
        }
        return { p, u: new Map() };
    }
    makeTexture(w, h) {
        const gl = this.requireGl();
        const t = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, t);
        // R16F carries the scalar heightfield at half float precision: the same
        // wave accuracy as RGBA16F with one quarter of the texture bandwidth.
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, w, h, 0, gl.RED, gl.HALF_FLOAT, null);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        return t;
    }
    makeFbo(tex) {
        const gl = this.requireGl();
        const f = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, f);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
        if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
            throw new Error('R16F render target unavailable');
        }
        return f;
    }
    initGL() {
        const canvas = document.createElement('canvas');
        canvas.setAttribute('aria-hidden', 'true');
        canvas.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;z-index:-1;pointer-events:none;';
        const veil = document.createElement('canvas');
        veil.setAttribute('aria-hidden', 'true');
        veil.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;z-index:1;pointer-events:none;';
        document.body.appendChild(canvas);
        document.body.appendChild(veil);
        this.canvas = canvas;
        this.veil = veil;
        this.vctx = veil.getContext('2d');
        const gl = canvas.getContext('webgl2', {
            antialias: false,
            depth: false,
            stencil: false,
            alpha: false,
            // The default (false) lets the compositor reclaim the buffer; the veil
            // copies the band synchronously right after each renderMain, so it
            // never needs the preserved backing store.
            powerPreference: 'high-performance',
        });
        if (gl === null)
            throw new Error('webgl2 unavailable');
        if (gl.getExtension('EXT_color_buffer_float') === null) {
            throw new Error('EXT_color_buffer_float unavailable');
        }
        this.gl = gl;
        const vao = gl.createVertexArray();
        gl.bindVertexArray(vao);
        const vbo = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
        this.quadVao = vao;
        this.prog.sim = this.link(VS, FS_SIM);
        this.prog.splat = this.link(VS, FS_SPLAT);
        this.prog.render = this.link(VS, FS_RENDER);
        this.resize();
    }
    resize() {
        const gl = this.gl;
        const canvas = this.canvas;
        const veil = this.veil;
        if (gl === null || canvas === null || veil === null)
            return;
        const cssW = window.innerWidth || 1;
        const cssH = window.innerHeight || 1;
        this.vw = cssW;
        this.vh = cssH;
        this.dpr = Math.min(window.devicePixelRatio || 1, CONF.dprCap);
        this.W = Math.max(64, Math.round(cssW * this.dpr));
        this.H = Math.max(64, Math.round(cssH * this.dpr));
        this.SW = Math.max(64, Math.round(this.W * CONF.simScale));
        this.SH = Math.max(64, Math.round(this.H * CONF.simScale));
        canvas.width = this.W;
        canvas.height = this.H;
        veil.width = this.W;
        veil.height = this.H;
        this.freeSimTargets();
        this.simTex.cur = this.makeTexture(this.SW, this.SH);
        this.simTex.prev = this.makeTexture(this.SW, this.SH);
        this.simTex.next = this.makeTexture(this.SW, this.SH);
        this.simFbo.cur = this.makeFbo(this.simTex.cur);
        this.simFbo.prev = this.makeFbo(this.simTex.prev);
        this.simFbo.next = this.makeFbo(this.simTex.next);
        gl.viewport(0, 0, this.SW, this.SH);
        this.reseedAfterResize();
    }
    /** Reanimate the freshly allocated field so a window resize never looks frozen. */
    reseedAfterResize() {
        this.lastActivity = performance.now();
        this.acc = 0;
        this.windAcc = 0;
        this.windSpawnAt = 0;
        this.addPoint(this.vw * 0.34, this.vh * 0.62, 0.10, CONF.splatRadius * 1.4);
        this.addPoint(this.vw * 0.66, this.vh * 0.38, 0.07, CONF.splatRadius * 1.2);
    }
    /** Release the simulation textures and framebuffers before a reallocation. */
    freeSimTargets() {
        const gl = this.gl;
        if (gl === null)
            return;
        for (const tex of [this.simTex.cur, this.simTex.prev, this.simTex.next]) {
            if (tex !== null)
                gl.deleteTexture(tex);
        }
        for (const fbo of [this.simFbo.cur, this.simFbo.prev, this.simFbo.next]) {
            if (fbo !== null)
                gl.deleteFramebuffer(fbo);
        }
        this.simTex = { cur: null, prev: null, next: null };
        this.simFbo = { cur: null, prev: null, next: null };
    }
    // -------------------------------------------------------------- simulation
    simX(cssX) {
        return cssX * this.dpr * CONF.simScale;
    }
    simY(cssY) {
        // GL bottom-left origin: flip cssY around the viewport height.
        return (this.vh - cssY) * this.dpr * CONF.simScale;
    }
    /** One point disturbance (a tap): a fine multi-ring pulse. */
    addPoint(cssX, cssY, amp, radius) {
        if (amp <= 0 || !Number.isFinite(amp))
            return;
        const x = this.simX(cssX);
        const y = this.simY(cssY);
        this.splats.push({ x0: x, y0: y, x1: x, y1: y, amp, r: radius ?? CONF.splatRadius, mode: 0 });
        this.commitSplat();
    }
    /**
     * One continuous wake segment: the disturbance spans the REAL path between
     * the previous and current pointer position, so the trail has no gaps no
     * matter how fast the pointer crossed it.
     */
    addWake(x0, y0, x1, y1, amp, radius) {
        if (amp <= 0 || !Number.isFinite(amp))
            return;
        if (x0 === x1 && y0 === y1)
            return;
        this.splats.push({
            x0: this.simX(x0), y0: this.simY(y0),
            x1: this.simX(x1), y1: this.simY(y1),
            amp, r: radius ?? CONF.trailRadius, mode: 1,
        });
        this.commitSplat();
    }
    commitSplat() {
        if (this.splats.length > CONF.splatQueueCap)
            this.splats.shift();
        this.lastActivity = performance.now();
    }
    /** Drain at most `splatBudgetPerFrame` disturbance passes per frame. */
    drawSplats() {
        const gl = this.requireGl();
        if (this.splats.length === 0)
            return;
        gl.disable(gl.DEPTH_TEST);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE);
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.simFbo.cur);
        gl.viewport(0, 0, this.SW, this.SH);
        const pr = this.requireProgram('splat');
        gl.useProgram(pr.p);
        gl.uniform2f(this.uni(pr, 'u_simSize'), this.SW, this.SH);
        gl.uniform1f(this.uni(pr, 'u_freq'), CONF.ringFreq);
        gl.bindVertexArray(this.quadVao);
        // Each splat is a fullscreen triangle in clip space, but its gaussian
        // support is local: scissor the draw to the splat's reach so the GPU
        // only evaluates affected simulation texels. The 3.5r cutoff leaves
        // tails below 0.2% of peak amplitude (no visible change).
        gl.enable(gl.SCISSOR_TEST);
        const budget = Math.min(this.splats.length, CONF.splatBudgetPerFrame);
        for (let i = 0; i < budget; i++) {
            const s = this.splats[i];
            if (s === undefined)
                break;
            const reach = s.r * 3.5;
            const sx = Math.max(0, Math.floor(Math.min(s.x0, s.x1) - reach));
            const sy = Math.max(0, Math.floor(Math.min(s.y0, s.y1) - reach));
            const ex = Math.min(this.SW, Math.ceil(Math.max(s.x0, s.x1) + reach));
            const ey = Math.min(this.SH, Math.ceil(Math.max(s.y0, s.y1) + reach));
            if (ex - sx <= 0 || ey - sy <= 0)
                continue;
            gl.scissor(sx, sy, ex - sx, ey - sy);
            gl.uniform2f(this.uni(pr, 'u_p0'), s.x0, s.y0);
            gl.uniform2f(this.uni(pr, 'u_p1'), s.x1, s.y1);
            gl.uniform1f(this.uni(pr, 'u_radius'), s.r);
            gl.uniform1f(this.uni(pr, 'u_amp'), s.amp);
            gl.uniform1f(this.uni(pr, 'u_mode'), s.mode);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
        }
        gl.disable(gl.SCISSOR_TEST);
        this.splats.splice(0, budget);
        gl.disable(gl.BLEND);
    }
    simStep() {
        const gl = this.requireGl();
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.simFbo.next);
        gl.viewport(0, 0, this.SW, this.SH);
        const pr = this.requireProgram('sim');
        gl.useProgram(pr.p);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.simTex.prev);
        // The render pass sets LINEAR for display; the physics pass must sample
        // the heightfield with NEAREST, otherwise every later step is blurred.
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        gl.uniform1i(this.uni(pr, 'u_prev'), 0);
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, this.simTex.cur);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        gl.uniform1i(this.uni(pr, 'u_cur'), 1);
        gl.uniform2f(this.uni(pr, 'u_texel'), 1 / this.SW, 1 / this.SH);
        gl.uniform1f(this.uni(pr, 'u_c2'), CONF.c2);
        gl.uniform1f(this.uni(pr, 'u_damp'), CONF.damp);
        gl.bindVertexArray(this.quadVao);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        const t = this.simTex.prev;
        this.simTex.prev = this.simTex.cur;
        this.simTex.cur = this.simTex.next;
        this.simTex.next = t;
        const f = this.simFbo.prev;
        this.simFbo.prev = this.simFbo.cur;
        this.simFbo.cur = this.simFbo.next;
        this.simFbo.next = f;
    }
    renderMain(t) {
        const gl = this.requireGl();
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, this.W, this.H);
        const pr = this.requireProgram('render');
        gl.useProgram(pr.p);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.simTex.cur);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.uniform1i(this.uni(pr, 'u_cur'), 0);
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, this.simTex.prev);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.uniform1i(this.uni(pr, 'u_prev'), 1);
        gl.uniform2f(this.uni(pr, 'u_res'), this.W, this.H);
        gl.uniform2f(this.uni(pr, 'u_simSize'), this.SW, this.SH);
        gl.uniform1f(this.uni(pr, 'u_t'), t);
        // GL bottom-left origin: flip the css top-left centers around the height.
        gl.uniform2f(this.uni(pr, 'u_cardC'), this.glowC.x * this.dpr, this.H - this.glowC.y * this.dpr);
        gl.uniform1f(this.uni(pr, 'u_cardR'), this.glowC.cardR * this.dpr);
        gl.uniform1f(this.uni(pr, 'u_glowSigma'), CONF.glowSigmaFrac * Math.min(this.W, this.H));
        gl.uniform1f(this.uni(pr, 'u_norm'), CONF.norm);
        gl.uniform1f(this.uni(pr, 'u_pointer'), this.pointer.inside ? 1 : 0);
        gl.uniform2f(this.uni(pr, 'u_pointerP'), this.pointer.x * this.dpr, this.H - this.pointer.y * this.dpr);
        gl.uniform1f(this.uni(pr, 'u_gain'), this.currentGain());
        gl.bindVertexArray(this.quadVao);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    /** Brightness slider value -> shader gain (10 is the design baseline). */
    currentGain() {
        const value = this.phase === 'active' ? this.activeBrightness : this.heroBrightness;
        return value / BRIGHTNESS_GAIN_DIVISOR;
    }
    drawVeil() {
        const vctx = this.vctx;
        const canvas = this.canvas;
        if (vctx === null || canvas === null)
            return;
        // Always clear: a stale veil above the messages would hide them.
        vctx.clearRect(0, 0, this.W, this.H);
        if (this.phase !== 'active' || this.seatRect === null)
            return;
        // Copy only the composer band instead of the full canvas; the rest of the
        // veil stays transparent and the gradient below is the visible region.
        const l = Math.max(0, (this.seatRect.left - 1) * this.dpr);
        const top = Math.max(0, (this.seatRect.top - 1) * this.dpr);
        const width = Math.min(this.W - l, (this.seatRect.right - this.seatRect.left + 2) * this.dpr);
        const height = this.H - top;
        if (width <= 0 || height <= 0)
            return;
        vctx.drawImage(canvas, l, top, width, height, l, top, width, height);
        vctx.globalCompositeOperation = 'destination-in';
        const fade = CONF.seatFadePx * this.dpr;
        const g = vctx.createLinearGradient(0, top, 0, top + fade);
        g.addColorStop(0, 'rgba(0,0,0,0)');
        g.addColorStop(1, 'rgba(0,0,0,1)');
        vctx.fillStyle = g;
        vctx.fillRect(l, top, width, height);
        vctx.globalCompositeOperation = 'source-over';
    }
    /** Keep a transient app node reference fresh without a querySelector per measure. */
    rebindNode(key, selector) {
        const els = this.els;
        if (els === null)
            return null;
        const cached = els[key];
        if (cached.isConnected)
            return cached;
        const next = document.querySelector(selector);
        if (next !== null)
            els[key] = next;
        return next;
    }
    measure(elapsedMs) {
        if (this.els === null)
            return;
        // Session and phase changes replace the composer card, seat and scroll
        // nodes (React remounts them). The cached references become detached and
        // report zero rects; easing the glow toward those zeros is what slowly
        // darkens the water during a conversation. Rebind the transient nodes on
        // every frame and only re-run the expensive full-frame scan when a stable
        // node really went away.
        if (!this.els.frame.isConnected || !this.els.root.isConnected ||
            !this.els.root.hasAttribute('data-phase')) {
            const next = this.locate();
            if (next === null) {
                this.seatRect = null;
                return;
            }
            this.els = next;
        }
        const card = this.rebindNode('card', '[data-composer-card]');
        const seat = this.rebindNode('seat', '[data-composer-seat]');
        const scroll = this.rebindNode('scroll', '[data-conversation-scroll]');
        if (card === null || seat === null || scroll === null)
            return;
        this.workLeft = this.els.frame.firstElementChild?.getBoundingClientRect().right ?? 0;
        const previousPhase = this.phase;
        this.phase = this.els.root.getAttribute('data-phase') ?? 'hero';
        if (this.phase !== previousPhase)
            this.publishSidebarTint();
        const rect = card.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) {
            this.seatRect = null;
            return;
        }
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const cr = 0.5 * Math.sqrt(rect.width * rect.width + rect.height * rect.height);
        if (!this.glowC.init) {
            this.glowC = { x: cx, y: cy, cardR: cr, init: true };
        }
        // Time-constant smoothing keeps the same motion at the throttled
        // measurement rate (12.5Hz) as the old per-frame 0.086 step at ~60fps.
        const k = 1 - Math.exp(-Math.max(16, elapsedMs) / CONF.glowTauMs);
        this.glowC.x += (cx - this.glowC.x) * k;
        this.glowC.y += (cy - this.glowC.y) * k;
        this.glowC.cardR += (cr - this.glowC.cardR) * k;
        this.seatRect = this.phase === 'active' && seat.offsetParent !== null
            ? seat.getBoundingClientRect()
            : null;
    }
    // ---------------------------------------------------------------- pointer
    /** Whether the settings dialog is currently mounted (blocks all wakes). */
    isSettingsOpen() {
        return document.querySelector('[role="dialog"][aria-modal="true"]:not([aria-label])') !== null;
    }
    /** Whether the event belongs to a floating or composing UI surface. */
    isUiInteractive(target) {
        if (!(target instanceof Element))
            return false;
        return target.closest('[data-composer-card], [role="dialog"][aria-modal="true"], [role="menu"], [role="listbox"]') !== null;
    }
    onPointerMove(e) {
        const now = performance.now();
        if (this.isSettingsOpen() || this.isUiInteractive(e.target)) {
            this.pointer.inside = false;
            this.pointer.lastStamp = 0;
            return;
        }
        this.pointer.inside = e.clientX >= this.workLeft + 8 && e.clientX < this.vw - 2;
        if (!this.pointer.inside) {
            this.pointer.lastStamp = 0;
            return;
        }
        // First sample after enter/leave: record position, no velocity yet.
        if (this.pointer.lastStamp === 0) {
            this.pointer.lastStamp = e.timeStamp || 0;
            this.pointer.lastX = e.clientX;
            this.pointer.lastY = e.clientY;
            this.pointer.x = e.clientX;
            this.pointer.y = e.clientY;
            return;
        }
        const dx = e.clientX - this.pointer.lastX;
        const dy = e.clientY - this.pointer.lastY;
        const dt = Math.max(8, (e.timeStamp - this.pointer.lastStamp) || 16);
        const speed = Math.sqrt(dx * dx + dy * dy) / (dt / 1000);
        this.pointer.lastStamp = e.timeStamp || 0;
        this.pointer.x = e.clientX;
        this.pointer.y = e.clientY;
        this.pointer.lastMove = now;
        // Continuous line-source wake: one capsule per event spanning the REAL
        // path segment (previous -> current position). Amplitude scales
        // continuously with speed; there are no discrete trigger points, so a
        // fast sweep leaves one unbroken trail that the wave equation folds
        // into a V-shaped Mach wake behind the pointer.
        const amp = Math.min(CONF.trailAmpMax, Math.max(CONF.trailAmpMin, speed * CONF.trailAmpPerSpeed));
        this.addWake(this.pointer.lastX, this.pointer.lastY, e.clientX, e.clientY, amp);
        this.pointer.lastX = e.clientX;
        this.pointer.lastY = e.clientY;
    }
    onPointerDown(e) {
        if (this.isSettingsOpen() || this.isUiInteractive(e.target) || e.clientX < this.workLeft + 8)
            return;
        if (!this.pointer.inside)
            return;
        this.addPoint(e.clientX, e.clientY, CONF.clickAmp, CONF.splatRadius * 1.2);
    }
    onPointerLeave() {
        this.pointer.inside = false;
        this.pointer.lastMove = performance.now();
        this.pointer.lastStamp = 0; // next entry re-samples instead of spiking
    }
    onWheel(e) {
        if (!this.running || this.els === null)
            return;
        if (this.isSettingsOpen() || this.isUiInteractive(e.target))
            return;
        const target = e.target;
        if (!(target instanceof Element))
            return;
        // Wheels outside the conversation (workspace list, details panels) yield
        // the GPU for the native scroll: keep the full-rate water away while the
        // user is reading a scrolling UI, then restore it shortly after the last
        // event. The conversation scroll path keeps its wake behavior.
        if (target.closest('[data-conversation-scroll]') === null) {
            this.uiScrollUntil = performance.now() + CONF.uiScrollYieldMs;
            return;
        }
        if (e.clientX < this.workLeft + 8 || !e.deltaY)
            return;
        // Rebind nodes that a session/phase transition may have remounted between
        // two animation frames; stale references report zero rects.
        const scrollEl = this.rebindNode('scroll', '[data-conversation-scroll]');
        const cardEl = this.rebindNode('card', '[data-composer-card]');
        if (scrollEl === null || cardEl === null)
            return;
        // wake: one continuous capsule along the scroll path (the pointer slides
        // over the water while the text moves)
        const scroll = scrollEl.getBoundingClientRect();
        const amp = Math.min(0.35, CONF.wheelAmpMin + Math.abs(e.deltaY) * CONF.wheelAmpPerPx);
        const y0 = Math.min(Math.max(e.clientY, scroll.top + 10), scroll.bottom - 10);
        const y1 = Math.min(Math.max(e.clientY + e.deltaY, scroll.top + 10), scroll.bottom - 10);
        this.addWake(e.clientX, y0, e.clientX, y1, amp);
        // input-card edge stir: scrolling text slides under the card
        const card = cardEl.getBoundingClientRect();
        if (card.width <= 0 || card.height <= 0)
            return;
        const ca = Math.min(0.2, CONF.cardStirAmpMin + Math.abs(e.deltaY) * CONF.cardStirPerPx);
        this.addPoint(card.left + card.width * 0.25, card.top - 2, ca);
        this.addPoint(card.left + card.width * 0.5, card.top - 4, ca);
        this.addPoint(card.left + card.width * 0.75, card.top - 2, ca);
    }
    /** Cheap deterministic pseudo-random in [0,1), keyed by wall time and salt. */
    windRandom(t, salt) {
        const x = Math.sin(t * 12.9898 + salt * 78.233 + this.windSeed) * 43758.5453;
        return x - Math.floor(x);
    }
    /** Spawn one short-lived gust on the upwind edge at a random cross position. */
    spawnWindGust(t) {
        const w = this.vw;
        const h = this.vh;
        const r0 = this.windRandom(t, 1);
        const r1 = this.windRandom(t, 2);
        const r2 = this.windRandom(t, 3);
        const r3 = this.windRandom(t, 4);
        const r4 = this.windRandom(t, 5);
        const r5 = this.windRandom(t, 6);
        const heading = this.windDirection + (r0 - 0.5) * 24;
        const speed = (CONF.windBasePxPerSec + this.windSpeed * CONF.windPxPerMps) * (0.75 + 0.5 * r1);
        const rad = heading * Math.PI / 180;
        const ux = Math.sin(rad);
        const uy = -Math.cos(rad);
        // Fetch-aware placement INSIDE the viewport. The along-wind coordinate is
        // biased toward the upwind side (pow 1.6) but spans the full fetch, so a
        // west/east wind seeds wave fronts across the whole width instead of only
        // at the boundary and decaying before it crosses. The cross-wind
        // coordinate is uniform, and every front gets an 8px interior margin.
        const along = 0.06 + 0.88 * Math.pow(r2, 1.6);
        const cross = 8 + (w - 16) * r3;
        const span = h - 16;
        let x;
        let y;
        if (Math.abs(ux) > Math.abs(uy)) {
            x = ux >= 0 ? 8 + (w - 16) * along : w - 8 - (w - 16) * along;
            y = 8 + span * r3;
        }
        else {
            y = uy <= 0 ? 8 + span * along : h - 8 - span * along;
            x = cross;
        }
        this.windGusts.push({
            x,
            y,
            heading,
            speed,
            amp: Math.min(CONF.windAmpMax, (CONF.windAmpMin + this.windSpeed * CONF.windAmpPerMps) * (0.55 + 0.65 * r3)),
            r: 4 + 6 * r4,
            age: 0,
            life: 1.4 + 2.8 * r5,
            phase: this.windRandom(t, 7) * Math.PI * 2,
        });
        if (this.windGusts.length > this.windMaxFronts)
            this.windGusts.shift();
    }
    /**
     * Wind-driven wave generation. Short-lived gust fronts spawn at random
     * positions INSIDE the viewport, biased upwind but spanning the full fetch,
     * so east/west winds keep seeding waves across the whole width instead of
     * decaying before the far edge. Each gust has its own jittered heading,
     * speed, radius, lifetime, and sway phase; overlapping gusts plus occasional
     * micro-pulses make the forcing aperiodic, so no pattern settles into a
     * visible loop.
     * @param dt - fixed wind step in seconds (1/30).
     * @param t - elapsed wall time in seconds.
     */
    stepWind(dt, t) {
        if (!this.windEnabled || this.windSpeed <= 0) {
            this.windGusts.length = 0;
            this.windSpawnAt = 0;
            return;
        }
        const w = this.vw;
        const h = this.vh;
        // Poisson-like spawn cadence: stronger wind spawns more frequently, and
        // several overlapping in-viewport fronts replace one long fetch run.
        if (this.windSpawnAt === 0 || t >= this.windSpawnAt) {
            this.spawnWindGust(t);
            const baseInterval = Math.max(0.7, 2.2 - this.windSpeed * 0.12);
            this.windSpawnAt = t + baseInterval * (0.6 + 0.8 * this.windRandom(t, 8));
        }
        // Ambient micro-pulses keep low wind visible and fill gaps between gusts.
        const microProbability = (0.10 + 0.5 * this.windSpeed / WIND_SPEED_MAX) * dt * 30;
        if (this.windRandom(t, 9) < microProbability) {
            const amp = 0.012 + this.windSpeed * 0.004;
            this.addPoint(this.windRandom(t, 10) * w, this.windRandom(t, 11) * h, amp, 4 + 8 * this.windRandom(t, 12));
        }
        for (let i = this.windGusts.length - 1; i >= 0; i--) {
            const gust = this.windGusts[i];
            if (gust === undefined)
                continue;
            gust.age += dt;
            if (gust.age >= gust.life) {
                this.windGusts.splice(i, 1);
                continue;
            }
            const heading = gust.heading +
                Math.sin(t * 0.70 + gust.phase) * CONF.windDirSwayDeg +
                Math.sin(t * 1.90 + gust.phase * 1.7) * CONF.windDirJitterDeg;
            const speedFactor = 1 +
                Math.sin(t * 0.45 + gust.phase) * CONF.windSpeedSway +
                Math.sin(t * 2.30 + gust.phase * 0.6) * CONF.windSpeedJitter;
            const pxPerSecond = Math.max(8, gust.speed * speedFactor);
            const rad = heading * Math.PI / 180;
            const nx = gust.x + Math.sin(rad) * pxPerSecond * dt;
            const ny = gust.y - Math.cos(rad) * pxPerSecond * dt;
            if (nx < -90 || nx > w + 90 || ny < -90 || ny > h + 90) {
                this.windGusts.splice(i, 1);
                continue;
            }
            const envelope = Math.sin(Math.PI * Math.min(1, gust.age / gust.life));
            const amp = gust.amp * (0.25 + 0.75 * envelope);
            this.addWake(gust.x, gust.y, nx, ny, amp, gust.r);
            gust.x = nx;
            gust.y = ny;
            this.lastActivity = performance.now();
        }
    }
    // ------------------------------------------------------------------- loop
    tick = (now) => {
        this.rafId = requestAnimationFrame(this.tick);
        if (document.hidden) {
            // Visibility loss invalidates the frame clock and render debt.
            this.lastFrameT = 0;
            this.renderAcc = 0;
            return;
        }
        const dtRaw = Math.min(0.1, (now - this.lastNow) / 1000);
        this.lastNow = now;
        let frameMs = CONF.renderInterval;
        if (this.lastFrameT === 0) {
            this.lastFrameT = now;
        }
        else {
            frameMs = Math.min(100, now - this.lastFrameT);
            this.lastFrameT = now;
        }
        // Layout reads (getBoundingClientRect for the card, seat and work column)
        // run on a budget instead of every frame; phase changes bypass the budget
        // so the glow and veil switch immediately. The smoothing constant is
        // time-based, so the glow moves at the same speed as the old per-frame
        // reads.
        let phaseChanged = false;
        if (this.els !== null) {
            const nextPhase = this.els.root.getAttribute('data-phase') ?? 'hero';
            phaseChanged = nextPhase !== this.phase;
            if (phaseChanged || now - this.lastMeasureT >= CONF.measureIntervalMs) {
                this.settingsOpen = this.isSettingsOpen();
                this.measure(Math.max(CONF.measureIntervalMs, now - this.lastMeasureT));
                this.lastMeasureT = now;
            }
        }
        // The settings dialog suspends the whole water pipeline: its mask and
        // panel cover the surface, and skipping simulation plus rendering there
        // keeps settings wheel scrolling free of GPU contention. A resumed
        // engine re-arms the activity window and renders on the very next frame.
        const suspended = this.settingsOpen;
        if (suspended !== this.lastSuspended) {
            this.lastSuspended = suspended;
            this.renderAcc = suspended ? 0 : 1;
            if (!suspended)
                this.lastActivity = now;
        }
        const calm = now - this.lastActivity > this.stallMs;
        if (!suspended) {
            this.drawSplats();
            // Wind advances on its own fixed 30Hz budget (not display rate), so the
            // extra splat draw stays bounded and a 120/144Hz screen never doubles
            // the wind cost. Wake segments use the fixed step, so there are no gaps.
            this.windAcc += dtRaw;
            while (this.windAcc >= CONF.windStepDt) {
                this.stepWind(CONF.windStepDt, now / 1000);
                this.windAcc -= CONF.windStepDt;
            }
            // Fixed-timestep physics: identical wave speed and decay on every
            // display refresh rate. Steps stop once the configured calm time has
            // passed; the 不停滞 detent keeps stepping indefinitely.
            this.acc += dtRaw;
            let steps = 0;
            while (this.acc >= CONF.stepDt && steps < 4) {
                if (!calm)
                    this.simStep();
                this.acc -= CONF.stepDt;
                steps++;
            }
            if (steps === 4)
                this.acc = 0;
        }
        else {
            this.windAcc = 0;
            this.acc = 0;
        }
        // Fractional render scheduler: each display frame adds its duration over
        // the target interval and a render fires whenever the debt crosses one,
        // so capable displays average ~90fps at full rate and ~15fps at the calm
        // rate while 60Hz displays simply render every frame. A non-water wheel
        // scroll (workspace/details) temporarily yields to the native scroll at
        // the idle interval. Physics and wind keep their fixed timesteps, so a
        // higher render rate never speeds the simulation up.
        const pointerRecent = now - this.pointer.lastMove < CONF.pointerRenderWindow * 1000;
        const uiScrolling = now < this.uiScrollUntil;
        const wantFull = !suspended && !uiScrolling && (!calm || pointerRecent);
        if (suspended) {
            this.renderAcc = 0;
        }
        else {
            const interval = wantFull ? CONF.renderInterval : CONF.idleRenderInterval;
            this.renderAcc += frameMs / interval;
            if (phaseChanged)
                this.renderAcc = 1;
            if (this.renderAcc >= 1) {
                this.renderAcc = frameMs >= interval ? 0 : this.renderAcc - 1;
                const veilDue = phaseChanged || now - this.lastVeilT >= CONF.veilIntervalMs;
                try {
                    this.renderMain(now / 1000);
                    if (veilDue) {
                        this.drawVeil();
                        this.lastVeilT = now;
                    }
                }
                catch (err) {
                    this.failed = true;
                    this.running = false;
                    this.teardown();
                    console.warn('[ui-deep-sea] engine stopped:', err instanceof Error ? err.message : err);
                }
            }
        }
    };
}
//# sourceMappingURL=engine.js.map