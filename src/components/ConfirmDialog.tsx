import { useEffect, useRef } from 'react'

export interface Confirmation {
  title: string
  body: string
  confirmLabel: string
  onConfirm: () => void
}

interface Props {
  confirmation: Confirmation
  onClose: () => void
}

export default function ConfirmDialog({ confirmation, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal()
  }, [])

  return (
    <dialog
      ref={ref}
      aria-labelledby="confirm-title"
      aria-describedby="confirm-body"
      onClose={(e) => {
        if (e.currentTarget.returnValue === 'confirm') confirmation.onConfirm()
        onClose()
      }}
    >
      <form method="dialog">
        <h2 id="confirm-title">{confirmation.title}</h2>
        <p id="confirm-body">{confirmation.body}</p>
        <div className="actions">
          <button value="cancel" autoFocus>
            取消
          </button>
          <button value="confirm" className="primary">
            {confirmation.confirmLabel}
          </button>
        </div>
      </form>
    </dialog>
  )
}
