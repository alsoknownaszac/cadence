"use client"

interface VoiceButtonProps {
  isListening: boolean
  onClick: () => void
}

export function VoiceButton({ isListening, onClick }: VoiceButtonProps) {
  return (
    <button
      onClick={onClick}
      aria-label={isListening ? "Stop listening" : "Start listening"}
      className="relative group"
    >
      {/* Outer pulsing ring - only shows when listening */}
      {isListening && (
        <div
          className="absolute inset-0 rounded-full bg-primary opacity-20 animate-pulse"
          style={{
            width: "120px",
            height: "120px",
            left: "50%",
            top: "50%",
            transform: "translate(-50%, -50%)",
            animation: "pulse-ring 2s cubic-bezier(0.4, 0, 0.6, 1) infinite",
          }}
        />
      )}

      {/* Main button circle */}
      <div
        className={`
        relative w-24 h-24 rounded-full flex items-center justify-center
        transition-all duration-300 ease-out
        ${
          isListening
            ? "bg-primary shadow-lg scale-100"
            : "bg-secondary hover:bg-secondary/90 shadow-md hover:shadow-lg hover:scale-105"
        }
      `}
      >
        <svg
          className={`w-12 h-12 transition-colors duration-300 ${
            isListening ? "text-primary-foreground" : "text-secondary-foreground"
          }`}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          viewBox="0 0 24 24"
        >
          {/* Microphone capsule */}
          <path d="M12 2c-1.1 0-2 .9-2 2v5c0 1.1.9 2 2 2s2-.9 2-2V4c0-1.1-.9-2-2-2z" />
          {/* Microphone stand/stem */}
          <line x1="12" y1="11" x2="12" y2="18" strokeWidth="2" />
          {/* Sound wave indicator - only visible when listening */}
          {isListening && (
            <>
              <path d="M8 14c-.5 0-1 .5-1 1a4 4 0 0 0 8 0c0-.5-.5-1-1-1" className="opacity-60" />
              <path d="M5 14c-.5 0-1 .5-1 1a7 7 0 0 0 14 0c0-.5-.5-1-1-1" className="opacity-30" />
            </>
          )}
          {/* Microphone base */}
          <ellipse cx="12" cy="20" rx="3" ry="2" strokeWidth="2" />
        </svg>
      </div>

      {/* Hover effect background */}
      <div
        className={`
        absolute inset-0 rounded-full opacity-0 group-hover:opacity-10 bg-primary
        transition-opacity duration-300 pointer-events-none
        ${isListening ? "w-32 h-32" : "w-24 h-24"}
      `}
        style={{
          left: "50%",
          top: "50%",
          transform: "translate(-50%, -50%)",
        }}
      />
    </button>
  )
}

// Add pulse animation styles
const style = document.createElement("style")
style.textContent = `
  @keyframes pulse-ring {
    0% {
      box-shadow: 0 0 0 0 rgba(var(--primary-rgb), 0.7);
      transform: translate(-50%, -50%) scale(1);
    }
    100% {
      box-shadow: 0 0 0 30px rgba(var(--primary-rgb), 0);
      transform: translate(-50%, -50%) scale(1);
    }
  }
`
if (typeof document !== "undefined") {
  document.head.appendChild(style)
}
