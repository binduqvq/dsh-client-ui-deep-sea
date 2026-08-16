/**
 * Deep-sea theme stylesheet, injected as one plugin-owned <style> tag while
 * the plugin is applied. The `--dsw-alias-bg-base: transparent` override that
 * lets the water show through is NOT here — it rides the registered theme's
 * token layer (applied by ui-layout's presenter only while `deep-sea` is the
 * active theme), so plain dark restores untouched when the user switches back.
 */

/** The fallback ink-wash gradient, gated on the plugin's html class. */
export const DEEP_SEA_CSS = `
html.dsh-deep-sea {
  background:
    radial-gradient(120% 85% at 50% 14%, rgba(14, 30, 52, 0.30) 0%, rgba(3, 8, 18, 0) 62%),
    linear-gradient(180deg, #05090f 0%, #04070d 40%, #02040a 100%);
  background-attachment: fixed;
}

/* Composer caret: pure white for contrast, and one pixel of shared line-height
 * makes it sit slightly taller. The textarea, mirror and backdrop must change
 * together or the glyph/caret layers drift apart. */
html.dsh-deep-sea [data-composer-card] textarea {
  caret-color: #ffffff;
}

html.dsh-deep-sea [data-composer-card] textarea,
html.dsh-deep-sea [data-composer-card] [data-input-mirror],
html.dsh-deep-sea [data-composer-card] [data-input-backdrop] {
  line-height: 25px;
}

/* Sidebar selection: an extremely deep blue owned by the plugin. The engine
 * publishes --dsh-deep-sea-select-rgb from the current phase brightness; the
 * registered alpha animates a slow breathing cycle without touching the row
 * text. Chromium WebView2 supports @property, and unsupported browsers keep
 * the static fallback color. */
@property --dsh-deep-sea-select-alpha {
  syntax: '<number>';
  inherits: true;
  initial-value: 0.88;
}

html.dsh-deep-sea [role='treeitem'][aria-selected='true'] {
  background: rgb(var(--dsh-deep-sea-select-rgb, 6 14 48) / var(--dsh-deep-sea-select-alpha, 0.88));
  animation: dsh-deep-sea-select-breathe 5.5s ease-in-out infinite;
}

@keyframes dsh-deep-sea-select-breathe {
  0%, 100% { --dsh-deep-sea-select-alpha: 0.80; }
  50% { --dsh-deep-sea-select-alpha: 1; }
}

/* Hover-revealed workspace row icons (ellipsis, new session) are tertiary
 * grey in the stock palette; re-tint the resting glyphs toward blue. Their
 * hover state keeps the label-primary color because the class-based hover
 * rule has higher specificity than this selector. */
html.dsh-deep-sea [role='treeitem'] button {
  color: rgb(146, 166, 198);
}

/* Settings shell: the panel is the modal dialog without an aria-label (other
 * dialogs pass a label through the Modal primitive), so this rule tints only
 * the settings surface, matching the sidebar's deep gray-black sea. */
html.dsh-deep-sea [role='dialog'][aria-modal='true']:not([aria-label]) {
  background: #08121C;
}

/* Sidebar hover preview cards (workspace path + created time, session
 * description + idle/status lines): ui-primitives pins the card surface to
 * #2C2C2E and ui-workspace pins the caption greys, so re-tint both toward the
 * palette's blue-grays. The selectors key on the CSS-module class-name
 * pattern; if the bundler renames the pattern the card only falls back to its
 * stock colors. */
html.dsh-deep-sea div[class*='_card']:has(> div[class*='_hoverContent']) {
  background: rgb(48, 56, 72);
}

html.dsh-deep-sea div[class*='_hoverPath'],
html.dsh-deep-sea div[class*='_hoverTime'] {
  color: rgb(200, 211, 230);
}

html.dsh-deep-sea div[class*='_hoverStatus'] {
  color: rgb(160, 176, 202);
}

/* Composer-seat fade mask (engine OFF / reduced motion): the transcript
 * fades into the ink base as it scrolls under the input card. */
html.dsh-deep-sea [data-phase='active'] [data-composer-seat] {
  background:
    linear-gradient(180deg, rgba(3, 7, 14, 0) 0px, #030710 36px) !important;
}

/* Engine ON: the mirrored water veil replaces the mask. */
html.dsh-water [data-composer-seat] {
  background: transparent !important;
}
`
