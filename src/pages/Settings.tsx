import { useRef, useState } from 'react'
import { Download, GripVertical, Plus, Trash2 } from 'lucide-react'
import { isIOS, useInstallPrompt } from '../lib/install'
import { NotificationsCard } from '../components/NotificationsCard'
import { GoogleTasksCard } from '../components/GoogleTasksCard'
import { useData } from '../lib/data'
import { useSettings } from '../lib/settings'
import { AREA_COLORS, type Area } from '../lib/types'
import { PageHeader } from '../components/Layout'
import { ColorPicker, Segmented } from '../components/ui'
import { ParentSelect } from '../components/AreaModal'

export function Settings({ email, userId }: { email: string; userId: string }) {
  const { t, theme, setTheme, lang, setLang } = useSettings()
  const { areas, tasks, addArea, deleteArea, reorderAreas } = useData()
  // arrastar pela alça: reordena entre irmãs (principais entre si, subáreas dentro da mesma mãe)
  const listRef = useRef<HTMLUListElement>(null)
  const [drag, setDrag] = useState<{ id: string; order: string[] } | null>(null)
  const dragRef = useRef(drag)
  dragRef.current = drag
  const shown = drag ? applyOrder(areas, drag.order) : areas

  const startDrag = (e: React.PointerEvent, a: Area) => {
    e.preventDefault()
    const order = areas.filter((x) => x.parent_id === a.parent_id).map((x) => x.id)
    if (order.length < 2) return
    setDrag({ id: a.id, order })
    const move = (ev: PointerEvent) => {
      const d = dragRef.current
      if (!d) return
      const el = document.elementFromPoint(ev.clientX, ev.clientY)?.closest<HTMLElement>('[data-area-id]')
      if (!el || !listRef.current?.contains(el)) return
      let target = el.dataset.areaId!
      // passando por cima de uma subárea enquanto move uma área principal: conta como a mãe dela
      if (!d.order.includes(target)) target = el.dataset.parentId ?? ''
      if (!d.order.includes(target) || target === d.id) return
      const next = d.order.filter((x) => x !== d.id)
      const from = d.order.indexOf(d.id)
      const to = d.order.indexOf(target)
      next.splice(to, 0, d.id)
      if (from !== to) setDrag({ ...d, order: next })
    }
    const up = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      const d = dragRef.current
      setDrag(null)
      if (d) reorderAreas(d.order).catch(() => alert(t.error_generic))
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
  }
  const [name, setName] = useState('')
  const [color, setColor] = useState(AREA_COLORS[0])
  const [parent, setParent] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const add = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    setBusy(true)
    try {
      await addArea(name, parent ? null : color, parent)
      setName('')
      if (!parent) setColor(AREA_COLORS[(areas.filter((a) => !a.parent_id).length + 1) % AREA_COLORS.length])
    } catch {
      alert(t.error_generic)
    }
    setBusy(false)
  }

  return (
    <>
      <PageHeader title={t.settings_title} />
      <div className="grid max-w-2xl grid-cols-[minmax(0,1fr)] gap-6">
        <Card title={t.areas} hint={t.areas_hint_sub}>
          {areas.length > 1 && <p className="-mt-2 mb-3 text-xs text-muted">{t.areas_drag_hint}</p>}
          <ul className="mb-4 space-y-1.5" ref={listRef}>
            {shown.map((a) => (
              <AreaRow
                key={a.id}
                area={a}
                dragging={drag?.id === a.id}
                onGrip={(e) => startDrag(e, a)}
                count={tasks.filter((x) => x.area_id === a.id).length}
                onDelete={() => confirm(a.children.length ? t.confirm_delete_parent_area : t.confirm_delete_area) && deleteArea(a.id).catch(() => alert(t.error_generic))}
              />
            ))}
          </ul>
          <form onSubmit={add} className="space-y-3">
            <div className="flex gap-2">
              <input className="input" placeholder={t.area_name_ph} value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
              <button className="btn btn-primary shrink-0" disabled={busy || !name.trim()}>
                <Plus size={18} />
                <span className="hidden sm:inline">{t.add}</span>
              </button>
            </div>
            {areas.some((a) => !a.parent_id) && (
              <label className="flex items-center gap-2 text-sm">
                <span className="shrink-0 text-muted">{t.area_parent}</span>
                <ParentSelect value={parent} onChange={setParent} />
              </label>
            )}
            {!parent && <ColorPicker value={color} onChange={setColor} />}
          </form>
        </Card>

        <Card title={t.appearance}>
          <div className="space-y-4">
            <div>
              <div className="mb-1.5 text-sm font-medium">{t.theme}</div>
              <Segmented
                value={theme}
                onChange={setTheme}
                options={[
                  { value: 'system', label: t.theme_system },
                  { value: 'dark', label: t.theme_dark },
                  { value: 'light', label: t.theme_light },
                ]}
              />
            </div>
            <div>
              <div className="mb-1.5 text-sm font-medium">{t.language}</div>
              <Segmented
                value={lang}
                onChange={setLang}
                options={[
                  { value: 'pt', label: 'Português' },
                  { value: 'en', label: 'English' },
                ]}
              />
            </div>
          </div>
        </Card>

        <NotificationsCard userId={userId} />

        <GoogleTasksCard />

        <InstallCard />

        <Card title={t.account}>
          <p className="text-sm text-muted">{email}</p>
        </Card>
      </div>
    </>
  )
}

function InstallCard() {
  const { t } = useSettings()
  const { canPrompt, installed, install } = useInstallPrompt()
  return (
    <Card title={t.install_app} hint={installed ? t.install_done : t.install_hint}>
      {!installed && (
        <div className="space-y-3">
          {canPrompt && (
            <button className="btn btn-primary" onClick={install}>
              <Download size={18} />
              {t.install_app}
            </button>
          )}
          <p className="text-sm text-muted">{isIOS() ? t.install_ios : t.install_manual}</p>
        </div>
      )}
    </Card>
  )
}

function Card({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-3xl border border-line bg-surface p-5">
      <h2 className="font-semibold">{title}</h2>
      {hint && <p className="mt-0.5 text-sm text-muted">{hint}</p>}
      <div className="mt-4">{children}</div>
    </section>
  )
}

/** Reaplica a ordem de um grupo de irmãs sobre a lista em árvore. */
function applyOrder(areas: Area[], order: string[]): Area[] {
  const rank = new Map(order.map((id, i) => [id, i]))
  const tops = areas.filter((a) => !a.parent_id)
  const sortGroup = (g: Area[]) => (g.length && rank.has(g[0].id) ? [...g].sort((a, b) => rank.get(a.id)! - rank.get(b.id)!) : g)
  return sortGroup(tops).flatMap((p) => [p, ...sortGroup(areas.filter((a) => a.parent_id === p.id))])
}

function AreaRow({ area, count, onDelete, onGrip, dragging }: { area: Area; count: number; onDelete: () => void; onGrip: (e: React.PointerEvent) => void; dragging: boolean }) {
  const { t } = useSettings()
  const { updateArea, areaById, addArea } = useData()
  const [name, setName] = useState(area.name)
  const [open, setOpen] = useState(false)
  const [subName, setSubName] = useState<string | null>(null)
  const addSub = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!subName?.trim()) return
    try {
      await addArea(subName, null, area.id)
      setSubName(null)
    } catch {
      alert(t.error_generic)
    }
  }
  const parent = area.parent_id ? areaById.get(area.parent_id) : undefined
  const inherits = !!parent && !area.own_color
  return (
    <li
      data-area-id={area.id}
      data-parent-id={area.parent_id ?? undefined}
      className={`rounded-xl bg-surface-2 py-2 pr-3 pl-1 ${parent ? 'ml-6' : ''} ${dragging ? 'relative z-10 opacity-90 shadow-lg ring-2 ring-accent' : ''}`}
    >
      <div className="flex items-center gap-2">
        <span
          onPointerDown={onGrip}
          className="grid h-7 w-6 shrink-0 cursor-grab touch-none place-items-center rounded text-muted hover:text-fg active:cursor-grabbing"
          aria-hidden
        >
          <GripVertical size={16} />
        </span>
        <button
          className={`h-4 w-4 shrink-0 rounded ${inherits ? 'ring-1 ring-line ring-offset-1 ring-offset-surface-2' : ''}`}
          style={{ background: area.color }}
          onClick={() => setOpen(!open)}
          aria-label="Cor"
          title={inherits ? t.area_inherits.replace('{name}', parent.name) : undefined}
        />
        <input
          className="flex-1 bg-transparent text-sm font-medium outline-none"
          value={name}
          maxLength={60}
          onChange={(e) => setName(e.target.value)}
          onBlur={() => name.trim() && name !== area.name && updateArea(area.id, { name: name.trim() }).catch(() => setName(area.name))}
        />
        <span className="text-xs text-muted">{count}</span>
        {!parent && (
          <button
            className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-muted hover:bg-surface hover:text-fg"
            onClick={() => setSubName(subName === null ? '' : null)}
            title={t.add_subarea}
          >
            <Plus size={14} />
            {t.subarea}
          </button>
        )}
        <button className="p-1 text-muted hover:text-danger" onClick={onDelete} aria-label="Excluir">
          <Trash2 size={16} />
        </button>
      </div>
      {subName !== null && (
        <form onSubmit={addSub} className="mt-2.5 flex gap-2">
          <input autoFocus className="input" placeholder={t.subarea_name_ph} value={subName} maxLength={60} onChange={(e) => setSubName(e.target.value)} />
          <button className="btn btn-primary shrink-0" disabled={!subName.trim()}>
            <Plus size={18} />
            <span className="hidden sm:inline">{t.add}</span>
          </button>
        </form>
      )}
      {open && (
        <div className="mt-2.5 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <ColorPicker
              value={area.own_color ?? ''}
              onChange={(c) => {
                updateArea(area.id, { color: c }).catch(() => {})
                setOpen(false)
              }}
            />
            {parent && (
              <button
                type="button"
                className={`rounded-full px-3 py-1 text-xs font-medium ${inherits ? 'bg-accent-soft text-accent' : 'text-muted hover:bg-surface hover:text-fg'}`}
                onClick={() => {
                  updateArea(area.id, { color: null }).catch(() => {})
                  setOpen(false)
                }}
              >
                {t.area_inherit}
              </button>
            )}
          </div>
          {!area.children.length && (
            <label className="flex items-center gap-2 text-sm">
              <span className="shrink-0 text-muted">{t.area_parent}</span>
              <ParentSelect
                value={area.parent_id}
                exclude={area.id}
                onChange={(p) =>
                  // virar área principal exige cor própria: fica com a que estava usando
                  updateArea(area.id, p ? { parent_id: p, color: null } : { parent_id: null, color: area.own_color ?? area.color }).catch(() => alert(t.error_generic))
                }
              />
            </label>
          )}
        </div>
      )}
    </li>
  )
}
