"use client"

import { useSyncExternalStore } from "react"
import { Check, CircleAlert, X } from "lucide-react"
import { Toast } from "radix-ui"

type ToastItem = { id: number; key?: string; message: string; tone: "success" | "error"; action?: { label: string; onClick: () => void } }

// Module-level so a toast survives the navigation that usually follows a save.
let items: ToastItem[] = []
let nextId = 1
const listeners = new Set<() => void>()
const empty: ToastItem[] = []
function publish(next: ToastItem[]) { items = next; listeners.forEach((listener) => listener()) }
function subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener) } }

/** A toast with a `key` takes the place of the previous one with that key. */
export function toast(message: string, options: { tone?: ToastItem["tone"]; action?: ToastItem["action"]; key?: string } = {}) {
  const others = options.key ? items.filter((item) => item.key !== options.key) : items
  publish([...others.slice(-2), { id: nextId++, key: options.key, message, tone: options.tone ?? "success", action: options.action }])
}
export function dismissToast(key: string) { publish(items.filter((item) => item.key !== key)) }

export function Toaster() {
  const current = useSyncExternalStore(subscribe, () => items, () => empty)
  const remove = (id: number) => publish(items.filter((item) => item.id !== id))
  return (
    <Toast.Provider label="Aviso" swipeDirection="down">
      {current.map((item) => (
        <Toast.Root key={item.id} type={item.tone === "error" ? "foreground" : "background"} duration={item.action ? 9000 : 5000}
          onOpenChange={(open) => { if (!open) remove(item.id) }}
          className="flex items-center gap-3 rounded-xl bg-ink py-2 pr-2 pl-4 text-sm text-on-ink shadow-float data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-bottom-4">
          {item.tone === "error" ? <CircleAlert aria-hidden="true" className="size-4 shrink-0" /> : <Check aria-hidden="true" className="size-4 shrink-0" />}
          <Toast.Description className="min-w-0 flex-1 py-1.5">{item.message}</Toast.Description>
          {item.action && <Toast.Action altText={item.action.label} onClick={item.action.onClick}
            className="min-h-9 rounded-lg px-3 font-semibold underline underline-offset-4 outline-on-ink hover:bg-ink-raised">{item.action.label}</Toast.Action>}
          <Toast.Close aria-label="Cerrar aviso" className="grid size-9 shrink-0 place-items-center rounded-lg outline-on-ink hover:bg-ink-raised"><X aria-hidden="true" className="size-4" /></Toast.Close>
        </Toast.Root>
      ))}
      <Toast.Viewport label="Avisos ({hotkey})" className="fixed inset-x-4 bottom-[calc(var(--tabbar)+1rem)] z-[70] mx-auto flex max-w-md flex-col gap-2 outline-none" />
    </Toast.Provider>
  )
}
