"use client"

interface Interaction {
  id: string
  timestamp: Date
  transcript: string
  intent: string
  intentType: "action" | "reminder" | "thought"
  isRemembered: boolean
  isContextual: boolean
}

interface IntentCardProps {
  interaction: Interaction
}

export function IntentCard({ interaction }: IntentCardProps) {
  const getIntentIcon = (type: string) => {
    switch (type) {
      case "action":
        return (
          <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
            <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41L9 16.17z" />
          </svg>
        )
      case "reminder":
        return (
          <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
            <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67z" />
          </svg>
        )
      case "thought":
        return (
          <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
            <path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-2 12H6v-2h12v2zm0-3H6V9h12v2zm0-3H6V6h12v2z" />
          </svg>
        )
      default:
        return null
    }
  }

  const getIntentColor = (type: string) => {
    switch (type) {
      case "action":
        return "bg-accent/20 text-accent border-accent/30"
      case "reminder":
        return "bg-secondary/20 text-secondary border-secondary/30"
      case "thought":
        return "bg-primary/20 text-primary border-primary/30"
      default:
        return "bg-muted/20 text-muted-foreground border-muted/30"
    }
  }

  return (
    <div
      className={`
      rounded-2xl border p-4 transition-all duration-200
      ${interaction.isRemembered ? "border-primary bg-primary/5 shadow-md" : "border-border bg-card hover:bg-card/80"}
    `}
    >
      {/* Intent header with type and badges */}
      <div className="flex items-start justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <div
            className={`
            w-8 h-8 rounded-full flex items-center justify-center
            ${getIntentColor(interaction.intentType)}
          `}
          >
            {getIntentIcon(interaction.intentType)}
          </div>
          <div className="flex-1">
            <p className="text-sm font-semibold text-foreground">{interaction.intent}</p>
          </div>
        </div>

        {/* Status badges */}
        <div className="flex gap-1.5">
          {interaction.isRemembered && (
            <div className="flex items-center gap-1 px-2 py-1 rounded-full bg-primary/20 border border-primary/30">
              <svg className="w-3 h-3 text-primary" fill="currentColor" viewBox="0 0 24 24">
                <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41L9 16.17z" />
              </svg>
              <span className="text-xs font-medium text-primary">Remembered</span>
            </div>
          )}
          {interaction.isContextual && (
            <div className="flex items-center gap-1 px-2 py-1 rounded-full bg-secondary/20 border border-secondary/30">
              <svg className="w-3 h-3 text-secondary" fill="currentColor" viewBox="0 0 24 24">
                <path d="M17 10.5V7c0-.55-.45-1-1-1H4c-.55 0-1 .45-1 1v10c0 .55.45 1 1 1h12c.55 0 1-.45 1-1v-3.5l4 4v-11l-4 4z" />
              </svg>
              <span className="text-xs font-medium text-secondary">Contextual</span>
            </div>
          )}
        </div>
      </div>

      {/* Transcript text */}
      <p className="text-sm text-foreground/80 leading-relaxed">{interaction.transcript}</p>
    </div>
  )
}
