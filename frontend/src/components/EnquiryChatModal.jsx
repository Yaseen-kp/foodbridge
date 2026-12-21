import { useEffect, useRef, useState } from 'react'
import { MessageCircle, Send, X } from 'lucide-react'
import { useToast } from '../context/ToastContext'
import { extractErrorMessage } from '../services/api'
import { chatService } from '../services/chatService'
import { LoadingSpinner } from './LoadingSpinner'

export function EnquiryChatModal({ listingId, recipientId = null, title, onClose }) {
  const { showToast } = useToast()

  const [thread, setThread] = useState(null)
  const [loading, setLoading] = useState(true)
  const [body, setBody] = useState('')
  const [sending, setSending] = useState(false)
  const endRef = useRef(null)

  useEffect(() => {
    let active = true
    const initChat = async () => {
      try {
        const payload = { listing_id: listingId }
        if (recipientId) payload.recipient_id = recipientId
        const data = await chatService.startOrGetThread(payload)
        if (active) setThread(data)
      } catch (err) {
        if (active) {
          showToast(extractErrorMessage(err, 'Unable to open chat.'), 'error')
          onClose()
        }
      } finally {
        if (active) setLoading(false)
      }
    }
    initChat()
    return () => {
      active = false
    }
  }, [listingId, recipientId, showToast, onClose])

  useEffect(() => {
    if (!thread?.id) return
    const timer = setInterval(async () => {
      try {
        const fresh = await chatService.getThread(thread.id)
        setThread(fresh)
      } catch {
        // silent poll failure
      }
    }, 5000)
    return () => clearInterval(timer)
  }, [thread?.id])

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [thread?.messages?.length])

  const handleSend = async (e) => {
    e.preventDefault()
    const trimmed = body.trim()
    if (!trimmed || !thread?.id) return
    setSending(true)
    try {
      const msg = await chatService.sendMessage(thread.id, trimmed)
      setBody('')
      setThread((prev) =>
        prev ? { ...prev, messages: [...(prev.messages || []), msg] } : prev
      )
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-slate-900/60 p-0 sm:p-4 backdrop-blur-xs">
      <div className="flex h-[82vh] sm:h-[540px] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl sm:rounded-3xl bg-white shadow-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-emerald-100 bg-[#166534] px-5 py-4 text-white">
          <div className="flex items-center gap-2.5 min-w-0">
            <MessageCircle className="h-5 w-5 shrink-0 text-[#22C55E]" />
            <div className="min-w-0">
              <p className="truncate text-sm font-bold">
                {thread?.other_party_name || 'Enquiry Chat'}
              </p>
              <p className="truncate text-xs text-emerald-100/90">
                {title || thread?.listing_title}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/10 hover:bg-white/20 cursor-pointer"
            aria-label="Close chat"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto bg-[#F8FAF7] p-4 space-y-3">
          {loading ? (
            <LoadingSpinner label="Opening enquiry chat..." />
          ) : (thread?.messages || []).length === 0 ? (
            <div className="rounded-2xl border border-emerald-100 bg-white p-5 text-center text-xs text-slate-600">
              Start an enquiry about packaging, ingredients, storage, or pickup timing before
              requesting!
            </div>
          ) : (
            thread.messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.is_mine ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-sm shadow-xs ${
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
          <div ref={endRef} />
        </div>

        <form
          onSubmit={handleSend}
          className="flex items-center gap-2 border-t border-slate-100 bg-white p-3"
        >
          <input
            type="text"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Write your enquiry..."
            className="flex-1 min-h-[42px] rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-[#166534] focus:outline-none"
          />
          <button
            type="submit"
            disabled={sending || !body.trim()}
            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[#166534] px-4 py-2 text-sm font-semibold text-white hover:bg-[#14532d] disabled:opacity-50 cursor-pointer"
          >
            <Send className="h-4 w-4" />
            <span>{sending ? '...' : 'Send'}</span>
          </button>
        </form>
      </div>
    </div>
  )
}
