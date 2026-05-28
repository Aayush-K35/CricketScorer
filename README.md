# 🏏 CricketScorer

<p align="center">
  <img src="./assets/images/icon.png" width="120" alt="CricketScorer App Icon" />
</p>

<p align="center">
  <strong>A premium, fully-offline cricket scoring app for Android</strong><br/>
  Built with React Native + Expo · No ads · No cloud · No compromises
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Platform-Android-3DDC84?style=for-the-badge&logo=android&logoColor=white" alt="Platform: Android" />
  <img src="https://img.shields.io/badge/React_Native-0.81-61DAFB?style=for-the-badge&logo=react&logoColor=black" alt="React Native 0.81" />
  <img src="https://img.shields.io/badge/Expo-SDK_54-000020?style=for-the-badge&logo=expo&logoColor=white" alt="Expo SDK 54" />
  <img src="https://img.shields.io/badge/TypeScript-5.9-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript 5.9" />
  <img src="https://img.shields.io/badge/Built_in-~3_Weeks-FF6B35?style=for-the-badge" alt="Built in ~3 weeks" />
</p>

---

## 📖 About

**CricketScorer** is a feature-rich, offline-first cricket scoring application built for Android. It was developed from scratch over approximately **3 weeks** — started on **April 18, 2026** and completed in the **first week of May 2026**.

The app was built to provide a genuinely professional scoring experience for local and amateur cricket matches — with no internet dependency, no ads, and no data sent to any server. Everything lives on-device.

---

## ✨ Features

### 🎯 Core Scoring
- **Live Scoring Keypad** — Tap to record runs (0–6), boundaries, wides, no-balls, byes, and leg-byes
- **Dynamic Innings Context** — Automatically detects 1st vs 2nd innings, calculates target, required runs, and required run rate
- **Mandatory Bowler Selection** — Prompts for a new bowler at every over end, blocking scoring until confirmed
- **Concurrency Lock** — Debounce guard prevents double-scoring on rapid taps

### 💾 Persistence & Reliability
- **Auto-save on every ball** — Mid-match state is snapshotted after each delivery
- **Match History** — Stores up to 30 past matches with full scorecards
- **Wait-to-Save Flow** — After an innings or match ends, shows a confirmation banner so you can undo the last ball before committing to history

### ↩️ Undo & Corrections
- **Full Undo Stack** — Snapshot-based undo lets you instantly correct any mistake
- **Match Edit Modal** — Rename players, adjust overs mid-game; change toss decision if no balls have been bowled yet

### 🔄 Strike & Batting Logic
- **Automatic Strike Rotation** — Swaps strike on odd runs, end of over, and wickets
- **Detailed Dismissals** — Records caught, run-out, and stumped with fielder names; handles c&b (caught & bowled) automatically

### 📊 Analytics & Export
- **Worm Chart** — Side-by-side SVG cumulative run comparison for both innings with wicket dot markers and custom team colour theming
- **PDF Scorecard Export** — Beautiful multi-page A4 PDF with cover page, batting & bowling tables, extras breakdown, fall of wickets, and team colour theming — shareable or printable via the system share sheet
- **Team Colour Picker** — Preset colour swatches on the summary screen; colours propagate to both the worm chart and the exported PDF

### 🎨 Design & UX
- **Dark / Light Mode** — Full theme toggle, persisted across sessions
- **Haptic Feedback** — Vibration on boundaries, wickets, and over completion (toggleable in Settings)
- **Super Over** — Tie resolution: automatically prompts for a super over when scores are level at the end of a match
- **Detailed Scorecard** — Professional batting and bowling tables for both innings, accessible mid-match

---

## 🛠 Tech Stack

| Layer          | Technology                                                       |
| -------------- | ---------------------------------------------------------------- |
| **Framework**  | React Native 0.81 + Expo SDK 54                                  |
| **Language**   | TypeScript 5.9                                                   |
| **Navigation** | `@react-navigation/stack` + `@react-navigation/bottom-tabs`      |
| **State**      | React Context + `useReducer`                                     |
| **Persistence**| `@react-native-async-storage/async-storage`                      |
| **Animations** | `react-native-reanimated` v4                                     |
| **Haptics**    | `expo-haptics` (graceful fallback if unavailable)                |
| **Icons**      | `@expo/vector-icons`                                             |
| **Charts**     | `react-native-svg`                                               |
| **PDF Export** | `expo-print` + `expo-sharing`                                    |
| **Build**      | EAS CLI with `--local` flag                                      |

---

## 📁 Project Structure

```
CricketScorer/
├── App.tsx                          # App entry point & navigation root
├── app.json                         # Expo configuration
├── package.json
├── tsconfig.json
└── src/
    ├── types/
    │   └── match.ts                 # TypeScript interfaces & all game logic types
    ├── context/
    │   ├── MatchContext.tsx          # Global match state (useReducer)
    │   └── ThemeContext.tsx          # Dark/light theme provider
    ├── components/
    │   └── WormChart.tsx             # SVG worm chart with team colour theming
    ├── utils/
    │   ├── theme.ts                  # Design tokens & colour palette
    │   └── ScorecardPDF.ts          # PDF scorecard generator (expo-print)
    └── screens/
        ├── SetupScreen.tsx           # Match setup (teams, overs, extras settings)
        ├── TossScreen.tsx            # Animated coin flip toss
        ├── PlayerSelectionScreen.tsx # Opener & first bowler entry
        ├── ScoringScreen.tsx         # Live scoring UI (main screen)
        ├── HistoryScreen.tsx         # Past matches list & scorecard viewer
        ├── SettingsScreen.tsx        # Haptics, theme, and app preferences
        └── SummaryScreens.tsx        # Innings break + match summary + worm + PDF
```

---

## ⚙️ Development Phases

This project was built in structured phases over ~3 weeks:

### Phase 1 — Core Scaffold *(Week 1)*
- [x] Type system (`src/types/match.ts`)
- [x] Stack + Bottom-tab navigation setup
- [x] `SetupScreen` — team names, overs, wide/no-ball penalty settings
- [x] `TossScreen` — animated coin flip
- [x] `PlayerSelectionScreen` — openers + first bowler entry
- [x] `ScoringScreen` — full live scoring UI
- [x] `InningsBreakScreen` — 1st innings summary + target display
- [x] `MatchSummaryScreen` — winner announcement + collapsible scorecard

### Phase 2 — Reliability & Completeness *(Week 2)*
- [x] Snapshot-based UNDO stack
- [x] Extras modal with run picker (wides, no-balls, byes, leg-byes)
- [x] Maiden over detection
- [x] Match history persistence (AsyncStorage, up to 30 matches)
- [x] Detailed dismissals (caught, run-out, stumped with fielder name; c&b logic)
- [x] Live scorecard modal mid-match
- [x] Automatic strike rotation
- [x] Mandatory bowler selection flow
- [x] Debounce/concurrency lock to prevent double-scoring
- [x] Innings completion edge-case fixes

### Phase 3 — Polish *(Week 3, early)*
- [x] Match Edit modal (rename players, adjust overs mid-game)
- [x] Haptic feedback (boundaries, wickets, over end)
- [x] Full dark/light mode with persisted preference
- [x] Wait-to-save confirmation banner
- [x] Android back button guard (prevent accidental exit mid-match)
- [x] Super Over for tied matches
- [x] History auto-save after each ball/event

### Phase 4 — Analytics & Export *(Week 3, completion — early May 2026)*
- [x] **Worm Chart** — SVG cumulative run comparison with wicket markers and team colour theming
- [x] **PDF Scorecard Export** — Multi-page A4 PDF (cover, batting table, bowling table, extras, fall of wickets)
- [x] **Team Colour Picker** — Preset swatches; colours apply to worm chart and PDF
- [x] Full integration into `SummaryScreens.tsx` with theming support

---

## 🔮 Future Enhancements (Phase 5)

- [ ] **Manhattan Chart** — Per-over bar chart showing run rate alongside the worm
- [ ] **Duckworth–Lewis** — Basic rain-interruption target recalculation
- [ ] **Squad / Player Roster** — Pre-define squads; pick players from a list instead of typing
- [ ] **Recent Teams** — Cache last 5 team names in Setup for one-tap reuse
- [ ] **Color Themes per Team** — Persist each team's accent colour in match settings
- [ ] **Custom Fonts** — `JetBrains Mono` via `expo-font` for numeric displays
- [ ] **Tally Widget** — Android home-screen widget showing live score

---

## 🚀 Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) 18+
- [Expo CLI](https://docs.expo.dev/get-started/installation/)
- Android Studio + SDK API 34+ (for emulator or local builds)
- JDK 17 with `ANDROID_HOME` environment variable set

### Run in Development

```bash
# Clone the repository
git clone https://github.com/YOUR_USERNAME/CricketScorer.git
cd CricketScorer

# Install dependencies
npm install

# Start the Expo dev server
npx expo start
```

- Press **`a`** to open on an Android Emulator
- Scan the **QR code** with the [Expo Go](https://expo.dev/client) app on a physical device

### Build a Standalone APK

```bash
# Install EAS CLI globally
npm install -g eas-cli

# Log in to your Expo account
eas login

# Build a local preview APK (requires Android Studio)
eas build --platform android --local --profile preview

# Install on a connected device
adb install <output-file>.apk
```

---

## 📄 License

This project is open source and available under the [MIT License](LICENSE).

---

<p align="center">
  Built for cricket fans everywhere · <strong>~3 weeks · April–May 2026</strong>
</p>
