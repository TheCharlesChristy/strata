import { createContext, useContext, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

export const SidePanelSlot = createContext<HTMLElement | null>(null)

/** Renders its children in the shell's right panel (~380px). Hidden while nothing is rendered into it. */
export function SidePanel({ children }: { children: ReactNode }) {
  const slot = useContext(SidePanelSlot)
  return slot ? createPortal(children, slot) : null
}
