/**
 * LoadingScreen - Initial loading animation.
 */
import React from 'react'

export default function LoadingScreen({ message = 'Initializing Nebula...' }) {
  return (
    <div className="fixed inset-0 z-[100] bg-nebula-bg flex flex-col items-center justify-center">
      {/* Animated rings */}
      <div className="relative w-24 h-24 mb-8">
        <div
          className="absolute inset-0 rounded-full border border-nebula-accent/30 animate-spin"
          style={{ animationDuration: '3s' }}
        />
        <div
          className="absolute inset-2 rounded-full border border-nebula-accent/20 animate-spin"
          style={{ animationDuration: '5s', animationDirection: 'reverse' }}
        />
        <div
          className="absolute inset-4 rounded-full border border-nebula-accent/15 animate-spin"
          style={{ animationDuration: '7s' }}
        />
        {/* Center glow */}
        <div className="absolute inset-0 flex items-center justify-center">
          <div
            className="w-3 h-3 rounded-full bg-nebula-accent animate-pulse"
            style={{ boxShadow: '0 0 20px #6366f1, 0 0 40px #6366f180' }}
          />
        </div>
      </div>

      {/* Title */}
      <h1 className="text-2xl font-bold tracking-[0.3em] text-glow mb-2" style={{ color: '#818cf8' }}>
        NEBULA
      </h1>
      <p className="text-xs text-nebula-muted tracking-wider">
        {message}
      </p>

      {/* Progress bar */}
      <div className="mt-6 w-48 h-0.5 bg-nebula-border rounded-full overflow-hidden">
        <div
          className="h-full bg-nebula-accent rounded-full shimmer"
          style={{ width: '60%' }}
        />
      </div>
    </div>
  )
}
