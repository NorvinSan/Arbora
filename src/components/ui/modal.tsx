"use client"

import { useRef, type ReactNode, type RefObject } from "react"
import { X } from "lucide-react"
import { Dialog } from "radix-ui"
import { cn } from "cn"
import { Button } from "@/components/ui/button"

const sizes = {
  sm: "sm:max-w-md",
  md: "sm:max-w-xl",
  lg: "sm:max-w-3xl",
}

/**
 * The only modal in the app: a centred dialog on desktop, a bottom sheet on phones.
 * `busy` blocks every way of closing. `onRequestClose` may veto by returning false
 * (used to protect unsaved text).
 */
export function Modal({ open, onOpenChange, title, description, size = "sm", busy = false, onRequestClose, initialFocusRef, footer, children }: {
  open: boolean; onOpenChange: (open: boolean) => void; title: ReactNode; description?: ReactNode
  size?: keyof typeof sizes; busy?: boolean; onRequestClose?: () => boolean
  initialFocusRef?: RefObject<HTMLElement | null>; footer?: ReactNode; children: ReactNode
}) {
  const opener = useRef<HTMLElement | null>(null)
  return (
    <Dialog.Root open={open} onOpenChange={(next) => {
      if (!next && (busy || onRequestClose?.() === false)) return
      onOpenChange(next)
    }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-overlay data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0" />
        <Dialog.Content
          {...(description ? {} : { "aria-describedby": undefined })}
          onOpenAutoFocus={(event) => {
            opener.current = document.activeElement as HTMLElement | null
            if (initialFocusRef?.current) { event.preventDefault(); initialFocusRef.current.focus() }
          }}
          onCloseAutoFocus={(event) => {
            // Controlled dialogs have no Radix trigger, so return focus ourselves.
            if (opener.current?.isConnected) { event.preventDefault(); opener.current.focus() }
          }}
          className={cn(
            "fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[92dvh] flex-col rounded-t-3xl border bg-surface text-foreground shadow-float duration-200 data-[state=open]:animate-in data-[state=open]:slide-in-from-bottom-8 data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:slide-out-to-bottom-4 data-[state=closed]:duration-150 sm:inset-x-4 sm:top-1/2 sm:bottom-auto sm:max-h-[88dvh] sm:-translate-y-1/2 sm:rounded-3xl",
            sizes[size],
          )}>
          <div className="flex items-start justify-between gap-4 px-5 pt-5 pb-3 sm:px-6 sm:pt-6">
            <div className="min-w-0">
              <Dialog.Title className="font-heading text-2xl leading-tight font-medium tracking-tight">{title}</Dialog.Title>
              {description && <Dialog.Description className="mt-1 text-sm text-muted-foreground">{description}</Dialog.Description>}
            </div>
            <Dialog.Close asChild>
              <Button type="button" variant="ghost" size="icon-sm" aria-label="Cerrar" disabled={busy} className="-mt-1 -mr-2"><X aria-hidden="true" /></Button>
            </Dialog.Close>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-1 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-6 sm:pb-6">{children}</div>
          {footer && <div className="flex flex-wrap justify-end gap-2 border-t px-5 py-4 sm:px-6">{footer}</div>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
