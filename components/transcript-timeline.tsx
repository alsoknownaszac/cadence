"use client"

import { IntentCard } from "./intent-card"

interface Interaction {
  id: string
  timestamp: Date
  transcript: string
  intent: string
  intentType: "action" | "reminder" | "thought"
  isRemembered: boolean
  isContextual: boolean
}

interface TranscriptTimelineProps {
  interactions: Interaction[]
}

function formatTime(date: Date): string {
  const now = new Date()
  const diffMs = now.getTime() - date.getTime()
  const diffMins = Math.floor(diffMs / 60000)
  const diffHours = Math.floor(diffMs / 3600000)

  if (diffMins < 1) return "just now"
  if (diffMins < 60) return `${diffMins}m ago`
  if (diffHours < 24) return `${diffHours}h ago`

  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" })
}

export function TranscriptTimeline({ interactions }: TranscriptTimelineProps) {
  if (interactions.length === 0) {
    return (
      <div className="flex items-center justify-center h-full text-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center">
            <svg className="w-6 h-6 text-muted-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M19 11a8 8 0 01-8 8m0 0a8 8 0 01-8-8m8 8v3m-8-11a8 8 0 018-8m0 0V3m0 8H3"
              />
            </svg>
          </div>
          <p className="text-sm text-muted-foreground">No interactions yet</p>
          <p className="text-xs text-muted-foreground max-w-xs">Speak to capture intents and thoughts</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-3 pb-4">
      {interactions.map((interaction) => (
        <div key={interaction.id} className="animate-fade-in">
          {/* Timeline marker and connector */}
          <div className="flex gap-4">
            {/* Left side - timeline dot and line */}
            <div className="flex flex-col items-center">
              <div className="w-3 h-3 rounded-full bg-primary" />
              <div className="w-0.5 h-12 bg-border mt-1" />
            </div>

            {/* Right side - interaction card */}
            <div className="flex-1 pt-0.5">
              <div className="flex items-start justify-between gap-2 mb-2">
                <span className="text-xs text-muted-foreground font-medium">{formatTime(interaction.timestamp)}</span>
              </div>

              <IntentCard interaction={interaction} />
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}

// Add fade-in animation
const style = document.createElement("style")
style.textContent = `
  @keyframes fade-in {
    from {
      opacity: 0;
      transform: translateY(-10px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }
  .animate-fade-in {
    animation: fade-in 0.4s ease-out;
  }
`
if (typeof document !== "undefined") {
  document.head.appendChild(style)
}
