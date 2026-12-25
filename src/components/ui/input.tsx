import * as React from "react"
import { ChevronDown } from "lucide-react"
import { cn } from "cn"

function Input({ className, ...props }: React.ComponentProps<"input">) {
  return <input data-slot="input" className={cn("control h-11", className)} {...props} />
}

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return <textarea data-slot="textarea" className={cn("control min-h-24 py-2.5 leading-relaxed", className)} {...props} />
}

function NativeSelect({ className, children, ...props }: React.ComponentProps<"select">) {
  return (
    <span className="relative block w-full">
      <select data-slot="select" className={cn("control h-11 appearance-none pr-9", className)} {...props}>{children}</select>
      <ChevronDown aria-hidden="true" className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground" />
    </span>
  )
}

export { Input, Textarea, NativeSelect }
