"use client"

import { FormEvent, useEffect, useMemo, useRef, useState } from "react"
import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"

type MessageRole = "user" | "assistant"

type ChatMessage = {
  id: string
  role: MessageRole
  content: string
}

function createId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID()
  }

  return `${Date.now()}-${Math.random()}`
}

function getInitialMessages(): ChatMessage[] {
  return [
    {
      id: createId(),
      role: "assistant",
      content: [
        "Hi, I can answer questions using the local RAG knowledge base.",
        "",
        "Ask a question to get started.",
      ].join("\n"),
    },
  ]
}

export default function ChatPage() {
  const [messages, setMessages] = useState<ChatMessage[]>(getInitialMessages)
  const [input, setInput] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [shouldAutoScroll, setShouldAutoScroll] = useState(true)

  const messagesContainerRef = useRef<HTMLElement | null>(null)
  const endRef = useRef<HTMLDivElement | null>(null)

  const canSubmit = useMemo(
    () => input.trim().length > 0 && !isSubmitting,
    [input, isSubmitting]
  )

  useEffect(() => {
    if (!shouldAutoScroll) return

    endRef.current?.scrollIntoView({
      behavior: isSubmitting ? "auto" : "smooth",
      block: "end",
    })
  }, [isSubmitting, messages, shouldAutoScroll])

  function onMessagesScroll() {
    const element = messagesContainerRef.current
    if (!element) return

    const distanceToBottom =
      element.scrollHeight - element.scrollTop - element.clientHeight

    setShouldAutoScroll(distanceToBottom < 96)
  }

  function resetConversation() {
    setMessages(getInitialMessages())
    setInput("")
    setError(null)
    setShouldAutoScroll(true)
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const userInput = input.trim()
    if (!userInput || isSubmitting) return

    const history = messages
      .slice(1)
      .filter((message) => message.content.trim().length > 0)
      .slice(-20)
      .map((message) => ({
        role: message.role,
        content: message.content,
      }))

    const userMessage: ChatMessage = {
      id: createId(),
      role: "user",
      content: userInput,
    }
    const assistantMessageId = createId()

    setMessages((previous) => [
      ...previous,
      userMessage,
      { id: assistantMessageId, role: "assistant", content: "" },
    ])
    setShouldAutoScroll(true)
    setInput("")
    setError(null)
    setIsSubmitting(true)

    const abortController = new AbortController()
    const timeout = setTimeout(() => abortController.abort(), 45000)

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: userInput, history }),
        signal: abortController.signal,
      })

      if (!response.ok) {
        let message = `Request failed (${response.status})`
        try {
          const data = await response.json()
          if (typeof data?.error === "string" && data.error.length > 0) {
            message = data.error
          }
        } catch {}
        throw new Error(message)
      }

      if (!response.body) {
        throw new Error("Empty response body")
      }

      const reader = response.body.getReader()
      const decoder = new TextDecoder()

      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        const chunk = decoder.decode(value, { stream: true })
        if (!chunk) continue

        setMessages((previous) =>
          previous.map((message) =>
            message.id === assistantMessageId
              ? { ...message, content: message.content + chunk }
              : message
          )
        )
      }
    } catch (submitError) {
      const message = (() => {
        if (
          submitError instanceof DOMException &&
          submitError.name === "AbortError"
        ) {
          return "Request timed out. Please try again."
        }

        if (submitError instanceof Error) {
          return submitError.message
        }

        return "Unexpected error"
      })()

      setError(message)
      setMessages((previous) =>
        previous.map((chatMessage) =>
          chatMessage.id === assistantMessageId
            ? {
                ...chatMessage,
                content: `**Error:** ${message}\n\nPlease try again.`,
              }
            : chatMessage
        )
      )
    } finally {
      clearTimeout(timeout)
      setIsSubmitting(false)
    }
  }

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top_right,#d1fae5_0%,#f8fafc_45%,#fff7ed_100%)] px-4 py-6 sm:px-6">
      <div className="mx-auto flex h-[calc(100vh-3rem)] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white/85 shadow-[0_18px_60px_-30px_rgba(15,23,42,0.55)] backdrop-blur">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-4 sm:px-6">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
              AI Knowledge Assistant
            </h1>
            <p className="mt-1 text-xs text-slate-600 sm:text-sm">
              Markdown responses, local RAG context, streaming output
            </p>
          </div>
          <button
            type="button"
            onClick={resetConversation}
            disabled={isSubmitting}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-slate-400 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60"
          >
            Clear conversation
          </button>
        </header>

        <section
          ref={messagesContainerRef}
          onScroll={onMessagesScroll}
          className="flex-1 overflow-y-auto px-4 py-4 sm:px-6"
        >
          <div className="space-y-4">
            {messages.map((message) => (
              <article
                key={message.id}
                className={`max-w-[95%] rounded-2xl px-4 py-3 text-sm leading-6 shadow-sm sm:max-w-[88%] ${
                  message.role === "user"
                    ? "ml-auto border border-emerald-700 bg-emerald-700 text-white"
                    : "mr-auto border border-slate-200 bg-white text-slate-900"
                }`}
              >
                {message.role === "assistant" ? (
                  <div className="markdown">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>
                      {message.content || (isSubmitting ? "..." : "")}
                    </ReactMarkdown>
                  </div>
                ) : (
                  <p className="whitespace-pre-wrap">{message.content}</p>
                )}
              </article>
            ))}
            <div ref={endRef} />
          </div>
        </section>

        {error ? (
          <p className="mx-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700 sm:mx-6">
            {error}
          </p>
        ) : null}

        <form onSubmit={onSubmit} className="border-t border-slate-200 p-4 sm:p-6">
          <div className="rounded-xl border border-slate-300 bg-white p-2 shadow-sm">
            <textarea
              className="min-h-20 w-full resize-y rounded-lg border-0 bg-transparent px-2 py-2 text-sm text-slate-900 outline-none placeholder:text-slate-400 disabled:cursor-not-allowed"
              placeholder="Type your message..."
              value={input}
              onChange={(event) => setInput(event.target.value)}
              disabled={isSubmitting}
              rows={3}
            />
            <div className="mt-2 flex items-center justify-between gap-2 px-2 pb-1">
              <p className="text-xs text-slate-500">
                Press Send to stream the answer.
              </p>
              <button
                type="submit"
                className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
                disabled={!canSubmit}
              >
                {isSubmitting ? "Sending..." : "Send"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </main>
  )
}
