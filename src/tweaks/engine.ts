import { config } from '../config'
import { markLayoutDirty } from '../state/store'
import { bumpTweaks } from '../state/tweaks'
import { CONTROLS, isCss, type Control, type Value } from './schema'

/**
 * What the tweak panel does to the page: a setting in src/config.ts is changed in place (the scene reads
 * them every frame, and the parts that read them while rendering render again, see src/state/tweaks); a CSS
 * knob is set on the root element. What has changed is kept in localStorage and put back as the page loads,
 * and comes out as JSON shaped like config.ts (its CSS knobs under "css"), to paste back in.
 */

type Json = Record<string, Record<string, Value>>
const STORE = 'av-portfolio:tweaks'

/** src/config.ts as written (taken before anything has changed it: see boot) */
const DEFAULTS = structuredClone(config) as unknown as Json
const live = config as unknown as Json
/** the CSS knobs that are set (unset, each is the stylesheet's own value) */
const css = new Map<string, number>()
const root = document.documentElement
const BY_KEY = new Map(CONTROLS.map((c) => [c.key, c] as const))

const split = (key: string) => key.split('.') as [string, string]
const same = (a: Value, b: Value) => (typeof a === 'number' && typeof b === 'number' ? Math.abs(a - b) < 1e-9 : a === b)
/** (no float noise: 0.30000000000000004 is 0.3) */
const tidy = (v: Value) => (typeof v === 'number' ? +v.toFixed(6) : v)

export function base(c: Control): Value {
  if (isCss(c)) return c.base
  const [s, k] = split(c.key)
  return DEFAULTS[s][k]
}

export function value(c: Control): Value {
  if (isCss(c)) return css.get(c.key) ?? c.base
  const [s, k] = split(c.key)
  return live[s][k]
}

export const changed = (c: Control) => (isCss(c) ? css.has(c.key) : !same(value(c), base(c)))
/** a CSS knob the stylesheet works out itself, while it is unset */
export const isAuto = (c: Control) => isCss(c) && !!c.auto && !css.has(c.key)
export const changedCount = (list: Control[] = CONTROLS) => list.reduce((n, c) => n + (changed(c) ? 1 : 0), 0)

function write(c: Control, v: Value) {
  const isBase = same(v, base(c))
  if (isCss(c)) {
    if (isBase) {
      css.delete(c.key)
      root.style.removeProperty(c.key)
    } else {
      css.set(c.key, v as number)
      root.style.setProperty(c.key, `${tidy(v)}${c.unit ?? ''}`)
    }
  } else {
    const [s, k] = split(c.key)
    live[s][k] = v
  }
  c.effect?.(v, isBase)
}

let saving = 0
function commit() {
  // the parts that read settings while rendering render again; anchors are measured again (a knob may
  // move the cube's spot); and it is all kept for the next load
  bumpTweaks()
  markLayoutDirty(30)
  window.clearTimeout(saving)
  saving = window.setTimeout(save, 250)
}

export function set(c: Control, v: Value) {
  write(c, v)
  commit()
}

export const reset = (c: Control) => set(c, base(c))

export function resetAll(list: Control[] = CONTROLS) {
  for (const c of list) if (changed(c)) write(c, base(c))
  commit()
}

/** as JSON shaped like config.ts: what has changed, or everything */
export function toJSON(all = false): Json {
  const out: Json = {}
  for (const c of CONTROLS) {
    if (!(all ? !isAuto(c) : changed(c))) continue
    if (isCss(c)) (out.css ??= {})[c.key] = `${tidy(value(c))}${c.unit ?? ''}`
    else {
      const [s, k] = split(c.key)
      ;(out[s] ??= {})[k] = tidy(value(c))
    }
  }
  return out
}

export const toText = (all = false) => JSON.stringify(toJSON(all), null, 2)

/** a value from JSON as the control takes it (undefined: it doesn't fit) */
function coerce(c: Control, raw: unknown): Value | undefined {
  if (c.kind === 'range') {
    const n = typeof raw === 'number' ? raw : typeof raw === 'string' ? parseFloat(raw) : Number.NaN
    return Number.isFinite(n) ? n : undefined
  }
  if (c.kind === 'color') {
    if (typeof raw !== 'string') return undefined
    const hex = raw.trim().toLowerCase()
    if (/^#[0-9a-f]{6}$/.test(hex)) return hex
    if (/^#[0-9a-f]{3}$/.test(hex)) return `#${[...hex.slice(1)].map((h) => h + h).join('')}`
    return undefined
  }
  if (c.kind === 'toggle') return typeof raw === 'boolean' ? raw : raw === 'true' ? true : raw === 'false' ? false : undefined
  return c.options.find((o) => String(o) === String(raw))
}

/** sets what the JSON has (everything else stays as it is); returns how many it set, and what it couldn't */
export function fromJSON(data: unknown) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('That isn’t a JSON object.')
  let applied = 0
  const skipped: string[] = []
  for (const [section, entries] of Object.entries(data as Record<string, unknown>)) {
    if (!entries || typeof entries !== 'object' || Array.isArray(entries)) {
      skipped.push(section)
      continue
    }
    for (const [k, raw] of Object.entries(entries as Record<string, unknown>)) {
      const key = section === 'css' ? k : `${section}.${k}`
      const c = BY_KEY.get(key as Control['key'])
      const v = c ? coerce(c, raw) : undefined
      if (c && v !== undefined) {
        write(c, v)
        applied++
      } else skipped.push(key)
    }
  }
  commit()
  return { applied, skipped }
}

function save() {
  try {
    const changes = toJSON()
    if (Object.keys(changes).length) localStorage.setItem(STORE, JSON.stringify(changes))
    else localStorage.removeItem(STORE)
  } catch {
    // (private mode, or full: the changes just don't outlive the page)
  }
}

/** puts back what was changed last time (before the app renders, so it starts that way) */
export function applySaved() {
  let saved: unknown = null
  try {
    saved = JSON.parse(localStorage.getItem(STORE) ?? 'null')
  } catch {
    saved = null
  }
  if (saved) {
    try {
      const { skipped } = fromJSON(saved)
      if (skipped.length) console.info('[tweaks] saved settings no longer in the panel:', skipped.join(', '))
    } catch {
      // (not ours)
    }
  }
  // (a setting in config.ts the panel doesn't show yet: worth knowing)
  const shown = new Set(CONTROLS.map((c) => c.key as string))
  const missing = Object.entries(DEFAULTS).flatMap(([s, entries]) =>
    Object.keys(entries)
      .map((k) => `${s}.${k}`)
      .filter((key) => !shown.has(key)),
  )
  if (missing.length) console.info('[tweaks] settings in config.ts without a control:', missing.join(', '))
}
