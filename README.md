# Whisper

A privacy-focused AI assistant that helps you capture and remember unfinished thoughts or intentions. Unlike traditional task managers or assistants, it focuses on the moment when you have an incomplete idea and helps you clarify it into a concrete action that can be reminded to you later when you're in the right context.

## 🎯 What Problem Does This Solve?

**The Problem:**
- You have a vague thought like "I should call Sarah about that thing"
- You're not sure exactly what you want to say or when to do it
- You forget about it completely

**The Solution:**
1. **Listens** to your vague intention via voice
2. **Clarifies** it into a specific action through conversation
3. **Remembers** it securely on your device
4. **Resurfaces** it when you're in the right context (e.g., when you say "I'm about to call Sarah")

## ✨ Key Features

### 🎤 Voice-First Interaction
- Speak naturally about incomplete thoughts
- Browser-based speech recognition (no external APIs required)
- Optional ElevenLabs integration for enhanced text-to-speech

### 🧠 Intent Clarification Engine
- Converts vague statements into concrete actions
- Asks clarifying questions when needed
- Generates contextual triggers automatically

### 🔒 Privacy-First Design
- **All data stored locally** on your device
- **Encrypted intention storage** with client-side encryption
- **No external data transmission** - your thoughts stay private
- **Privacy controller** blocks unauthorized requests

### 🤫 Silence as Default
- Only interrupts when highly relevant
- Configurable confidence thresholds
- Learns from dismissals to reduce noise
- Quiet hours and global silence modes

### 📍 Contextual Resurfacing
- Triggers reminders based on context phrases
- Smart matching between stored intentions and current context
- Example: "I'm about to call Sarah" → reminds you about the thing

### 🎯 Dismissal Learning
- Tracks when you dismiss reminders
- Reduces confidence for similar contexts over time
- Adapts to your preferences automatically

## 🚀 Quick Start

### Prerequisites
- Node.js 18+ and pnpm
- Modern browser with Web Speech API support (Chrome, Edge, Safari)
- Microphone access for voice input

### Installation

```bash
# Clone the repository
git clone <repository-url>
cd voice-companion-ui

# Install dependencies
pnpm install

# Start development server
pnpm run dev
```

Navigate to `http://localhost:3000`

### First Use

1. **Grant microphone permission** when prompted
2. **Click the microphone button** or use the voice interface
3. **Speak a vague intention**: *"I need to ask John about the project deadline"*
4. **Confirm the clarification** when the system asks for confirmation
5. **Test contextual reminders**: Later say *"I'm about to call John"*

## 📖 How to Demo

### Basic Demo Flow (5 minutes)

**Step 1: Capture an Intention**
```
You: "I need to ask John about the project deadline"
System: "I'll remember to remind you to ask John about the project deadline when you next contact him."
You: "Yes, remember that"
```

**Step 2: Trigger Contextual Reminder**
```
You: "I'm about to call John"
System: "Remember, you wanted to ask John about the project deadline"
You: "Thanks!" or "Not now"
```

**Step 3: Explore Features**
- **Intentions Tab**: View all stored intentions
- **Learning Tab**: See dismissal patterns and learning data
- **Settings Tab**: Configure privacy and silence preferences
- **About Tab**: View system health and privacy status

### Advanced Demo Scenarios

**Multi-Intent Processing:**
```
You: "I need to call Sarah about dinner and also email Tom about the meeting"
System: [Processes multiple intentions sequentially]
```

**Privacy Features:**
- Check the privacy indicator (shield icon)
- View blocked requests and encryption status
- Configure data retention policies

**Silence Control:**
- Set quiet hours (e.g., 10 PM - 8 AM)
- Adjust confidence thresholds
- Enable/disable different types of interruptions

## 🏗️ Technical Architecture

### Frontend Stack
- **Next.js 16** with Turbopack for fast development
- **React 19** with TypeScript for type safety
- **Tailwind CSS** + **shadcn/ui** for modern UI components
- **Client-side only** - no server-side processing required

### Core Services

| Service | Purpose |
|---------|---------|
| `IntentionService` | Orchestrates the entire intention lifecycle |
| `SpeechRecognitionService` | Handles voice input/output |
| `SilenceController` | Manages when to interrupt vs. stay silent |
| `PrivacyController` | Enforces data protection policies |
| `DismissalTracker` | Learns from user behavior |
| `ResurfacingService` | Matches context to stored intentions |

### Data Storage
- **LocalMemoryStore** - Encrypted localStorage for intentions
- **SimpleEncryption** - Client-side data encryption
- **DataPersistenceManager** - Backup and cleanup automation

### Privacy Architecture
- **No external APIs** required (except optional ElevenLabs)
- **Encrypted local storage** for all intention data
- **Network interception** to prevent unauthorized requests
- **Data retention policies** with automatic cleanup

## 📁 Project Structure

```
├── components/
│   ├── voice-companion.tsx          # Main application component
│   ├── voice/                       # Voice interface components
│   ├── intent/                      # Intent processing UI
│   ├── memory/                      # Intention management UI
│   ├── context/                     # Resurfacing UI
│   ├── learning/                    # Dismissal learning UI
│   ├── settings/                    # Privacy/silence settings
│   └── error/                       # Error monitoring UI
├── lib/
│   ├── services/                    # Core business logic
│   ├── voice/                       # Speech recognition/synthesis
│   ├── intent/                      # Intent detection/clarification
│   ├── storage/                     # Data persistence
│   ├── privacy/                     # Privacy protection
│   ├── silence/                     # Silence management
│   ├── context/                     # Contextual matching
│   ├── learning/                    # Dismissal tracking
│   └── types/                       # TypeScript definitions
└── .kiro/specs/                     # Project specification documents
```

## 🔧 Configuration

### ElevenLabs Integration (Optional)
1. Get an API key from [ElevenLabs](https://elevenlabs.io)
2. Navigate to the **Companion** tab
3. Enter your API key in the ElevenLabs Config section
4. Enjoy enhanced text-to-speech quality

### Privacy Settings
- **Data Encryption**: Always enabled for security
- **External Transmission**: Blocked by default
- **Data Retention**: Configurable (default: 30 days)
- **Analytics**: Disabled by default

### Silence Settings
- **Global Silence**: Disable all interruptions
- **Confidence Threshold**: Minimum confidence for interruptions (default: 50%)
- **Quiet Hours**: Set time ranges for no interruptions
- **Contextual Silence**: Only interrupt with relevant context

## 🛠️ Development

### Available Scripts

```bash
# Development
pnpm run dev          # Start development server
pnpm run build        # Build for production
pnpm run start        # Start production server
pnpm run lint         # Run ESLint

# Type checking
pnpm run type-check   # Run TypeScript compiler check
```

### Key Development Principles

1. **Privacy by Design** - All data stays local
2. **Silence as Success** - Minimize interruptions
3. **Progressive Enhancement** - Works without external services
4. **Type Safety** - Comprehensive TypeScript coverage
5. **Error Recovery** - Graceful handling of all failure modes

## 🔒 Privacy & Security

### Data Protection
- ✅ **Local Storage Only** - No cloud storage or external databases
- ✅ **Client-Side Encryption** - All intentions encrypted before storage
- ✅ **No Tracking** - No analytics or user behavior tracking
- ✅ **Network Isolation** - Blocks unauthorized external requests
- ✅ **Data Retention Control** - Automatic cleanup of old data

### Browser Permissions
- **Microphone**: Required for voice input
- **Local Storage**: Required for intention persistence
- **No other permissions needed**

## 🎯 Key Differentiators

| Feature | Voice-First Intent Companion | Traditional Assistants | Task Apps |
|---------|------------------------------|------------------------|-----------|
| **Privacy** | 100% local, encrypted | Cloud-based, tracked | Varies |
| **Context Awareness** | Smart contextual reminders | Basic scheduling | Manual organization |
| **Learning** | Adapts to dismissal patterns | Limited personalization | Static |
| **Voice-Native** | Designed for natural speech | Command-based | Text-first |
| **Interruption Philosophy** | Silence as default | Always available | Notification-heavy |

## 🤝 Contributing

This project follows a specification-driven development approach. See the `.kiro/specs/` directory for detailed requirements, design, and implementation plans.

### Development Workflow
1. Review the specification documents
2. Follow the task-based implementation plan
3. Maintain privacy-first principles
4. Test voice interactions thoroughly
5. Ensure graceful error handling

## 📄 License

[Add your license here]

## 🙏 Acknowledgments

Built with modern web technologies and a focus on user privacy and natural interaction patterns.

---

**Remember**: This assistant is designed around the principle that silence is success - it only speaks when it's genuinely helpful, and it learns from your behavior to get better over time.