"use client"

import { useId, type ReactNode } from "react"
import { cn } from "cn"
import { Label } from "@/components/ui/label"

type ControlProps = { id: string; "aria-invalid": boolean; "aria-describedby": string | undefined }

/** Label + control + hint + error, wired together for assistive technology. */
export function Field({ label, error, hint, optional, className, id: givenId, children }: {
  label: ReactNode; error?: string; hint?: ReactNode; optional?: boolean; className?: string; id?: string
  children: (props: ControlProps) => ReactNode
}) {
  const autoId = useId()
  const id = givenId ?? autoId
  const describedBy = [error && `${id}-error`, hint && `${id}-hint`].filter(Boolean).join(" ") || undefined
  return (
    <div className={cn("min-w-0 space-y-1.5", className)}>
      <Label htmlFor={id}>{label}{optional && <span className="font-normal text-muted-foreground">(opcional)</span>}</Label>
      {children({ id, "aria-invalid": !!error, "aria-describedby": describedBy })}
      {hint && <p id={`${id}-hint`} className="text-sm text-muted-foreground">{hint}</p>}
      {error && <p id={`${id}-error`} role="alert" className="text-sm text-destructive">{error}</p>}
    </div>
  )
}

export function FormError({ children }: { children?: ReactNode }) {
  return children ? <p role="alert" className="rounded-lg bg-destructive-tint px-3 py-2.5 text-sm text-destructive">{children}</p> : null
}
