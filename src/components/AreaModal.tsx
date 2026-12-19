import { useState } from 'react'
import { useData } from '../lib/data'
import { useSettings } from '../lib/settings'
import { AREA_COLORS, type Area } from '../lib/types'
import { ColorPicker, Field, Modal } from './ui'

/** <option>s das áreas em árvore: subáreas recuadas logo abaixo da mãe. */
export function AreaOptions({ areas }: { areas: Area[] }) {
  return (
    <>
      {areas.map((a) => (
        <option key={a.id} value={a.id}>
          {a.parent_id ? `\u00a0\u00a0\u00a0↳ ${a.name}` : a.name}
        </option>
      ))}
    </>
  )
}

/** Seletor "Dentro de": só áreas principais, exceto a própria. */
export function ParentSelect({ value, onChange, exclude, disabled }: { value: string | null; onChange: (v: string | null) => void; exclude?: string; disabled?: boolean }) {
  const { t } = useSettings()
  const { areas } = useData()
  return (
    <select className="input" value={value ?? ''} disabled={disabled} onChange={(e) => onChange(e.target.value || null)} aria-label={t.area_parent}>
      <option value="">{t.area_top}</option>
      {areas
        .filter((a) => !a.parent_id && a.id !== exclude)
        .map((a) => (
          <option key={a.id} value={a.id}>
            {a.name}
          </option>
        ))}
    </select>
  )
}

export function NewAreaModal({ onClose, onCreated }: { onClose: () => void; onCreated?: () => void }) {
  const { t } = useSettings()
  const { areas, addArea } = useData()
  const [name, setName] = useState('')
  const [parent, setParent] = useState<string | null>(null)
  const [color, setColor] = useState(AREA_COLORS[areas.filter((a) => !a.parent_id).length % AREA_COLORS.length])
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState(false)

  const submit = async () => {
    if (!name.trim()) return
    setBusy(true)
    setErr(false)
    try {
      await addArea(name, parent ? null : color, parent)
      onCreated?.()
      onClose()
    } catch {
      setErr(true)
      setBusy(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={t.new_area}
      footer={
        <>
          <div className="flex-1" />
          <button className="btn btn-ghost" onClick={onClose} disabled={busy}>
            {t.cancel}
          </button>
          <button className="btn btn-primary" onClick={submit} disabled={busy || !name.trim()}>
            {t.add}
          </button>
        </>
      }
    >
      <form
        className="space-y-4 pb-2"
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <Field label={t.area}>
          <input autoFocus className="input" placeholder={t.area_name_ph} value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
        </Field>
        {areas.some((a) => !a.parent_id) && (
          <Field label={t.area_parent}>
            <ParentSelect value={parent} onChange={setParent} />
          </Field>
        )}
        {!parent && <ColorPicker value={color} onChange={setColor} />}
        {err && <p className="text-sm text-danger">{t.error_generic}</p>}
      </form>
    </Modal>
  )
}
