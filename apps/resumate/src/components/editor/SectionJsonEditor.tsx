import React, {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import {
  AlertCircle,
  Braces,
  Check,
  CheckCircle2,
  Copy,
  RotateCcw,
  Wand2,
} from 'lucide-react'
import { parseSectionJson, serializeSectionJson } from '../../model/sectionJson'
import type { Section } from '../../model/schema'
import { cn } from '../../lib/cn'
import {
  caretPositionAfterFormat,
  enterWithIndent,
  formatJsonText,
  indentSelection,
  outdentSelection,
  pairInsertion,
  type TextEdit,
} from './jsonEditing'

export interface SectionJsonEditorProps {
  section: Section
  onApply: (section: Section) => { ok: true } | { ok: false; error: string }
}

interface EditorSnapshot {
  value: string
  start: number
  end: number
}

const TOKEN_PATTERN =
  /("(?:\\.|[^"\\])*")(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g

/** Small, dependency-free JSON highlighter used behind the transparent textarea. */
function highlightJson(text: string): ReactNode[] {
  const nodes: ReactNode[] = []
  let lastIndex = 0
  let key = 0

  for (const match of text.matchAll(TOKEN_PATTERN)) {
    const index = match.index ?? 0
    if (index > lastIndex) nodes.push(text.slice(lastIndex, index))

    const [full, stringToken, colon, keyword] = match
    if (stringToken) {
      nodes.push(
        <span
          key={key++}
          className={colon ? 'font-medium text-primary-teal' : 'text-[#1f6f8b]'}
        >
          {stringToken}
        </span>,
      )
      if (colon) {
        nodes.push(
          <span key={key++} className="text-secondary-text">
            {colon}
          </span>,
        )
      }
    } else if (keyword) {
      nodes.push(
        <span key={key++} className="font-medium text-[#7c3aed]">
          {keyword}
        </span>,
      )
    } else {
      nodes.push(
        <span key={key++} className="text-[#9a6700]">
          {full}
        </span>,
      )
    }

    lastIndex = index + full.length
  }

  if (lastIndex < text.length) nodes.push(text.slice(lastIndex))
  return nodes
}

function copyText(text: string): Promise<void> {
  if (navigator.clipboard && window.isSecureContext) {
    return navigator.clipboard.writeText(text)
  }

  return new Promise((resolve, reject) => {
    const textArea = document.createElement('textarea')
    textArea.value = text
    textArea.style.position = 'fixed'
    textArea.style.left = '-999999px'
    document.body.appendChild(textArea)
    textArea.select()
    try {
      document.execCommand('copy')
      resolve()
    } catch (error) {
      reject(error)
    } finally {
      textArea.remove()
    }
  })
}

function issueLocation(issue: { path: string; line?: number; column?: number }): string {
  return issue.line
    ? `Line ${issue.line}, column ${issue.column ?? 1}`
    : issue.path
}

export const SectionJsonEditor: React.FC<SectionJsonEditorProps> = ({ section, onApply }) => {
  const [draft, setDraft] = useState(() => serializeSectionJson(section))
  const [copied, setCopied] = useState(false)
  const [applyError, setApplyError] = useState<string | null>(null)
  const [formatError, setFormatError] = useState<string | null>(null)
  const helpId = useId()

  // Serialized form of the last section this editor committed, so the effect
  // below can distinguish its own apply from an external form/undo update.
  const lastAppliedJsonRef = useRef<string | null>(null)
  const preRef = useRef<HTMLPreElement>(null)
  const gutterRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const pendingSelectionRef = useRef<{ start: number; end: number } | null>(null)
  const tabEscapeRef = useRef(false)
  const historyRef = useRef<EditorSnapshot[]>([
    { value: serializeSectionJson(section), start: 0, end: 0 },
  ])
  const historyIndexRef = useRef(0)

  const parsed = useMemo(() => parseSectionJson(draft), [draft])
  const lineCount = useMemo(() => draft.split('\n').length, [draft])

  // The form, undo/redo, or a section switch can replace the canonical section.
  // Reflect that change unless it matches what this editor just applied.
  useEffect(() => {
    const serialized = serializeSectionJson(section)
    if (lastAppliedJsonRef.current === serialized) {
      lastAppliedJsonRef.current = null
      return
    }
    setDraft(serialized)
    setApplyError(null)
    setFormatError(null)
    tabEscapeRef.current = false
    historyRef.current = [{ value: serialized, start: 0, end: 0 }]
    historyIndexRef.current = 0
  }, [section])

  useLayoutEffect(() => {
    const pending = pendingSelectionRef.current
    const textarea = textareaRef.current
    if (!pending || !textarea) return
    pendingSelectionRef.current = null
    textarea.setSelectionRange(pending.start, pending.end)
  }, [draft])

  // Valid JSON is committed immediately to the canonical store. Invalid JSON
  // never reaches the store, so the last valid document/preview is preserved.
  const applyDraft = (text: string) => {
    const result = parseSectionJson(text)
    if (!result.ok) {
      setApplyError(null)
      return
    }
    if (serializeSectionJson(result.section) === serializeSectionJson(section)) {
      setApplyError(null)
      return
    }

    const applied = onApply(result.section)
    if (applied.ok) {
      lastAppliedJsonRef.current = serializeSectionJson(result.section)
      setApplyError(null)
    } else {
      setApplyError(applied.error)
    }
  }

  const recordSnapshot = (value: string, start: number, end: number) => {
    const snapshot: EditorSnapshot = { value, start, end }
    const history = historyRef.current
    const index = historyIndexRef.current

    if (history[index]?.value === value) {
      history[index] = snapshot
      return
    }

    const next = [...history.slice(0, index + 1), snapshot].slice(-100)
    historyRef.current = next
    historyIndexRef.current = next.length - 1
  }

  const commitEdit = (edit: TextEdit) => {
    setDraft(edit.value)
    recordSnapshot(edit.value, edit.start, edit.end)
    pendingSelectionRef.current = { start: edit.start, end: edit.end }
    setFormatError(null)
    applyDraft(edit.value)
  }

  const restoreHistory = (snapshot: EditorSnapshot) => {
    setDraft(snapshot.value)
    pendingSelectionRef.current = { start: snapshot.start, end: snapshot.end }
    setFormatError(null)
    applyDraft(snapshot.value)
  }

  const undo = () => {
    if (historyIndexRef.current <= 0) return
    historyIndexRef.current -= 1
    restoreHistory(historyRef.current[historyIndexRef.current])
  }

  const redo = () => {
    if (historyIndexRef.current >= historyRef.current.length - 1) return
    historyIndexRef.current += 1
    restoreHistory(historyRef.current[historyIndexRef.current])
  }

  const handleScroll = (event: React.UIEvent<HTMLTextAreaElement>) => {
    const { scrollTop, scrollLeft } = event.currentTarget
    if (preRef.current) {
      preRef.current.scrollTop = scrollTop
      preRef.current.scrollLeft = scrollLeft
    }
    if (gutterRef.current) {
      gutterRef.current.style.transform = `translateY(-${scrollTop}px)`
    }
  }

  const handleFormat = () => {
    const result = formatJsonText(draft)
    if (!result.ok) {
      const syntaxIssue =
        !parsed.ok && parsed.errorKind === 'syntax' ? parsed.issues[0] : undefined
      const location = syntaxIssue
        ? ` at ${issueLocation(syntaxIssue).toLowerCase()}`
        : ''
      setFormatError(`Cannot format JSON${location}. Fix the syntax error first.`)
      return
    }

    const textarea = textareaRef.current
    const caret = textarea?.selectionStart ?? 0
    const nextCaret = caretPositionAfterFormat(draft, caret, result.value)
    commitEdit({ value: result.value, start: nextCaret, end: nextCaret })
  }

  const handleReset = () => {
    commitEdit({
      value: serializeSectionJson(section),
      start: 0,
      end: 0,
    })
  }

  const handleCopy = async () => {
    try {
      await copyText(draft)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Clipboard access can be denied by the browser.
    }
  }

  const matchesKey = (
    event: React.KeyboardEvent<HTMLTextAreaElement>,
    key: string,
  ) => event.key.toLowerCase() === key || event.code === `Key${key.toUpperCase()}`

  const hasFormatShortcut = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const modifier = event.ctrlKey || event.metaKey
    return (
      (event.shiftKey && event.altKey && matchesKey(event, 'f')) ||
      (modifier && event.shiftKey && matchesKey(event, 'i'))
    )
  }

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const textarea = event.currentTarget
    const start = textarea.selectionStart
    const end = textarea.selectionEnd
    const modifier = event.ctrlKey || event.metaKey
    const key = event.key.toLowerCase()

    if (hasFormatShortcut(event)) {
      event.preventDefault()
      handleFormat()
      return
    }

    if (modifier && !event.altKey && key === 'z') {
      event.preventDefault()
      if (event.shiftKey) redo()
      else undo()
      return
    }

    if (modifier && !event.altKey && key === 'y') {
      event.preventDefault()
      redo()
      return
    }

    if (event.key === 'Tab') {
      if (tabEscapeRef.current) {
        tabEscapeRef.current = false
        return
      }
      event.preventDefault()
      commitEdit(
        event.shiftKey
          ? outdentSelection(draft, start, end)
          : indentSelection(draft, start, end),
      )
      return
    }

    if (event.key === 'Escape') {
      tabEscapeRef.current = true
      return
    }

    if (event.key === 'Enter' && !modifier && !event.altKey) {
      event.preventDefault()
      commitEdit(enterWithIndent(draft, start, end))
      return
    }

    // Ctrl+F (find) and Ctrl+H (find and replace) are intentionally not
    // intercepted. The browser's built-in find works on the textarea text, and
    // we do not need to override it. All other Ctrl/Alt combos also pass through.
    if (modifier || event.altKey) return

    const pair = pairInsertion(draft, start, end, event.key)
    if (!pair) return

    event.preventDefault()
    if (pair.skipped) {
      textarea.setSelectionRange(pair.start, pair.end)
      return
    }
    commitEdit(pair)
  }

  const handlePaste = (event: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const pasted = event.clipboardData.getData('text/plain')
    if (!pasted || !formatJsonText(pasted).ok) return

    const textarea = event.currentTarget
    const start = textarea.selectionStart
    const end = textarea.selectionEnd
    const candidate = `${draft.slice(0, start)}${pasted}${draft.slice(end)}`
    const formatted = formatJsonText(candidate)
    if (!formatted.ok) return

    event.preventDefault()
    const caret = caretPositionAfterFormat(candidate, start + pasted.length, formatted.value)
    commitEdit({ value: formatted.value, start: caret, end: caret })
  }

  const errorIssues = !parsed.ok ? parsed.issues : []
  const fieldIssues = parsed.ok ? parsed.fieldIssues : []
  const statusTone = !parsed.ok
    ? 'error'
    : applyError
      ? 'error'
      : fieldIssues.length > 0
        ? 'warning'
        : 'success'
  const statusLabel = !parsed.ok
    ? parsed.errorKind === 'syntax'
      ? 'Invalid JSON syntax'
      : 'Resume schema error'
    : applyError
      ? 'Not applied'
      : fieldIssues.length > 0
        ? `Valid JSON · ${fieldIssues.length} warning${fieldIssues.length === 1 ? '' : 's'}`
        : 'Valid JSON · synced'

  const errorTitle =
    !parsed.ok && parsed.errorKind === 'syntax'
      ? 'JSON syntax error'
      : 'Resume schema validation error'

  return (
    <div className="flex h-full min-h-[420px] flex-col overflow-hidden rounded-lg border border-border-hairline bg-pure-white shadow-xs">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border-hairline bg-warm-off-white/60 px-3 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <Braces className="h-4 w-4 shrink-0 text-primary-teal" aria-hidden="true" />
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-deep-evergreen">
              {section.title} · JSON
            </p>
            <p className="text-[10px] uppercase tracking-wide text-secondary-text">
              {section.shape} · {lineCount} lines
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span
            role="status"
            aria-live="polite"
            className={cn(
              'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium',
              statusTone === 'error' && 'border-red-300 bg-red-50 text-red-700',
              statusTone === 'warning' && 'border-amber-300 bg-amber-50 text-amber-800',
              statusTone === 'success' && 'border-emerald-300 bg-emerald-50 text-emerald-700',
            )}
          >
            {statusTone === 'error' ? (
              <AlertCircle className="h-3 w-3" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
            )}
            {statusLabel}
          </span>

          <button
            type="button"
            onClick={handleFormat}
            aria-keyshortcuts="Shift+Alt+F Control+Shift+I"
            className="inline-flex items-center gap-1 rounded-md border border-border-hairline bg-pure-white px-2 py-1 text-[11px] font-medium text-secondary-text transition-colors hover:border-primary-teal/50 hover:text-primary-teal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal"
            title="Format Document (Shift+Alt+F or Ctrl+Shift+I)"
          >
            <Wand2 className="h-3 w-3" aria-hidden="true" />
            Format Document
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1 rounded-md border border-border-hairline bg-pure-white px-2 py-1 text-[11px] font-medium text-secondary-text transition-colors hover:border-primary-teal/50 hover:text-primary-teal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal"
            title="Reset to the currently saved section JSON"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            Reset
          </button>
          <button
            type="button"
            onClick={() => void handleCopy()}
            className={cn(
              'inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal',
              copied
                ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                : 'border-border-hairline bg-pure-white text-secondary-text hover:border-primary-teal/50 hover:text-primary-teal',
            )}
            title="Copy the current JSON text"
          >
            {copied ? (
              <Check className="h-3 w-3" aria-hidden="true" />
            ) : (
              <Copy className="h-3 w-3" aria-hidden="true" />
            )}
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      </div>

      {errorIssues.length > 0 && (
        <div
          className="shrink-0 border-b border-red-200 bg-red-50 px-3 py-2 text-[11px] text-red-800"
          role="alert"
        >
          <p className="font-semibold">{errorTitle}</p>
          <ul className="mt-1 max-h-24 space-y-0.5 overflow-y-auto">
            {errorIssues.slice(0, 6).map((issue, index) => (
              <li key={`${issue.path}-${index}`}>
                <span className="font-mono text-[10px] text-red-700">
                  {issueLocation(issue)}
                </span>
                {': '}
                {issue.message}
              </li>
            ))}
            {errorIssues.length > 6 && (
              <li className="italic">and {errorIssues.length - 6} more…</li>
            )}
          </ul>
        </div>
      )}

      {formatError && (
        <div
          className="shrink-0 border-b border-red-200 bg-red-50 px-3 py-2 text-[11px] text-red-800"
          role="status"
          aria-live="polite"
        >
          {formatError}
        </div>
      )}

      {applyError && errorIssues.length === 0 && (
        <div className="shrink-0 border-b border-red-200 bg-red-50 px-3 py-2 text-[11px] text-red-800" role="alert">
          {applyError}
        </div>
      )}

      {fieldIssues.length > 0 && (
        <div className="shrink-0 border-b border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-900">
          <p className="font-semibold">Valid structure, with field warnings</p>
          <ul className="mt-1 max-h-20 space-y-0.5 overflow-y-auto">
            {fieldIssues.slice(0, 4).map((issue) => (
              <li key={issue.path}>
                <span className="font-mono text-[10px]">{issue.path}</span>
                {': '}
                {issue.message}
              </li>
            ))}
            {fieldIssues.length > 4 && (
              <li className="italic">and {fieldIssues.length - 4} more…</li>
            )}
          </ul>
        </div>
      )}

      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        <div className="w-10 shrink-0 overflow-hidden border-r border-border-hairline bg-warm-off-white/40 pt-3 text-right">
          <div ref={gutterRef} className="pr-2 font-mono text-[10px] leading-5 text-secondary-text/60">
            {Array.from({ length: lineCount }, (_, index) => (
              <div key={index}>{index + 1}</div>
            ))}
          </div>
        </div>

        <div className="relative min-w-0 flex-1 overflow-hidden">
          <pre
            ref={preRef}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 m-0 overflow-hidden whitespace-pre p-3 font-mono text-[12px] leading-5 text-main-text"
          >
            {highlightJson(draft)}
          </pre>
          <textarea
            ref={textareaRef}
            value={draft}
            onChange={(event) => {
              const value = event.target.value
              recordSnapshot(
                value,
                event.target.selectionStart ?? value.length,
                event.target.selectionEnd ?? value.length,
              )
              setDraft(value)
              setFormatError(null)
              applyDraft(value)
            }}
            onKeyDown={handleKeyDown}
            onPaste={handlePaste}
            onScroll={handleScroll}
            onFocus={() => {
              tabEscapeRef.current = false
            }}
            onBlur={() => {
              tabEscapeRef.current = false
            }}
            aria-label={`${section.title} section JSON`}
            aria-describedby={helpId}
            aria-keyshortcuts="Shift+Alt+F Control+Shift+I Control+Z Control+Shift+Z"
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            wrap="off"
            className="absolute inset-0 h-full w-full resize-none overflow-auto whitespace-pre bg-transparent p-3 font-mono text-[12px] leading-5 text-transparent caret-main-text outline-none selection:bg-primary-teal/20 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary-teal"
          />
        </div>
      </div>

      <div
        id={helpId}
        className="shrink-0 border-t border-border-hairline bg-warm-off-white/40 px-3 py-1.5 text-[10px] text-secondary-text"
      >
        <p>
          JSON is applied automatically when it is syntactically valid and matches the resume
          schema. Invalid edits never replace the last valid document.
        </p>
        <p className="mt-0.5">
          Tab indents · Shift+Tab outdents · Esc then Tab moves focus · Shift+Alt+F formats · Ctrl+F finds.
        </p>
      </div>
    </div>
  )
}
