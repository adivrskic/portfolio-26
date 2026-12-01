import { memo, useCallback, useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { config } from '../config'
import { useUI } from '../state/store'
import { useTweaks, useTweakVersion } from '../state/tweaks'
import * as engine from './engine'
import { isCss, TABS, type Action, type Control, type CssRange, type Group, type Range, type Value } from './schema'

/**
 * The tweak panel (local development only): every setting of the page's effects, tab by tab, changing
 * them live. Copy JSON copies what has changed, shaped like src/config.ts, to paste back. ` (backquote)
 * opens and closes it; on a phone it is a sheet that drags taller or shorter by its grip.
 */

type Prefs = { open: boolean; tab: string; dock: 'left' | 'right'; notes: boolean; sheet: number }
const PREFS = 'av-portfolio:tweaks-panel'
const START: Prefs = { open: true, tab: 'cube', dock: 'right', notes: true, sheet: 0.5 }

function loadPrefs(): Prefs {
  try {
    return { ...START, ...JSON.parse(localStorage.getItem(PREFS) ?? '{}') }
  } catch {
    return START
  }
}

function usePrefs() {
  const [prefs, setPrefs] = useState(loadPrefs)
  const update = useCallback(
    (patch: Partial<Prefs>) =>
      setPrefs((p) => {
        const next = { ...p, ...patch }
        try {
          localStorage.setItem(PREFS, JSON.stringify(next))
        } catch {
          // (kept for this page only)
        }
        return next
      }),
    [],
  )
  return [prefs, update] as const
}

function useToast() {
  const [message, setMessage] = useState<string | null>(null)
  const timer = useRef(0)
  const say = useCallback((m: string) => {
    setMessage(m)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setMessage(null), 2800)
  }, [])
  return [message, say] as const
}

/** to the clipboard (over the network, on a phone, the page isn't a secure context: the old way) */
async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    const was = document.activeElement as HTMLElement | null
    const area = document.createElement('textarea')
    area.value = text
    area.setAttribute('readonly', '')
    area.style.cssText = 'position:fixed;top:0;left:0;opacity:0'
    document.body.appendChild(area)
    area.select()
    let ok = false
    try {
      ok = document.execCommand('copy')
    } catch {
      ok = false
    }
    area.remove()
    was?.focus?.()
    return ok
  }
}

const decimals = (step: number) => {
  const s = String(step)
  const dot = s.indexOf('.')
  return dot < 0 ? 0 : s.length - dot - 1
}
const fmt = (v: number, step: number) => v.toFixed(Math.min(4, decimals(step)))
const snap = (v: number, step: number) => +(Math.round(v / step) * step).toFixed(decimals(step))
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
const NUMBER = /^-?(\d+\.?\d*|\.\d+)$/

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`

const matches = (c: Control, q: string) =>
  c.label.toLowerCase().includes(q) || c.key.toLowerCase().includes(q) || (c.note ?? '').toLowerCase().includes(q)

export function TweakPanel() {
  // (any setting changing, from here or from JSON, renders the panel again with the new values)
  useTweakVersion()
  const [prefs, setPrefs] = usePrefs()
  const [query, setQuery] = useState('')
  const [view, setView] = useState<'controls' | 'json'>('controls')
  const [menu, setMenu] = useState(false)
  const [sheet, setSheet] = useState(prefs.sheet)
  const [toast, say] = useToast()
  const open = useRef(prefs.open)
  open.current = prefs.open
  // the phone's sheet: drag the grip for a taller or shorter one, tap it to switch between the two
  const grip = useRef<{ y: number; from: number; moved: boolean } | null>(null)
  const panel = useRef<HTMLElement>(null)

  // ` opens and closes it, anywhere but in a field (inside the panel too: see onKeyDown)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Backquote' || e.metaKey || e.ctrlKey || e.altKey) return
      if ((e.target as Element | null)?.closest?.('input, textarea, select, [contenteditable]')) return
      e.preventDefault()
      setPrefs({ open: !open.current })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [setPrefs])

  // closed, nothing is held any more: the cube goes back to what the page has it doing
  useEffect(() => {
    if (!prefs.open) useTweaks.setState({ preview: { open: false } })
  }, [prefs.open])

  const count = engine.changedCount()

  if (!prefs.open) {
    return (
      <button type="button" className="tw-fab" onClick={() => setPrefs({ open: true })} aria-label="Open the tweak panel" title="Tweaks ( ` )">
        <IconSliders />
        <span>Tweaks</span>
        {count > 0 && <span className="tw-badge">{count}</span>}
      </button>
    )
  }

  const copy = async () => {
    if (!count) return say('Nothing has changed yet')
    const ok = await copyText(engine.toText())
    say(ok ? `Copied ${plural(count, 'change')} as JSON` : 'Couldn’t copy: open the JSON to copy it by hand')
  }

  const q = query.trim().toLowerCase()
  const tab = TABS.find((t) => t.id === prefs.tab) ?? TABS[0]
  const sections = q
    ? TABS.flatMap((t) =>
        t.groups.map((g) => ({ group: { ...g, controls: g.controls.filter((c) => matches(c, q)) }, crumb: t.title })),
      ).filter((s) => s.group.controls.length)
    : tab.groups.map((g) => ({ group: g, crumb: undefined }))

  return (
    <aside
      ref={panel}
      className="tw-panel"
      aria-label="Tweaks"
      tabIndex={-1}
      data-dock={prefs.dock}
      style={{ '--tw-sheet': sheet } as CSSProperties}
      onKeyDown={(e) => {
        const field = (e.target as Element).closest('input, textarea, select')
        if (e.key === 'Escape') {
          // (out of a field, the panel keeps the focus: a second Esc closes it)
          if (menu) setMenu(false)
          else if (field) panel.current?.focus()
          else if (view === 'json') setView('controls')
          else setPrefs({ open: false })
        } else if (e.code === 'Backquote' && !field && !e.metaKey && !e.ctrlKey && !e.altKey) {
          e.preventDefault()
          setPrefs({ open: false })
        }
      }}
    >
      <div
        className="tw-grip"
        aria-hidden="true"
        onPointerDown={(e) => {
          grip.current = { y: e.clientY, from: sheet, moved: false }
          e.currentTarget.setPointerCapture(e.pointerId)
        }}
        onPointerMove={(e) => {
          const g = grip.current
          if (!g) return
          const dy = (g.y - e.clientY) / window.innerHeight
          if (Math.abs(dy) > 0.01) g.moved = true
          setSheet(clamp(g.from + dy, 0.22, 0.92))
        }}
        onPointerUp={() => {
          const g = grip.current
          grip.current = null
          if (!g) return
          const next = g.moved ? sheet : sheet < 0.7 ? 0.88 : 0.5
          setSheet(next)
          setPrefs({ sheet: next })
        }}
      />

      <header className="tw-head">
        <IconSliders />
        <h2 className="tw-title">Tweaks</h2>
        <span className="tw-count" aria-live="polite">
          {count ? `${count} changed` : 'defaults'}
        </span>
        <button type="button" className="tw-btn tw-btn--dark" onClick={copy} disabled={!count} title="Copy what has changed, as JSON">
          <IconCopy />
          Copy JSON
        </button>
        <button
          type="button"
          className="tw-icon"
          aria-label="More"
          aria-expanded={menu}
          aria-haspopup="menu"
          onClick={() => setMenu(!menu)}
        >
          <IconMore />
        </button>
        <button type="button" className="tw-icon" aria-label="Close the tweak panel" title="Close ( ` )" onClick={() => setPrefs({ open: false })}>
          <IconClose />
        </button>
        {menu && (
          <Menu
            count={count}
            prefs={prefs}
            onClose={() => setMenu(false)}
            onPrefs={setPrefs}
            onJson={() => setView('json')}
            onCopyAll={async () => say((await copyText(engine.toText(true))) ? 'Copied every value as JSON' : 'Couldn’t copy')}
            onResetAll={() => {
              engine.resetAll()
              say('Everything is back to config.ts')
            }}
          />
        )}
      </header>

      {view === 'json' ? (
        <JsonView onBack={() => setView('controls')} say={say} />
      ) : (
        <>
          <div className="tw-search">
            <IconSearch />
            <input
              type="search"
              placeholder="Search settings"
              aria-label="Search settings"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          {!q && (
            <div className="tw-tabs" role="tablist" aria-label="Effects">
              {TABS.map((t) => {
                const n = engine.changedCount(t.groups.flatMap((g) => g.controls))
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    className="tw-tab"
                    aria-selected={t.id === tab.id}
                    onClick={() => setPrefs({ tab: t.id })}
                  >
                    {t.title}
                    {n > 0 && <span className="tw-tab-n">{n}</span>}
                  </button>
                )
              })}
            </div>
          )}
          <div className="tw-body" role={q ? undefined : 'tabpanel'} aria-label={q ? 'Search results' : tab.title}>
            {sections.length ? (
              sections.map(({ group, crumb }) => (
                <GroupView key={`${crumb ?? tab.id}-${group.title}`} group={group} crumb={crumb} notes={prefs.notes} />
              ))
            ) : (
              <p className="tw-empty">Nothing matches “{query.trim()}”.</p>
            )}
          </div>
        </>
      )}

      {toast && (
        <p className="tw-toast" role="status">
          {toast}
        </p>
      )}
    </aside>
  )
}

function Menu({
  count,
  prefs,
  onClose,
  onPrefs,
  onJson,
  onCopyAll,
  onResetAll,
}: {
  count: number
  prefs: Prefs
  onClose: () => void
  onPrefs: (p: Partial<Prefs>) => void
  onJson: () => void
  onCopyAll: () => void
  onResetAll: () => void
}) {
  const [sure, setSure] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  // (a click anywhere else closes it)
  useEffect(() => {
    const away = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node) && !(e.target as Element).closest?.('[aria-haspopup="menu"]')) onClose()
    }
    window.addEventListener('pointerdown', away, true)
    return () => window.removeEventListener('pointerdown', away, true)
  }, [onClose])
  const pick = (fn: () => void) => () => {
    fn()
    onClose()
  }
  return (
    <div ref={box} className="tw-menu" role="menu">
      <button type="button" role="menuitem" onClick={pick(onJson)}>
        Edit or paste JSON…
      </button>
      <button type="button" role="menuitem" onClick={pick(onCopyAll)}>
        Copy every value
      </button>
      <button type="button" role="menuitem" onClick={pick(() => onPrefs({ notes: !prefs.notes }))}>
        {prefs.notes ? 'Hide the notes' : 'Show the notes'}
      </button>
      <button
        type="button"
        role="menuitem"
        className="tw-menu-dock"
        onClick={pick(() => onPrefs({ dock: prefs.dock === 'right' ? 'left' : 'right' }))}
      >
        Move to the {prefs.dock === 'right' ? 'left' : 'right'}
      </button>
      <button
        type="button"
        role="menuitem"
        className="tw-danger"
        disabled={!count}
        onClick={() => {
          if (!sure) return setSure(true)
          onResetAll()
          onClose()
        }}
      >
        {sure ? `Reset ${plural(count, 'change')}? Click again` : 'Reset everything'}
      </button>
    </div>
  )
}

function GroupView({ group, crumb, notes }: { group: Group; crumb?: string; notes: boolean }) {
  const n = engine.changedCount(group.controls)
  return (
    <section className="tw-group">
      <header className="tw-group-head">
        <h3>
          {crumb && <span className="tw-crumb">{crumb} · </span>}
          {group.title}
        </h3>
        {n > 0 && (
          <button type="button" className="tw-link" onClick={() => engine.resetAll(group.controls)}>
            Reset {n > 1 ? 'these' : 'it'}
          </button>
        )}
      </header>
      {notes && group.note && <p className="tw-group-note">{group.note}</p>}
      {group.actions && <Actions actions={group.actions} />}
      {group.controls.map((c) => (
        <Row key={c.key} c={c} v={engine.value(c)} on={engine.changed(c)} auto={engine.isAuto(c)} notes={notes} />
      ))}
    </section>
  )
}

function Actions({ actions }: { actions: Action[] }) {
  const preview = useTweaks((s) => s.preview)
  const hold = () => useTweaks.setState((s) => ({ preview: { open: !s.preview.open } }))
  const button = (a: Action): ReactNode => {
    switch (a) {
      case 'open':
        return (
          <button key={a} type="button" className="tw-chip" aria-pressed={preview.open} onClick={hold}>
            Hold it open
          </button>
        )
      case 'flick':
        return (
          <button key={a} type="button" className="tw-chip" onClick={() => useUI.getState().requestTwist()}>
            Flick
          </button>
        )
      case 'replay':
        return (
          <button
            key={a}
            type="button"
            className="tw-chip"
            disabled={!config.cube.scramble}
            title={config.cube.scramble ? undefined : 'Set a scramble first'}
            onClick={() => useTweaks.setState((s) => ({ replay: s.replay + 1 }))}
          >
            Scramble again
          </button>
        )
      case 'reload':
        return (
          <button key={a} type="button" className="tw-chip" onClick={() => location.reload()}>
            Reload the page
          </button>
        )
    }
  }
  return <div className="tw-actions">{actions.map(button)}</div>
}

type RowProps = { c: Control; v: Value; on: boolean; auto: boolean; notes: boolean }

/** one setting (only renders again when its own value does) */
const Row = memo(function Row(props: RowProps) {
  const { c } = props
  if (c.kind === 'range') return <RangeRow {...props} c={c} />
  if (c.kind === 'color') return <ColorRow {...props} />
  if (c.kind === 'toggle') return <ToggleRow {...props} />
  return <SelectRow {...props} c={c} />
})

function Note({ c, auto, notes }: { c: Control; auto?: boolean; notes: boolean }) {
  if (!notes) return null
  return (
    <p className="tw-note">
      {c.note && <span>{c.note}</span>}
      {auto && isCss(c) && <span>unset: {c.auto}</span>}
      {c.reload && <span className="tw-tag">on reload</span>}
      <code>{c.key}</code>
    </p>
  )
}

function Reset({ c, on }: { c: Control; on: boolean }) {
  const was = engine.base(c)
  return (
    <button
      type="button"
      className="tw-reset"
      disabled={!on}
      aria-label={`Reset ${c.label}`}
      title={on ? `Back to ${isCss(c) && c.auto ? 'unset' : String(was)}` : undefined}
      onClick={() => engine.reset(c)}
    >
      <IconReset />
    </button>
  )
}

function RangeRow({ c, v, on, auto, notes }: RowProps & { c: Range | CssRange }) {
  const id = useId()
  const n = v as number
  // while a value is being typed, the field keeps what is typed (it is set as soon as it is a number)
  const [typed, setTyped] = useState<string | null>(null)
  const shown = typed ?? (auto ? 'auto' : fmt(n, c.step))
  const fill = clamp(((n - c.min) / (c.max - c.min)) * 100, 0, 100)
  const nudge = (dir: number, big: boolean) => {
    const next = snap(n + dir * c.step * (big ? 10 : 1), c.step)
    engine.set(c, next)
    setTyped(fmt(next, c.step))
  }
  return (
    <div className="tw-row" data-changed={on || undefined}>
      <div className="tw-line">
        <label className="tw-label" htmlFor={id}>
          {c.label}
        </label>
        <input
          className="tw-num"
          aria-label={`${c.label}, value`}
          inputMode="decimal"
          autoComplete="off"
          spellCheck={false}
          value={shown}
          onFocus={(e) => {
            setTyped(fmt(n, c.step))
            const field = e.currentTarget
            requestAnimationFrame(() => field.select())
          }}
          onChange={(e) => {
            const t = e.target.value
            setTyped(t)
            if (NUMBER.test(t.trim())) engine.set(c, parseFloat(t))
          }}
          onBlur={() => setTyped(null)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur()
            else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
              e.preventDefault()
              nudge(e.key === 'ArrowUp' ? 1 : -1, e.shiftKey)
            }
          }}
        />
        <span className="tw-unit">{c.unit}</span>
        <Reset c={c} on={on} />
      </div>
      <input
        id={id}
        className="tw-range"
        type="range"
        min={c.min}
        max={c.max}
        step={c.step}
        value={clamp(n, c.min, c.max)}
        style={{ '--p': `${fill}%` } as CSSProperties}
        onChange={(e) => engine.set(c, snap(Number(e.target.value), c.step))}
      />
      <Note c={c} auto={auto} notes={notes} />
    </div>
  )
}

function ColorRow({ c, v, on, notes }: RowProps) {
  const id = useId()
  const hex = String(v)
  const [typed, setTyped] = useState<string | null>(null)
  return (
    <div className="tw-row" data-changed={on || undefined}>
      <div className="tw-line">
        <label className="tw-label" htmlFor={id}>
          {c.label}
        </label>
        <input id={id} type="color" className="tw-swatch" value={hex} onChange={(e) => engine.set(c, e.target.value)} />
        <input
          className="tw-num tw-hex"
          aria-label={`${c.label}, hex`}
          autoComplete="off"
          spellCheck={false}
          value={typed ?? hex}
          onFocus={() => setTyped(hex)}
          onChange={(e) => {
            const t = e.target.value.trim()
            setTyped(e.target.value)
            const full = /^#?[0-9a-f]{6}$/i.test(t) ? (t.startsWith('#') ? t : `#${t}`).toLowerCase() : null
            if (full) engine.set(c, full)
          }}
          onBlur={() => setTyped(null)}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        />
        <Reset c={c} on={on} />
      </div>
      <Note c={c} notes={notes} />
    </div>
  )
}

function ToggleRow({ c, v, on, notes }: RowProps) {
  const id = useId()
  return (
    <div className="tw-row" data-changed={on || undefined}>
      <div className="tw-line">
        <span className="tw-label" id={id}>
          {c.label}
        </span>
        <button type="button" role="switch" className="tw-switch" aria-checked={!!v} aria-labelledby={id} onClick={() => engine.set(c, !v)} />
        <Reset c={c} on={on} />
      </div>
      <Note c={c} notes={notes} />
    </div>
  )
}

function SelectRow({ c, v, on, notes }: RowProps & { c: Extract<Control, { kind: 'select' }> }) {
  const id = useId()
  return (
    <div className="tw-row" data-changed={on || undefined}>
      <div className="tw-line">
        <span className="tw-label" id={id}>
          {c.label}
        </span>
        <Reset c={c} on={on} />
      </div>
      <div className="tw-seg" role="radiogroup" aria-labelledby={id}>
        {c.options.map((o) => (
          <button key={String(o)} type="button" role="radio" aria-checked={String(o) === String(v)} onClick={() => engine.set(c, o)}>
            {String(o)}
          </button>
        ))}
      </div>
      <Note c={c} notes={notes} />
    </div>
  )
}

function JsonView({ onBack, say }: { onBack: () => void; say: (m: string) => void }) {
  const [all, setAll] = useState(false)
  const [text, setText] = useState(() => engine.toText(false))
  const [error, setError] = useState<string | null>(null)
  const show = (everything: boolean) => {
    setAll(everything)
    setText(engine.toText(everything))
    setError(null)
  }
  const apply = () => {
    try {
      const { applied, skipped } = engine.fromJSON(JSON.parse(text))
      setError(skipped.length ? `Not set (unknown, or not a value it takes): ${skipped.join(', ')}` : null)
      say(`Applied ${plural(applied, 'value')}`)
    } catch (e) {
      setError(e instanceof SyntaxError ? `Not valid JSON: ${e.message}` : String((e as Error).message ?? e))
    }
  }
  return (
    <div className="tw-json">
      <div className="tw-json-top">
        <button type="button" className="tw-link" onClick={onBack}>
          ← Settings
        </button>
        <div className="tw-seg" role="radiogroup" aria-label="Which values">
          <button type="button" role="radio" aria-checked={!all} onClick={() => show(false)}>
            changes
          </button>
          <button type="button" role="radio" aria-checked={all} onClick={() => show(true)}>
            everything
          </button>
        </div>
      </div>
      <textarea
        value={text}
        spellCheck={false}
        aria-label="Settings as JSON"
        onChange={(e) => {
          setText(e.target.value)
          setError(null)
        }}
      />
      {error && <p className="tw-error">{error}</p>}
      <p className="tw-hint">Apply sets what the JSON has; everything else stays as it is.</p>
      <div className="tw-json-actions">
        <button
          type="button"
          className="tw-btn"
          onClick={async () => say((await copyText(text)) ? 'Copied' : 'Couldn’t copy: select the text and copy it')}
        >
          <IconCopy />
          Copy
        </button>
        <button type="button" className="tw-btn tw-btn--dark" onClick={apply}>
          Apply
        </button>
      </div>
    </div>
  )
}

/* ---------- icons ---------- */

const svg = { width: 16, height: 16, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const

function IconSliders() {
  return (
    <svg {...svg}>
      <path d="M4 7h10M18 7h2M4 17h4M12 17h8" />
      <circle cx="16" cy="7" r="2" />
      <circle cx="10" cy="17" r="2" />
    </svg>
  )
}
function IconCopy() {
  return (
    <svg {...svg}>
      <rect x="8" y="8" width="12" height="12" rx="2.5" />
      <path d="M16 8V6.5A2.5 2.5 0 0 0 13.5 4h-7A2.5 2.5 0 0 0 4 6.5v7A2.5 2.5 0 0 0 6.5 16H8" />
    </svg>
  )
}
function IconMore() {
  return (
    <svg {...svg}>
      <circle cx="5" cy="12" r="1" />
      <circle cx="12" cy="12" r="1" />
      <circle cx="19" cy="12" r="1" />
    </svg>
  )
}
function IconClose() {
  return (
    <svg {...svg}>
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  )
}
function IconReset() {
  return (
    <svg {...svg} width={13} height={13}>
      <path d="M4 12a8 8 0 1 0 2.4-5.7" />
      <path d="M4 4v4.5h4.5" />
    </svg>
  )
}
function IconSearch() {
  return (
    <svg {...svg} width={14} height={14}>
      <circle cx="11" cy="11" r="6.5" />
      <path d="M20 20l-4.2-4.2" />
    </svg>
  )
}
