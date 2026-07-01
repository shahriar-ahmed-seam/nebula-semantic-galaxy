/**
 * ChatPanel - RAG Chat interface.
 * "Chat with your File System" using Gemini or offline mode.
 * Shows sources and draws laser beams to referenced files.
 */
import React, { useState, useRef, useEffect } from 'react'
import { FiMessageSquare, FiX, FiSend, FiFile, FiArrowRight } from 'react-icons/fi'
import useNebulaStore from '../store/useNebulaStore'
import { getFileIcon, truncatePath } from '../utils/colors'

export default function ChatPanel() {
  const {
    chatOpen, toggleChat,
    chatMessages, sendChatMessage, chatLoading,
    flyToNode, nodes,
  } = useNebulaStore()

  const [input, setInput] = useState('')
  const scrollRef = useRef()
  const inputRef = useRef()

  // Auto-scroll
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [chatMessages])

  // Focus input when panel opens
  useEffect(() => {
    if (chatOpen) {
      setTimeout(() => inputRef.current?.focus(), 200)
    }
  }, [chatOpen])

  const handleSubmit = (e) => {
    e.preventDefault()
    if (input.trim() && !chatLoading) {
      sendChatMessage(input.trim())
      setInput('')
    }
  }

  const handleSourceClick = (source) => {
    const node = nodes.find(n => n.id === source.id)
    if (node) {
      flyToNode(node)
      useNebulaStore.getState().selectNode(node)
    }
  }

  return (
    <>
      {/* Toggle button */}
      <button
        onClick={toggleChat}
        className={`fixed bottom-4 right-4 z-50 w-12 h-12 rounded-full flex items-center justify-center transition-all ${
          chatOpen ? 'glass rotate-0' : 'glass hover:scale-110'
        }`}
        style={{
          boxShadow: chatOpen ? 'none' : '0 0 20px rgba(99, 102, 241, 0.3)',
        }}
      >
        {chatOpen ? <FiX className="text-white" /> : <FiMessageSquare className="text-nebula-accent" size={20} />}
      </button>

      {/* Chat panel */}
      {chatOpen && (
        <div
          className="fixed bottom-20 right-4 z-50 glass rounded-xl overflow-hidden flex flex-col"
          style={{
            width: '380px',
            height: '500px',
            boxShadow: '0 0 40px rgba(99, 102, 241, 0.15)',
          }}
        >
          {/* Header */}
          <div className="px-4 py-3 border-b border-nebula-border flex items-center gap-3">
            <div className="w-2 h-2 rounded-full bg-nebula-accent animate-pulse-slow" />
            <div>
              <h3 className="text-sm font-medium text-white">Nebula Chat</h3>
              <p className="text-[10px] text-nebula-muted">Ask your file system anything</p>
            </div>
          </div>

          {/* Messages */}
          <div ref={scrollRef} className="flex-1 overflow-y-auto chat-scroll p-4 space-y-4">
            {chatMessages.length === 0 && (
              <div className="text-center py-8">
                <div className="text-3xl mb-3">🌌</div>
                <p className="text-sm text-nebula-muted">
                  Ask about your files...
                </p>
                <div className="mt-4 space-y-2">
                  {[
                    'Where is my React code?',
                    'Find files about authentication',
                    'What documentation do I have?',
                  ].map((q, i) => (
                    <button
                      key={i}
                      onClick={() => {
                        setInput(q)
                        sendChatMessage(q)
                      }}
                      className="block w-full text-left text-xs text-nebula-muted hover:text-white px-3 py-2 rounded-lg hover:bg-white/5 transition-colors"
                    >
                      <FiArrowRight className="inline mr-2 text-nebula-accent" size={10} />
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {chatMessages.map((msg, i) => (
              <ChatMessage
                key={i}
                message={msg}
                onSourceClick={handleSourceClick}
              />
            ))}

            {chatLoading && (
              <div className="flex items-center gap-2 text-nebula-muted">
                <div className="flex gap-1">
                  <div className="w-1.5 h-1.5 rounded-full bg-nebula-accent animate-bounce" style={{ animationDelay: '0ms' }} />
                  <div className="w-1.5 h-1.5 rounded-full bg-nebula-accent animate-bounce" style={{ animationDelay: '150ms' }} />
                  <div className="w-1.5 h-1.5 rounded-full bg-nebula-accent animate-bounce" style={{ animationDelay: '300ms' }} />
                </div>
                <span className="text-xs">Searching the universe...</span>
              </div>
            )}
          </div>

          {/* Input */}
          <form onSubmit={handleSubmit} className="p-3 border-t border-nebula-border">
            <div className="flex items-center gap-2">
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask about your files..."
                disabled={chatLoading}
                className="flex-1 bg-nebula-surface text-sm text-white placeholder:text-nebula-muted/50 rounded-lg px-3 py-2 outline-none border border-nebula-border focus:border-nebula-accent/50 transition-colors"
              />
              <button
                type="submit"
                disabled={chatLoading || !input.trim()}
                className="w-9 h-9 rounded-lg flex items-center justify-center bg-nebula-accent/20 hover:bg-nebula-accent/30 disabled:opacity-30 transition-all"
              >
                <FiSend className="text-nebula-accent" size={14} />
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  )
}

function ChatMessage({ message, onSourceClick }) {
  const isUser = message.role === 'user'

  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`max-w-[85%] rounded-xl px-3 py-2 ${
          isUser
            ? 'bg-nebula-accent/20 border border-nebula-accent/30'
            : 'bg-nebula-surface border border-nebula-border'
        }`}
      >
        <div className="text-xs text-nebula-text whitespace-pre-wrap leading-relaxed">
          {message.content}
        </div>

        {/* Source files */}
        {message.sources && message.sources.length > 0 && (
          <div className="mt-2 pt-2 border-t border-nebula-border/50 space-y-1">
            <span className="text-[9px] text-nebula-muted tracking-wider">SOURCES</span>
            {message.sources.map((src, i) => (
              <button
                key={i}
                onClick={() => onSourceClick(src)}
                className="flex items-center gap-2 w-full text-left py-1 px-2 rounded hover:bg-white/5 transition-colors"
              >
                <span className="text-sm">{getFileIcon(src.file_type || 'other')}</span>
                <span className="text-[10px] text-nebula-text truncate flex-1">
                  {src.filename}
                </span>
                <span className="text-[9px] text-nebula-accent">
                  {(src.similarity * 100).toFixed(0)}%
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
