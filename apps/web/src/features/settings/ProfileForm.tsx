import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { Check, Upload } from 'lucide-react'
import { ErrorText, inputClass } from '@/components/form'
import { Button } from '@/components/ui'
import { currentUser } from '@/data/base'
import { initialsFor, saveProfile, useProfile, type Profile } from '@/data/profile'
import { useUnsavedSettings } from '@/lib/unsaved'

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']

async function avatarPhoto(file: File) {
  const image = await createImageBitmap(file)
  try {
    const size = Math.min(image.width, image.height)
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = Math.min(size, 256)
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvas unavailable')
    ctx.drawImage(image, (image.width - size) / 2, (image.height - size) / 2, size, size, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/png')
  } finally {
    image.close()
  }
}

export function ProfileForm() {
  const profile = useProfile()
  const [draft, setDraft] = useState(profile)
  const [status, setStatus] = useState<'idle' | 'reading' | 'saved' | 'failed'>('idle')
  const [photoError, setPhotoError] = useState('')
  const picker = useRef<HTMLInputElement>(null)
  const nameId = useId()
  const name = draft.name.trim()
  const email = draft.email.trim()
  const dirty = draft.name !== profile.name || draft.email !== profile.email || draft.photo !== profile.photo
  const reading = status === 'reading'
  useUnsavedSettings('profile', dirty)

  useEffect(() => {
    if (status !== 'saved') return
    const timer = window.setTimeout(() => setStatus('idle'), 3000)
    return () => window.clearTimeout(timer)
  }, [status])

  function edit(change: Partial<Profile>) {
    setDraft((prev) => ({ ...prev, ...change }))
    setStatus('idle')
  }

  async function upload(file: File) {
    setStatus('idle')
    setPhotoError('')
    if (!IMAGE_TYPES.includes(file.type) || file.size > 5 * 1024 * 1024) {
      setPhotoError('Choose a JPG, PNG or WebP file up to 5 MB.')
      return
    }
    setStatus('reading')
    try {
      edit({ photo: await avatarPhoto(file) })
    } catch {
      setPhotoError('Couldn’t read this image. Choose another file.')
      setStatus('idle')
    }
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!dirty || !name || !email || reading) return
    const next = { ...draft, name, email }
    try {
      saveProfile(next)
      setDraft(next)
      setPhotoError('')
      setStatus('saved')
    } catch {
      setStatus('failed')
    }
  }

  return (
    <form onSubmit={save} className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <span data-avatar={currentUser.id} className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-full text-xl font-medium" aria-hidden>
          {draft.photo ? <img className="size-full object-cover" src={draft.photo} alt="" /> : initialsFor(name || profile.name)}
        </span>
        <div className="flex min-w-0 flex-1 flex-col items-start gap-1.5">
          <input
            ref={picker}
            type="file"
            aria-label="Profile photo"
            accept={IMAGE_TYPES.join(',')}
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0]
              event.target.value = ''
              if (file) void upload(file)
            }}
          />
          <div className="flex flex-wrap gap-1">
            <Button disabled={reading} onClick={() => picker.current?.click()}>
              <Upload className="size-4" aria-hidden />
              {reading ? 'Reading photo…' : draft.photo ? 'Change photo' : 'Upload photo'}
            </Button>
            {draft.photo && (
              <Button kind="quiet" aria-label="Remove photo" disabled={reading} onClick={() => { setPhotoError(''); edit({ photo: null }) }}>
                Remove
              </Button>
            )}
          </div>
          {photoError ? (
            <div role="alert"><ErrorText>{photoError}</ErrorText></div>
          ) : status === 'saved' ? (
            <span role="status" className="inline-flex items-center gap-1 text-xs text-fg-muted">
              <Check aria-hidden className="size-4 text-success" /> Profile saved
            </span>
          ) : (
            <p className="text-xs text-fg-subtle">JPG, PNG or WebP up to 5 MB.</p>
          )}
        </div>
      </div>
      <div className="settings-choices">
        <div className="settings-field">
          <label htmlFor={nameId}>Display name</label>
          <input
            id={nameId} className={inputClass(!name)} autoComplete="name" required maxLength={64} value={draft.name}
            aria-describedby={!name ? `${nameId}-error` : undefined}
            aria-invalid={!name} disabled={reading} onChange={(e) => edit({ name: e.target.value })}
          />
          {!name && <span id={`${nameId}-error`} className="text-xs" data-tone="danger" role="alert">Enter a display name.</span>}
        </div>
        <label className="settings-field">
          Email address
          <input
            className={inputClass()} type="email" autoComplete="email" required maxLength={254} value={draft.email}
            disabled={reading} onChange={(e) => edit({ email: e.target.value })}
          />
        </label>
      </div>
      {dirty && (
        <div className="flex flex-wrap items-center justify-end gap-2">
          {status === 'failed' && <div className="mr-auto" role="alert"><ErrorText>Couldn’t save your profile in this browser.</ErrorText></div>}
          <Button kind="quiet" disabled={reading} onClick={() => { setPhotoError(''); edit(profile) }}>Discard</Button>
          <Button kind="primary" disabled={!name || reading} type="submit">Save profile</Button>
        </div>
      )}
    </form>
  )
}
