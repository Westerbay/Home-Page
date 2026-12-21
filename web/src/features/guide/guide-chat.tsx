import * as m from "@workspace/i18n/messages"
import { getLocale } from "@workspace/i18n/runtime"
import { useCallback, useRef, useSyncExternalStore } from "react"
import type {
  ChangeEvent,
  FormEvent,
  KeyboardEvent,
  MouseEvent,
  UIEvent,
} from "react"
import { Button } from "@workspace/ui/components/button"
import { ArrowUp, ArrowUpRight, Square, RotateCcw } from "lucide-react"
import { useGuide } from "./guide-provider"
import { GuideMessages } from "./guide-messages"
import { QUESTION_LIMIT, retryDeadline, textOf } from "./protocol"
import type { GuideErrorCode, Sleeping } from "./protocol"
import { GUIDE_PROJECT } from "./project"

const SCROLLBAR_IDLE_MS = 800

function errorText(code: GuideErrorCode) {
  switch (code) {
    case "question":
      return m.guide_error_question()
    case "payload":
      return m.guide_error_question()
    case "timeout":
      return m.guide_error_timeout()
    case "response":
      return m.guide_error_response()
    case "unavailable":
      return m.guide_error_unavailable()
    case "interrupted":
      return m.guide_error_interrupted()
    default:
      return m.guide_error_network()
  }
}
function focusComposer(node: HTMLTextAreaElement | null) {
  node?.focus({ preventScroll: true })
}

// One local timeout unlocks manual retry; it never contacts the service.
function useRetryReady(retryAt: number | undefined) {
  function snapshot() {
    return !retryAt || Date.now() >= retryAt
  }
  function serverSnapshot() {
    return !retryAt
  }
  function subscribe(notify: () => void) {
    if (!retryAt) return () => {}
    const delay = Math.max(0, retryAt - Date.now())
    const timer = setTimeout(notify, Math.min(delay + 20, 2_147_483_647))
    return () => clearTimeout(timer)
  }
  return useSyncExternalStore(subscribe, snapshot, serverSnapshot)
}

function sleepNotice(sleeping: Sleeping, retryReady: boolean) {
  if (retryReady) return m.guide_retry_ready()
  if (sleeping.reason !== "quota_exhausted" || !sleeping.reset_at)
    return m.guide_sleeping()
  const date = new Intl.DateTimeFormat(getLocale(), {
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  }).format(retryDeadline(sleeping))
  return m.guide_quota_retry({ date })
}

export function GuideChat() {
  const { session, state, messages, ready, send, stop, clear } = useGuide()
  const retryReady = useRetryReady(
    state.sleeping ? retryDeadline(state.sleeping) : undefined
  )
  const canStart = ready && !state.pending && retryReady
  const canSend = canStart && Boolean(state.draft.trim())
  const followLatest = useRef(true)
  const scrollbarTimer = useRef<number | undefined>(undefined)
  const bindTranscript = useCallback((node: HTMLDivElement | null) => {
    if (!node) return
    return () => window.clearTimeout(scrollbarTimer.current)
  }, [])
  const messageVersion = messages
    .map((message) => `${message.id}:${textOf(message).length}`)
    .join("|")
  const transcriptVersion = `${messageVersion}:${state.reveal?.visibleCharacters ?? "complete"}`
  const scrollToLatest = useCallback((node: HTMLDivElement | null) => {
    if (node?.parentElement && followLatest.current)
      node.parentElement.scrollTop = node.parentElement.scrollHeight
  }, [])
  function trackScroll(event: UIEvent<HTMLDivElement>) {
    const node = event.currentTarget
    followLatest.current =
      node.scrollHeight - node.scrollTop - node.clientHeight < 48
    node.dataset.scrolling = "true"
    window.clearTimeout(scrollbarTimer.current)
    scrollbarTimer.current = window.setTimeout(() => {
      delete node.dataset.scrolling
    }, SCROLLBAR_IDLE_MS)
  }
  const suggestions = [
    m.guide_suggest_projects(),
    m.guide_suggest_work(),
    m.guide_suggest_games(),
  ]
  const suggestionButtons = suggestions.map((suggestion) => {
    function choose() {
      if (!canStart) return
      followLatest.current = true
      void send(suggestion)
      document.getElementById("guide-question")?.focus({ preventScroll: true })
    }
    return (
      <li key={suggestion}>
        <button type="button" onClick={choose} disabled={!canStart}>
          {suggestion}
        </button>
      </li>
    )
  })
  const error = state.error ? errorText(state.error) : null
  function changeDraft(event: ChangeEvent<HTMLTextAreaElement>) {
    session.setDraft(event.target.value)
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    followLatest.current = true
    void send()
  }
  function stopResponse(event: MouseEvent<HTMLButtonElement>) {
    // Keep the same focused control, but prevent its newly rendered submit
    // type from sending again during this click's native default action.
    event.preventDefault()
    stop()
  }
  function keyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault()
      if (canSend) {
        followLatest.current = true
        void send()
      }
    }
  }
  return (
    <div className="guide-chat">
      <div
        className="guide-transcript"
        ref={bindTranscript}
        onScroll={trackScroll}
      >
        <p className="guide-welcome">
          <span className="eyebrow">{m.guide_welcome_label()}</span>
          <span className="guide-welcome-text">{m.guide_welcome()}</span>
        </p>
        {messages.length === 0 && (
          <ul className="guide-suggestions" role="list">
            {suggestionButtons}
          </ul>
        )}
        <GuideMessages />
        {state.pending && !state.streamingMessageId && (
          <p className="guide-notice" role="status">
            {m.guide_pending()}
          </p>
        )}
        <div ref={scrollToLatest} key={transcriptVersion} aria-hidden="true" />
      </div>
      <footer className="guide-compose-area" role="group">
        {state.memoryOnly && (
          <p className="guide-notice">{m.guide_memory_only()}</p>
        )}
        {state.sleeping && (
          <p className="guide-notice guide-sleep-notice" role="status">
            {sleepNotice(state.sleeping, retryReady)}
          </p>
        )}
        {error && (
          <p
            id="guide-input-error"
            className="guide-notice guide-error"
            role="alert"
          >
            {error}
          </p>
        )}
        <form
          onSubmit={submit}
          className="guide-composer"
          aria-label={m.guide_question()}
        >
          <label htmlFor="guide-question" className="guide-sr-only">
            {m.guide_question()}
          </label>
          <textarea
            id="guide-question"
            ref={focusComposer}
            value={state.draft}
            onChange={changeDraft}
            onKeyDown={keyDown}
            maxLength={QUESTION_LIMIT}
            rows={2}
            placeholder={m.guide_placeholder()}
            disabled={!ready}
            aria-describedby={
              error ? "guide-input-hint guide-input-error" : "guide-input-hint"
            }
            aria-invalid={state.error === "question" || undefined}
          />
          <div className="guide-composer-controls">
            <span id="guide-input-hint">
              {state.draft.length} / {QUESTION_LIMIT}
            </span>
            {state.pending ? (
              <Button variant="outline" onClick={stopResponse}>
                <Square size={14} aria-hidden="true" />
                {m.guide_stop()}
              </Button>
            ) : (
              <Button type="submit" disabled={!canSend}>
                <ArrowUp size={17} aria-hidden="true" />
                {m.guide_send()}
              </Button>
            )}
          </div>
        </form>
        <div className="guide-bottom-line">
          <div className="guide-attribution">
            <p>{m.guide_disclaimer()}</p>
            <a
              href={GUIDE_PROJECT.repositoryUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${m.guide_repository_label()} · ${GUIDE_PROJECT.title}`}
            >
              {GUIDE_PROJECT.title}
              <ArrowUpRight size={12} aria-hidden="true" />
            </a>
          </div>
          <button
            type="button"
            className="text-action"
            onClick={clear}
            disabled={!ready}
          >
            <RotateCcw size={13} aria-hidden="true" />
            {m.guide_clear()}
          </button>
        </div>
      </footer>
    </div>
  )
}
