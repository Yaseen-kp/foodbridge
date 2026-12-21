import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowLeft, MessageCircle, Send } from 'lucide-react'
import { useToast } from '../context/ToastContext'
import { extractErrorMessage } from '../services/api'
import { chatService } from '../services/chatService'
import { LoadingSpinner } from './LoadingSpinner'

export function EnquiryChatBox({ initialThreadId = null, onUnreadChange = null }) {
  const { showToast } = useToast()

  const [threads, setThreads] = useState([])
  const [selectedThread, setSelectedThread] = useState(null)
  const [loadingThreads, setLoadingThreads] = useState(true)
  const [loadingMessages, setLoadingMessages] = useState(false)
  const [messageText, setMessageText] = useState('')
  const [sending, setSending] = useState(false)
  const messagesEndRef = useRef(null)

  const loadThreads = useCallback(async () => {
    try {
      const data = await chatService.getThreads()
      setThreads(data.results || [])
      onUnreadChange?.(data.total_unread || 0)
      return data.results || []
    } catch {
      return []
    } finally {
      setLoadingThreads(false)
    }
  }, [onUnreadChange])

  const openThread = useCallback(
    async (threadId, silent = false) => {
      if (!threadId) return
      if (!silent) setLoadingMessages(true)
      try {
        const detail = await chatService.getThread(threadId)
        setSelectedThread(detail)
        setThreads((prev) =>
          prev.map((t) => (t.id === detail.id ? { ...t, unread_count: 0 } : t))
        )
      } catch (err) {
        if (!silent) showToast(extractErrorMessage(err), 'error')
      } finally {
        if (!silent) setLoadingMessages(false)
      }
    },
    [showToast]
  )

  useEffect(() => {
    loadThreads().then((list) => {
      if (initialThreadId) {
        openThread(initialThreadId)
      } else if (list.length > 0 && window.innerWidth >= 768) {
        openThread(list[0].id)
      }
    })
  }, [initialThreadId, loadThreads, openThread])

  // Periodic polling so replies appear automatically
  useEffect(() => {
    const timer = setInterval(() => {
      loadThreads()
      if (selectedThread?.id) {
        openThread(selectedThread.id, true)
      }
    }, 6000)
    return () => clearInterval(timer)
  }, [selectedThread?.id, loadThreads, openThread])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [selectedThread?.messages?.length])

  const handleSend = async (e) => {
    e.preventDefault()
    const trimmed = messageText.trim()
    if (!trimmed || !selectedThread) return

    setSending(true)
    try {
      const msg = await chatService.sendMessage(selectedThread.id, trimmed)
      setMessageText('')
      setSelectedThread((prev) =>
        prev ? { ...prev, messages: [...(prev.messages || []), msg] } : prev
      )
      loadThreads()
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    } finally {
      setSending(false)
    }
  }

  if (loadingThreads) {
    return <LoadingSpinner label="Loading enquiry chats..." />
  }

  if (threads.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
        <MessageCircle className="mx-auto h-10 w-10 text-emerald-600/60" />
        <h3 className="mt-3 text-base font-bold text-[#1E293B]">No enquiry conversations yet</h3>
        <p className="mt-1 text-sm text-slate-500">
          Enquiries started by recipients on food listings or pickup requests will appear here.
        </p>
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-12 overflow-hidden rounded-2xl border border-emerald-100 bg-white shadow-sm min-h-[480px] max-h-[72vh]">
      {/* Thread List */}
      <div
        className={`md:col-span-4 border-b md:border-b-0 md:border-r border-slate-100 overflow-y-auto ${
          selectedThread ? 'hidden md:block' : 'block'
        }`}
      >
        <div className="border-b border-slate-100 bg-[#F8FAF7] px-4 py-3">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Enquiry Conversations ({threads.length})
          </p>
        </div>
        <div className="divide-y divide-slate-100">
          {threads.map((t) => {
            const active = selectedThread?.id === t.id
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => openThread(t.id)}
                className={`w-full text-left px-4 py-3.5 transition hover:bg-emerald-50/40 cursor-pointer ${
                  active ? 'bg-emerald-50/80 border-l-4 border-[#166534]' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-[#1E293B]">
                      {t.other_party_name}
                    </p>
                    <p className="truncate text-xs font-semibold text-[#166534]">
                      {t.listing_title}
                    </p>
                  </div>
                  {t.unread_count > 0 && (
                    <span className="shrink-0 rounded-full bg-[#F59E0B] px-2 py-0.5 text-[11px] font-bold text-white">
                      {t.unread_count}
                    </span>
                  )}
                </div>
                {t.last_message && (
                  <p className="mt-1.5 truncate text-xs text-slate-500">{t.last_message.body}</p>
                )}
              </button>
            )
          })}
        </div>
      </div>

      {/* Active Chat Panel */}
      <div
        className={`md:col-span-8 flex flex-col min-h-[420px] max-h-[72vh] ${
          selectedThread ? 'flex' : 'hidden md:flex'
        }`}
      >
        {!selectedThread ? (
          <div className="flex flex-1 items-center justify-center p-8 text-sm text-slate-500">
            Select a conversation to view messages.
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 bg-[#F8FAF7] px-4 py-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={() => setSelectedThread(null)}
                  className="md:hidden inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 cursor-pointer"
                  aria-label="Back to conversations"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-[#1E293B]">
                    {selectedThread.other_party_name}{' '}
                    <span className="text-xs font-normal capitalize text-slate-500">
                      ({selectedThread.other_party_role})
                    </span>
                  </p>
                  <p className="truncate text-xs font-medium text-[#166534]">
                    Re: {selectedThread.listing_title} ({selectedThread.listing_available_quantity}{' '}
                    {selectedThread.listing_unit} left)
                  </p>
                </div>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/50">
              {loadingMessages ? (
                <LoadingSpinner label="Loading messages..." />
              ) : (selectedThread.messages || []).length === 0 ? (
                <p className="py-10 text-center text-xs text-slate-500">
                  No messages yet. Ask a question about pickup timing, packaging, or ingredients!
                </p>
              ) : (
                selectedThread.messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex ${msg.is_mine ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[82%] sm:max-w-[72%] rounded-2xl px-4 py-2.5 text-sm shadow-xs ${
                        msg.is_mine
                          ? 'bg-[#166534] text-white rounded-br-xs'
                          : 'bg-white border border-slate-200 text-[#1E293B] rounded-bl-xs'
                      }`}
                    >
                      <p className="whitespace-pre-wrap break-words leading-relaxed">{msg.body}</p>
                      <p
                        className={`mt-1 text-[10px] ${
                          msg.is_mine ? 'text-emerald-100/80 text-right' : 'text-slate-400'
                        }`}
                      >
                        {msg.sender_name} •{' '}
                        {new Date(msg.created_at).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </p>
                    </div>
                  </div>
                ))
              )}
              <div ref={messagesEndRef} />
            </div>

            <form
              onSubmit={handleSend}
              className="flex items-center gap-2 border-t border-slate-100 bg-white p-3"
            >
              <input
                type="text"
                value={messageText}
                onChange={(e) => setMessageText(e.target.value)}
                placeholder="Type an enquiry or reply..."
                className="flex-1 min-h-[42px] rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-[#166534] focus:outline-none"
              />
              <button
                type="submit"
                disabled={sending || !messageText.trim()}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[#166534] px-4 py-2 text-sm font-semibold text-white hover:bg-[#14532d] disabled:opacity-50 cursor-pointer"
              >
                <Send className="h-4 w-4" />
                <span className="hidden sm:inline">{sending ? 'Sending...' : 'Send'}</span>
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  )
}
