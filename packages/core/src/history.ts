type Step = () => void | Promise<void>

/** A reversible, labelled action (command pattern). */
export interface HistoryEntry {
  label: string
  do: Step
  undo: Step
}

/** Linear undo/redo stack. Executing a new entry discards the redo branch. */
export class History {
  private past: HistoryEntry[] = []
  private future: HistoryEntry[] = []
  private group: HistoryEntry[] | null = null

  constructor(private readonly limit = 200) {}

  get canUndo(): boolean {
    return this.past.length > 0
  }

  get canRedo(): boolean {
    return this.future.length > 0
  }

  async execute(entry: HistoryEntry): Promise<void> {
    await entry.do()
    if (this.group) this.group.push(entry)
    else this.push(entry)
  }

  /** Entries executed until `end` become one undo step. Groups do not nest. */
  begin(): void {
    this.group = []
  }

  /** Closes the group opened by `begin` (also after a failure: what ran stays undoable). */
  end(label: string): void {
    const entries = this.group ?? []
    this.group = null
    if (entries.length === 0) return
    this.push({
      label,
      do: async () => {
        for (const e of entries) await e.do()
      },
      undo: async () => {
        for (const e of [...entries].reverse()) await e.undo()
      },
    })
  }

  private push(entry: HistoryEntry): void {
    this.past.push(entry)
    if (this.past.length > this.limit) this.past.shift()
    this.future = []
  }

  /** Returns the label of the entry undone, or null when there is nothing to undo. */
  async undo(): Promise<string | null> {
    return this.move(this.past, this.future, 'undo')
  }

  /** Returns the label of the entry redone, or null when there is nothing to redo. */
  async redo(): Promise<string | null> {
    return this.move(this.future, this.past, 'do')
  }

  private async move(from: HistoryEntry[], to: HistoryEntry[], step: 'do' | 'undo') {
    const entry = from.pop()
    if (!entry) return null
    try {
      await entry[step]()
    } catch (err) {
      from.push(entry)
      throw err
    }
    to.push(entry)
    return entry.label
  }
}
