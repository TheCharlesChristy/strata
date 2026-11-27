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

  constructor(private readonly limit = 200) {}

  get canUndo(): boolean {
    return this.past.length > 0
  }

  get canRedo(): boolean {
    return this.future.length > 0
  }

  async execute(entry: HistoryEntry): Promise<void> {
    await entry.do()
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
