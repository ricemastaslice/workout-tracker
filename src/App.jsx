import { useState, useRef, useEffect } from "react"
import "./App.css"

const ANTHROPIC_API_KEY = import.meta.env.VITE_ANTHROPIC_API_KEY

const toTitleCase = (str) =>
  str.replace(/\w\S*/g, txt => txt.charAt(0).toUpperCase() + txt.slice(1).toLowerCase())

const today = () => new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })

const loadFromStorage = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback }
  catch { return fallback }
}

const toTotalSeconds = (minutes, seconds) => {
  const m = Number(minutes) || 0
  const s = Number(seconds) || 0
  return m * 60 + s
}

const formatSeconds = (totalSecs) => {
  if (!totalSecs && totalSecs !== 0) return ""
  const m = Math.floor(totalSecs / 60)
  const s = totalSecs % 60
  if (m > 0 && s > 0) return `${m} min ${s} sec`
  if (m > 0) return `${m} min`
  return `${s} sec`
}

const formatSecondsDiff = (diffSecs) => {
  const abs = Math.abs(diffSecs)
  const m = Math.floor(abs / 60)
  const s = abs % 60
  if (m > 0 && s > 0) return `${m} min ${s} sec`
  if (m > 0) return `${m} min`
  return `${s} sec`
}

const formatDurationFull = (totalSecs) => {
  const m = Math.floor(totalSecs / 60)
  const s = totalSecs % 60
  return `${m} min ${s} sec`
}

const convertValue = (val, fromUnit) => {
  const n = parseFloat(val)
  if (isNaN(n)) return 0
  switch (fromUnit) {
    case "lbs": return n * 0.453592
    case "kg": return n / 0.453592
    case "miles": return n * 1.60934
    case "km": return n / 1.60934
    default: return 0
  }
}

const PAIR_UNIT = { lbs: "kg", kg: "lbs", miles: "km", km: "miles" }

function OdometerDigit({ digit, digitHeight }) {
  const d = Number(digit)
  return (
    <span style={{ height: `${digitHeight}px`, overflow: "hidden", display: "inline-block", position: "relative" }}>
      <span style={{
        display: "flex",
        flexDirection: "column",
        transform: `translateY(-${d * digitHeight}px)`,
        transition: "transform 1s cubic-bezier(0.22, 1, 0.36, 1)"
      }}>
        {[0,1,2,3,4,5,6,7,8,9].map(n => (
          <span key={n} style={{ height: `${digitHeight}px`, lineHeight: `${digitHeight}px`, display: "flex", alignItems: "center", justifyContent: "center" }}>
            {n}
          </span>
        ))}
      </span>
    </span>
  )
}

function OdometerValue({ text, fontSize = 48 }) {
  const digitHeight = Math.round(fontSize * 1.15)
  const chars = text.split("")
  const reversedIndex = chars.map((_, i) => chars.length - 1 - i)
  return (
    <div style={{
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      fontSize: `${fontSize}px`,
      fontWeight: 700,
      fontVariantNumeric: "tabular-nums",
      color: "var(--accent)",
      letterSpacing: "1px",
      height: `${digitHeight}px`
    }}>
      {chars.map((char, i) =>
        /[0-9]/.test(char)
          ? <OdometerDigit key={`d-${reversedIndex[i]}`} digit={char} digitHeight={digitHeight} />
          : <span key={`s-${i}-${char}`} style={{ display: "inline-block" }}>{char}</span>
      )}
    </div>
  )
}

const RECENT_SHOWN = 3

const PREMADE_THEMES = [
  { id: "coffee", name: "Coffee", bg: "#443C3D", surface: "#B59B79", accent: "#E2D8CC" },
  { id: "glacier", name: "Glacier", bg: "#2A313D", surface: "#E9EDF0", accent: "#81D8D0" },
  { id: "dragon", name: "Dragon", bg: "#312520", surface: "#FFF2DF", accent: "#AE322A" },
]

const DEFAULT_DARK = { id: "dark", name: "Dark", bg: "#0f0f0f", surface: "#1a1a1a", accent: "#3b82f6" }

const applyTheme = (theme) => {
  const root = document.documentElement
  root.style.setProperty("--bg", theme.bg)
  root.style.setProperty("--surface", theme.surface)
  root.style.setProperty("--accent", theme.accent)

  const isDarkBg = isColorDark(theme.bg)
  const isDarkSurface = isColorDark(theme.surface)

  root.style.setProperty("--border", isDarkBg ? lighten(theme.bg, 20) : darken(theme.bg, 12))
  root.style.setProperty("--text-primary", isDarkBg ? "#f0f0f0" : "#1a1a1a")
  root.style.setProperty("--text-secondary", isDarkBg ? "#aaaaaa" : "#444444")
  root.style.setProperty("--text-muted", isDarkBg ? "#666666" : "#888888")
  root.style.setProperty("--text-on-surface", isDarkSurface ? "#f0f0f0" : "#1a1a1a")
  root.style.setProperty("--text-on-surface-secondary", isDarkSurface ? "#aaaaaa" : "#555555")
  root.style.setProperty("--accent-hover", darken(theme.accent, 10))
  root.style.setProperty("--success", "#22c55e")
  root.style.setProperty("--danger", "#ef4444")
}

const hexToRgb = (hex) => {
  const r = parseInt(hex.slice(1, 3), 16)
  const g = parseInt(hex.slice(3, 5), 16)
  const b = parseInt(hex.slice(5, 7), 16)
  return { r, g, b }
}

const isColorDark = (hex) => {
  const { r, g, b } = hexToRgb(hex)
  return (r * 299 + g * 587 + b * 114) / 1000 < 128
}

const lighten = (hex, amount) => {
  const { r, g, b } = hexToRgb(hex)
  return `#${[r, g, b].map(c => Math.min(255, c + amount).toString(16).padStart(2, "0")).join("")}`
}

const darken = (hex, amount) => {
  const { r, g, b } = hexToRgb(hex)
  return `#${[r, g, b].map(c => Math.max(0, c - amount).toString(16).padStart(2, "0")).join("")}`
}

const DEFAULT_CUSTOM_THEMES = [
  { id: "custom1", name: "Custom 1", bg: "#0f0f0f", surface: "#1a1a1a", accent: "#3b82f6" },
  { id: "custom2", name: "Custom 2", bg: "#0f0f0f", surface: "#1a1a1a", accent: "#3b82f6" },
  { id: "custom3", name: "Custom 3", bg: "#0f0f0f", surface: "#1a1a1a", accent: "#3b82f6" },
]

export default function App() {
  const [converterInputUnit, setConverterInputUnit] = useState("lbs")
  const [converterValue, setConverterValue] = useState("")
  const [sessionStartTime, setSessionStartTime] = useState(() => loadFromStorage("wt_session_start", null))
  const [elapsedSeconds, setElapsedSeconds] = useState(0)
  const [tab, setTab] = useState("today")
  const [entries, setEntries] = useState(() => loadFromStorage("wt_entries", []))
  const [sessions, setSessions] = useState(() => loadFromStorage("wt_sessions", []))
  const [exerciseHistory, setExerciseHistory] = useState(() => loadFromStorage("wt_exercises", []))
  const [listening, setListening] = useState(false)
  const [transcript, setTranscript] = useState("")
  const [transcriptFading, setTranscriptFading] = useState(false)
  const [status, setStatus] = useState("Tap the mic and speak your set")
  const [editingId, setEditingId] = useState(null)
  const [editForm, setEditForm] = useState({})
  const [showManualAdd, setShowManualAdd] = useState(false)
  const [showSuggestions, setShowSuggestions] = useState(false)
  const [showFinishModal, setShowFinishModal] = useState(false)
  const [sessionName, setSessionName] = useState("")
  const [expandedSession, setExpandedSession] = useState(null)
  const [showOldSessions, setShowOldSessions] = useState(false)
  const [selectedExercise, setSelectedExercise] = useState(null)
  const [showOldProgress, setShowOldProgress] = useState(false)
  const [showDrawer, setShowDrawer] = useState(false)
  const [activeThemeId, setActiveThemeId] = useState(() => loadFromStorage("wt_theme_id", "dark"))
  const [customThemes, setCustomThemes] = useState(() => loadFromStorage("wt_custom_themes", DEFAULT_CUSTOM_THEMES))
  const [manualForm, setManualForm] = useState({
    type: "strength", exercise: "", set: "", reps: "", weight: "", unit: "lbs",
    durationMinutes: "", durationSeconds: "", distance: "", distanceUnit: "miles"
  })
  const recognitionRef = useRef(null)
  const transcriptRef = useRef("")

  useEffect(() => { localStorage.setItem("wt_entries", JSON.stringify(entries)) }, [entries])
  useEffect(() => { localStorage.setItem("wt_sessions", JSON.stringify(sessions)) }, [sessions])
  useEffect(() => { localStorage.setItem("wt_exercises", JSON.stringify(exerciseHistory)) }, [exerciseHistory])
  useEffect(() => { localStorage.setItem("wt_theme_id", JSON.stringify(activeThemeId)) }, [activeThemeId])
  useEffect(() => { localStorage.setItem("wt_custom_themes", JSON.stringify(customThemes)) }, [customThemes])
  useEffect(() => { localStorage.setItem("wt_session_start", JSON.stringify(sessionStartTime)) }, [sessionStartTime])

  useEffect(() => {
  if (!sessionStartTime) {
    const timeout = setTimeout(() => setElapsedSeconds(0), 0)
    return () => clearTimeout(timeout)
  }
  const update = () => setElapsedSeconds(Math.floor((Date.now() - sessionStartTime) / 1000))
  const timeout = setTimeout(update, 0)
  const interval = setInterval(update, 1000)
  return () => { clearTimeout(timeout); clearInterval(interval) }
}, [sessionStartTime])

  // Apply saved theme on load
  useEffect(() => {
    const all = [DEFAULT_DARK, ...PREMADE_THEMES, ...customThemes]
    const saved = all.find(t => t.id === activeThemeId)
    if (saved) applyTheme(saved)
  }, [activeThemeId, customThemes])

  const handleApplyTheme = (theme) => {
    applyTheme(theme)
    setActiveThemeId(theme.id)
  }

  const updateCustomTheme = (idx, field, value) => {
    setCustomThemes(prev => {
      const updated = [...prev]
      updated[idx] = { ...updated[idx], [field]: value }
      if (activeThemeId === updated[idx].id) applyTheme(updated[idx])
      return updated
    })
  }

  const normalizeExercise = (name) => toTitleCase(name.trim())

  const addToHistory = (name) => {
    const normalized = normalizeExercise(name)
    setExerciseHistory(prev => prev.includes(normalized) ? prev : [normalized, ...prev])
  }

  const parseWithClaude = async (text) => {
    setStatus("Parsing...")
    try {
      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": ANTHROPIC_API_KEY,
          "anthropic-version": "2023-06-01",
          "anthropic-dangerous-direct-browser-access": "true"
        },
        body: JSON.stringify({
          model: "claude-sonnet-4-6",
          max_tokens: 1000,
          messages: [{
            role: "user",
            content: `Extract workout data from this voice input. Determine the workout type and return ONLY a raw JSON object with no markdown, no backticks, no explanation.

If it is a weighted or bodyweight exercise (bench press, pushups, pullups, squats, etc):
{ "type": "strength", "exercise": string, "set": number, "reps": number, "weight": number, "unit": "lbs" or "kg" }

If it is a cardio exercise (treadmill, bike, cycling, rowing, etc):
{ "type": "cardio", "exercise": string, "durationSeconds": number (total seconds), "distance": number or null, "distanceUnit": "miles" or "km" or null }

If it is a timed exercise (plank, wall sit, dead hang, etc):
{ "type": "timed", "exercise": string, "durationSeconds": number (total seconds) }

Voice input: "${text}"`
          }]
        })
      })
      const data = await response.json()
      const raw = data.content[0].text
      const clean = raw.replace(/```json|```/g, "").trim()
      const parsed = JSON.parse(clean)
      const entry = { ...parsed, exercise: normalizeExercise(parsed.exercise), date: today(), id: Date.now() }
      addToHistory(entry.exercise)
      setEntries(prev => [...prev, entry])
      setSessionStartTime(prev => prev ?? Date.now())
      setStatus("Tap the mic and speak your set")
    } catch {
      setStatus("Could not parse. Try again.")
    }
  }

  const startListening = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SpeechRecognition) { setStatus("Use Chrome for voice input."); return }
    transcriptRef.current = ""
    setTranscript("")
    const recognition = new SpeechRecognition()
    recognitionRef.current = recognition
    recognition.lang = "en-US"
    recognition.interimResults = false
    recognition.continuous = true
    recognition.onstart = () => { setListening(true); setStatus("Listening — tap Stop when done") }
    recognition.onresult = (e) => {
      const text = Array.from(e.results).map(r => r[0].transcript).join(" ")
      transcriptRef.current = text
      setTranscript(text)
    }
    recognition.onerror = () => { setListening(false); setStatus("Mic error. Try again.") }
    recognition.start()
  }

  const stopListening = () => {
    if (recognitionRef.current) {
      recognitionRef.current.onend = () => {
        setListening(false)
        const finalTranscript = transcriptRef.current
        if (finalTranscript?.trim()) {
          parseWithClaude(finalTranscript)
          setTimeout(() => setTranscriptFading(true), 4200)
          setTimeout(() => { setTranscript(""); setTranscriptFading(false) }, 5000)
        } else {
          setStatus("Tap the mic and speak your set")
        }
        transcriptRef.current = ""
      }
      recognitionRef.current.stop()
    }
  }

  const deleteEntry = (id) => setEntries(prev => prev.filter(e => e.id !== id))

  const startEdit = (entry) => {
    const mins = entry.durationSeconds != null ? Math.floor(entry.durationSeconds / 60) : ""
    const secs = entry.durationSeconds != null ? entry.durationSeconds % 60 : ""
    setEditingId(entry.id)
    setEditForm({ ...entry, durationMinutes: mins, durationSeconds: secs })
  }

  const saveEdit = () => {
    const updated = { ...editForm }
    if (editForm.type === "cardio" || editForm.type === "timed") {
      updated.durationSeconds = toTotalSeconds(editForm.durationMinutes, editForm.durationSeconds)
    }
    setEntries(prev => prev.map(e => e.id === editingId ? { ...updated, id: editingId } : e))
    setEditingId(null); setEditForm({})
  }

  const cancelEdit = () => { setEditingId(null); setEditForm({}) }

  const openManualAdd = (prefillExercise = "", prefillType = "strength") => {
    setManualForm({
      type: prefillType, exercise: prefillExercise, set: "", reps: "", weight: "",
      unit: "lbs", durationMinutes: "", durationSeconds: "", distance: "", distanceUnit: "miles"
    })
    setShowManualAdd(true)
    setShowSuggestions(false)
  }

  const handleManualAdd = () => {
    if (!manualForm.exercise.trim()) return
    const normalized = normalizeExercise(manualForm.exercise)
    const entry = {
      ...manualForm,
      exercise: normalized,
      set: manualForm.set ? Number(manualForm.set) : undefined,
      reps: manualForm.reps ? Number(manualForm.reps) : undefined,
      weight: manualForm.weight ? Number(manualForm.weight) : 0,
      durationSeconds: toTotalSeconds(manualForm.durationMinutes, manualForm.durationSeconds),
      distance: manualForm.distance ? Number(manualForm.distance) : null,
      date: today(),
      id: Date.now()
    }
    addToHistory(normalized)
    setEntries(prev => [...prev, entry])
    setSessionStartTime(prev => prev ?? Date.now())
    setManualForm({ type: "strength", exercise: "", set: "", reps: "", weight: "", unit: "lbs", durationMinutes: "", durationSeconds: "", distance: "", distanceUnit: "miles" })
    setShowManualAdd(false)
  }

  const finishSession = () => {
  if (!sessionName.trim() || entries.length === 0) return
  const workoutDurationSeconds = sessionStartTime ? Math.floor((Date.now() - sessionStartTime) / 1000) : 0
  const session = { id: Date.now(), name: sessionName.trim(), date: today(), entries: [...entries], workoutDurationSeconds }
  setSessions(prev => [session, ...prev])
  setEntries([])
  setSessionName("")
  setSessionStartTime(null)
  setShowFinishModal(false)
  setTab("history")
}

  const filteredSuggestions = exerciseHistory.filter(e =>
    e.toLowerCase().includes(manualForm.exercise.toLowerCase()) && manualForm.exercise.length > 0
  )

  const renderEntryDisplay = (entry) => {
    if (entry.type === "cardio") {
      const dur = entry.durationSeconds != null ? formatSeconds(entry.durationSeconds) : ""
      return `${dur}${entry.distance ? ` · ${entry.distance} ${entry.distanceUnit}` : ""}`
    }
    if (entry.type === "timed") return entry.durationSeconds != null ? formatSeconds(entry.durationSeconds) : ""
    return `Set ${entry.set} · ${entry.reps} reps${entry.weight > 0 ? ` · ${entry.weight} ${entry.unit}` : ""}`
  }

  const groupedEntries = entries.reduce((acc, entry) => {
    const key = entry.exercise || "Unknown"
    if (!acc[key]) acc[key] = []
    acc[key].push(entry)
    return acc
  }, {})

  const allExercises = [...new Set(sessions.flatMap(s => s.entries.map(e => e.exercise)))]

  const getProgressData = (exerciseName) => {
    return sessions
      .filter(s => s.entries.some(e => e.exercise === exerciseName))
      .slice(0, 10).reverse()
      .map((session, idx, arr) => {
        const sets = session.entries.filter(e => e.exercise === exerciseName).sort((a, b) => (a.set || 0) - (b.set || 0))
        const prevSession = idx > 0 ? arr[idx - 1] : null
        const prevSets = prevSession ? prevSession.entries.filter(e => e.exercise === exerciseName).sort((a, b) => (a.set || 0) - (b.set || 0)) : []
        return { session, sets, prevSets, isFirst: idx === 0 }
      })
  }

  const compareIndicator = (curr, prev, formatter) => {
    if (prev === undefined || prev === null) return null
    const diff = curr - prev
    if (diff > 0) return <span className="indicator up">↑ {formatter ? formatter(diff) : diff}</span>
    if (diff < 0) return <span className="indicator down">↓ {formatter ? formatter(Math.abs(diff)) : Math.abs(diff)}</span>
    return <span className="indicator same">—</span>
  }

  const renderProgressIndicators = (set, prev) => {
    if (set.type === "strength") return (
      <div className="progress-indicators">
        <div className="progress-indicator-group">
          <span className="indicator-label">reps</span>
          {prev ? compareIndicator(set.reps, prev.reps, null) : <span className="indicator new">first</span>}
        </div>
        {set.weight > 0 && (
          <div className="progress-indicator-group">
            <span className="indicator-label">weight</span>
            {prev ? compareIndicator(set.weight, prev.weight, null) : <span className="indicator new">first</span>}
          </div>
        )}
      </div>
    )
    if (set.type === "cardio") return (
      <div className="progress-indicators">
        <div className="progress-indicator-group">
          <span className="indicator-label">duration</span>
          {prev ? compareIndicator(set.durationSeconds, prev.durationSeconds, formatSecondsDiff) : <span className="indicator new">first</span>}
        </div>
        {set.distance != null && (
          <div className="progress-indicator-group">
            <span className="indicator-label">distance</span>
            {prev ? compareIndicator(set.distance, prev.distance, null) : <span className="indicator new">first</span>}
          </div>
        )}
      </div>
    )
    if (set.type === "timed") return (
      <div className="progress-indicators">
        <div className="progress-indicator-group">
          <span className="indicator-label">duration</span>
          {prev ? compareIndicator(set.durationSeconds, prev.durationSeconds, formatSecondsDiff) : <span className="indicator new">first</span>}
        </div>
      </div>
    )
    return null
  }

  const renderDurationInputs = (form, setForm) => (
    <div className="form-row">
      <span className="form-label">Duration</span>
      <input className="form-input short" type="number" min="0" value={form.durationMinutes}
        onChange={e => setForm({ ...form, durationMinutes: e.target.value })}
        onBlur={e => setForm({ ...form, durationMinutes: Math.max(0, Number(e.target.value)) })} placeholder="0" />
      <span style={{ color: "var(--text-muted)", fontSize: "12px" }}>min</span>
      <input className="form-input short" type="number" min="0" max="59" value={form.durationSeconds}
        onChange={e => setForm({ ...form, durationSeconds: e.target.value })}
        onBlur={e => setForm({ ...form, durationSeconds: Math.min(59, Math.max(0, Number(e.target.value))) })} placeholder="0" />
      <span style={{ color: "var(--text-muted)", fontSize: "12px" }}>sec</span>
    </div>
  )

  const renderEditForm = (entry) => (
    <div className="edit-form">
      <div className="form-row">
        <span className="form-label">Exercise</span>
        <input className="form-input" value={editForm.exercise || ""} onChange={e => setEditForm({ ...editForm, exercise: e.target.value })} />
      </div>
      {entry.type === "strength" && <>
        <div className="form-row">
          <span className="form-label">Set</span>
          <input className="form-input short" type="number" min="0" value={editForm.set || ""} onChange={e => setEditForm({ ...editForm, set: Number(e.target.value) })} onBlur={e => setEditForm({ ...editForm, set: Math.max(0, Number(e.target.value)) })} />
        </div>
        <div className="form-row">
          <span className="form-label">Reps</span>
          <input className="form-input short" type="number" min="0" value={editForm.reps || ""} onChange={e => setEditForm({ ...editForm, reps: Number(e.target.value) })} onBlur={e => setEditForm({ ...editForm, reps: Math.max(0, Number(e.target.value)) })} />
        </div>
        <div className="form-row">
          <span className="form-label">Weight</span>
          <input className="form-input short" type="number" min="0" value={editForm.weight || ""} onChange={e => setEditForm({ ...editForm, weight: Number(e.target.value) })} onBlur={e => setEditForm({ ...editForm, weight: Math.max(0, Number(e.target.value)) })} />
          <select className="form-select" value={editForm.unit || "lbs"} onChange={e => setEditForm({ ...editForm, unit: e.target.value })}>
            <option value="lbs">lbs</option>
            <option value="kg">kg</option>
          </select>
        </div>
      </>}
      {(entry.type === "cardio" || entry.type === "timed") && renderDurationInputs(editForm, setEditForm)}
      {entry.type === "cardio" && (
        <div className="form-row">
          <span className="form-label">Distance</span>
          <input className="form-input short" type="number" min="0" value={editForm.distance || ""} onChange={e => setEditForm({ ...editForm, distance: Number(e.target.value) })} onBlur={e => setEditForm({ ...editForm, distance: Math.max(0, Number(e.target.value)) })} />
          <select className="form-select" value={editForm.distanceUnit || "miles"} onChange={e => setEditForm({ ...editForm, distanceUnit: e.target.value })}>
            <option value="miles">miles</option>
            <option value="km">km</option>
          </select>
        </div>
      )}
      <div className="form-actions">
        <button className="btn-primary" onClick={saveEdit}>Save</button>
        <button className="btn-ghost" onClick={cancelEdit}>Cancel</button>
      </div>
    </div>
  )

  const renderManualForm = () => (
    <div className="manual-form">
      <h3>Add Entry</h3>
      <div className="form-row">
        <span className="form-label">Type</span>
        <select className="form-select" value={manualForm.type} onChange={e => setManualForm({ ...manualForm, type: e.target.value })}>
          <option value="strength">Strength</option>
          <option value="cardio">Cardio</option>
          <option value="timed">Timed</option>
        </select>
      </div>
      <div className="form-row">
        <span className="form-label">Exercise</span>
        <div className="input-wrapper">
          <input className="form-input" value={manualForm.exercise}
            onChange={e => { setManualForm({ ...manualForm, exercise: e.target.value }); setShowSuggestions(true) }}
            onFocus={() => setShowSuggestions(true)}
            onBlur={() => setTimeout(() => setShowSuggestions(false), 150)}
            placeholder="e.g. Bench Press" />
          {showSuggestions && filteredSuggestions.length > 0 && (
            <div className="suggestions-list">
              {filteredSuggestions.map(s => (
                <div key={s} className="suggestion-item" onMouseDown={() => { setManualForm({ ...manualForm, exercise: s }); setShowSuggestions(false) }}>{s}</div>
              ))}
            </div>
          )}
        </div>
      </div>
      {manualForm.type === "strength" && <>
        <div className="form-row">
          <span className="form-label">Set</span>
          <input className="form-input short" type="number" min="0" value={manualForm.set} onChange={e => setManualForm({ ...manualForm, set: e.target.value })} onBlur={e => setManualForm({ ...manualForm, set: Math.max(0, Number(e.target.value)) })} />
        </div>
        <div className="form-row">
          <span className="form-label">Reps</span>
          <input className="form-input short" type="number" min="0" value={manualForm.reps} onChange={e => setManualForm({ ...manualForm, reps: e.target.value })} onBlur={e => setManualForm({ ...manualForm, reps: Math.max(0, Number(e.target.value)) })} />
        </div>
        <div className="form-row">
          <span className="form-label">Weight</span>
          <input className="form-input short" type="number" min="0" value={manualForm.weight} onChange={e => setManualForm({ ...manualForm, weight: e.target.value })} onBlur={e => setManualForm({ ...manualForm, weight: Math.max(0, Number(e.target.value)) })} />
          <select className="form-select" value={manualForm.unit} onChange={e => setManualForm({ ...manualForm, unit: e.target.value })}>
            <option value="lbs">lbs</option>
            <option value="kg">kg</option>
          </select>
        </div>
      </>}
      {(manualForm.type === "cardio" || manualForm.type === "timed") && renderDurationInputs(manualForm, setManualForm)}
      {manualForm.type === "cardio" && (
        <div className="form-row">
          <span className="form-label">Distance</span>
          <input className="form-input short" type="number" min="0" value={manualForm.distance} onChange={e => setManualForm({ ...manualForm, distance: e.target.value })} onBlur={e => setManualForm({ ...manualForm, distance: Math.max(0, Number(e.target.value)) })} />
          <select className="form-select" value={manualForm.distanceUnit} onChange={e => setManualForm({ ...manualForm, distanceUnit: e.target.value })}>
            <option value="miles">miles</option>
            <option value="km">km</option>
          </select>
        </div>
      )}
      <div className="form-actions">
        <button className="btn-primary" onClick={handleManualAdd}>Add Entry</button>
        <button className="btn-ghost" onClick={() => setShowManualAdd(false)}>Cancel</button>
      </div>
    </div>
  )

  const renderSessionCard = (session) => (
    <div className="session-card" key={session.id} onClick={() => setExpandedSession(expandedSession === session.id ? null : session.id)}>
      <div className="session-card-header">
        <div className="session-card-left">
          <div className="session-name">{session.name}</div>
          <div className="session-date">{session.date}</div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <div className="session-meta">
            {session.entries.length} sets
            {session.workoutDurationSeconds != null && <><br />{formatDurationFull(session.workoutDurationSeconds)}</>}
          </div>
          <div className={`session-expand-icon ${expandedSession === session.id ? "open" : ""}`}>▼</div>
        </div>
      </div>
      {expandedSession === session.id && (
        <div className="session-detail">
          {Object.entries(session.entries.reduce((acc, e) => {
            if (!acc[e.exercise]) acc[e.exercise] = []
            acc[e.exercise].push(e)
            return acc
          }, {})).map(([exName, exSets]) => (
            <div className="session-exercise-row" key={exName}>
              <div className="session-exercise-name">{exName}</div>
              {[...exSets].sort((a, b) => (a.set || 0) - (b.set || 0)).map(s => (
                <div className="session-set-line" key={s.id}>{renderEntryDisplay(s)}</div>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  )

  const recentSessions = sessions.slice(0, RECENT_SHOWN)
  const olderSessions = sessions.slice(RECENT_SHOWN)
  const progressData = selectedExercise ? getProgressData(selectedExercise) : []
  const recentProgress = progressData.slice(-RECENT_SHOWN)
  const olderProgress = progressData.slice(0, progressData.length - RECENT_SHOWN)

  const navigateTo = (newTab) => { setTab(newTab); setShowDrawer(false) }

  return (
    <div className="app">

      {/* ── TOP BAR ── */}
      <div className="top-bar">
        <button className="hamburger-btn" onClick={() => setShowDrawer(true)}>
          <div className="hamburger-line" />
          <div className="hamburger-line" />
          <div className="hamburger-line" />
        </button>
      </div>

      {/* ── TODAY ── */}
      {tab === "today" && (
        <div className="page" key="today">
          <div className="page-title">Today</div>
          <div className="page-subtitle">{today()}</div>
          <div className="controls">
            <button className={`mic-btn ${listening ? "listening" : ""}`} onClick={listening ? stopListening : startListening}>
              {listening ? "Stop" : "Add by Speech"}
            </button>
            <button className="manual-btn" disabled={listening} onClick={() => { if (!listening) { showManualAdd ? setShowManualAdd(false) : openManualAdd() } }}>
              Add Manually
            </button>
          </div>
          <div className="status-text">{status}</div>
          {transcript && <div className={`transcript-text ${transcriptFading ? "transcript-fade" : ""}`}>"{transcript}"</div>}
          {showManualAdd && renderManualForm()}
          <hr className="section-label-divider" />
          {entries.length > 0 && (
            <div className="workout-timer">
              <OdometerValue
                text={`${String(Math.floor(elapsedSeconds / 60)).padStart(2, "0")}:${String(elapsedSeconds % 60).padStart(2, "0")}`}
                fontSize={40}
              />
            </div>
          )}
          <div className="section-label">By Exercise</div>
          {Object.keys(groupedEntries).length === 0
            ? <div className="empty-state">Log your first set to get started</div>
            : Object.entries(groupedEntries).map(([exercise, sets]) => (
                <div className="exercise-card" key={exercise}>
                  <div className="exercise-card-header">
                    <div className="exercise-card-title">{exercise}</div>
                    <button className="add-set-btn" onClick={() => openManualAdd(exercise, sets[0]?.type || "strength")}>+ Add Set</button>
                  </div>
                  <div className="exercise-card-sets">
                    {[...sets].sort((a, b) => (a.set || 0) - (b.set || 0)).map(entry => (
                      <div className="set-row" key={entry.id}>
                        {editingId === entry.id ? renderEditForm(entry) : <>
                          <div><div className="set-detail">{renderEntryDisplay(entry)}</div></div>
                          <div className="entry-actions">
                            <button className="action-btn" onClick={() => startEdit(entry)}>Edit</button>
                            <button className="action-btn delete" onClick={() => deleteEntry(entry.id)}>Delete</button>
                          </div>
                        </>}
                      </div>
                    ))}
                  </div>
                </div>
              ))
          }
          {entries.length > 0 && (
            <button className="btn-finish" onClick={() => setShowFinishModal(true)}>
              Finish Workout
            </button>
          )}
        </div>
      )}

      {/* ── LOG ── */}
      {tab === "log" && (
        <div className="page" key="log">
          <div className="page-title">Session Log</div>
          <div className="page-subtitle">Everything logged today</div>
          {entries.length === 0
            ? <div className="empty-state">Nothing logged yet today</div>
            : <div className="entry-list">
                {entries.map(entry => (
                  <div className="entry-row" key={entry.id}>
                    {editingId === entry.id ? renderEditForm(entry) : <>
                      <div className="entry-main">
                        <div className="entry-exercise">{entry.exercise}</div>
                        <div className="entry-detail">{renderEntryDisplay(entry)}</div>
                      </div>
                      <div className="entry-actions">
                        <button className="action-btn" onClick={() => startEdit(entry)}>Edit</button>
                        <button className="action-btn delete" onClick={() => deleteEntry(entry.id)}>Delete</button>
                      </div>
                    </>}
                  </div>
                ))}
              </div>
          }
        </div>
      )}

      {/* ── HISTORY ── */}
      {tab === "history" && (
        <div className="page" key="history">
          <div className="page-title">History</div>
          <div className="page-subtitle">Your past sessions</div>
          {sessions.length === 0
            ? <div className="empty-state">No sessions saved yet.<br />Finish a workout to see it here.</div>
            : <div style={{ width: "100%" }}>
                {recentSessions.map(renderSessionCard)}
                {olderSessions.length > 0 && <>
                  <button className="collapse-toggle" onClick={() => setShowOldSessions(p => !p)}>
                    {showOldSessions ? "▲ Hide older sessions" : `▼ Show ${olderSessions.length} older session${olderSessions.length > 1 ? "s" : ""}`}
                  </button>
                  {showOldSessions && <div className="collapse-section">{olderSessions.map(renderSessionCard)}</div>}
                </>}
              </div>
          }
        </div>
      )}

      {/* ── PROGRESS ── */}
      {tab === "progress" && (
        <div className="page" key="progress">
          <div className="page-title">Progress</div>
          <div className="page-subtitle">Track improvement over time</div>
          {allExercises.length === 0
            ? <div className="empty-state">Complete a few sessions<br />to see your progress here.</div>
            : <>
                <div className="section-label">Pick an exercise</div>
                <div style={{ display: "flex", justifyContent: "center", marginBottom: "20px" }}>
                  <select className="form-select" value={selectedExercise || ""}
                    onChange={e => { setSelectedExercise(e.target.value || null); setShowOldProgress(false) }}
                    style={{ width: "100%", padding: "10px 12px", fontSize: "14px" }}>
                    <option value="">Select an exercise...</option>
                    {allExercises.map(ex => <option key={ex} value={ex}>{ex}</option>)}
                  </select>
                </div>
                {selectedExercise && <>
                  {olderProgress.length > 0 && <>
                    <button className="collapse-toggle" onClick={() => setShowOldProgress(p => !p)}>
                      {showOldProgress ? "▲ Hide older sessions" : `▼ Show ${olderProgress.length} older session${olderProgress.length > 1 ? "s" : ""}`}
                    </button>
                    {showOldProgress && (
                      <div className="collapse-section">
                        {olderProgress.map(({ session, sets, prevSets, isFirst }) => (
                          <div className="progress-session" key={session.id}>
                            <div className="progress-session-title">{session.name} · {session.date}</div>
                            {sets.map((set, setIdx) => {
                              const prev = isFirst ? null : prevSets[setIdx]
                              return (
                                <div className="progress-set-row" key={set.id} style={{ animationDelay: `${setIdx * 0.05}s` }}>
                                  <div className="progress-set-label">{renderEntryDisplay(set)}</div>
                                  {renderProgressIndicators(set, prev)}
                                </div>
                              )
                            })}
                          </div>
                        ))}
                      </div>
                    )}
                  </>}
                  {recentProgress.map(({ session, sets, prevSets, isFirst }) => (
                    <div className="progress-session" key={session.id}>
                      <div className="progress-session-title">{session.name} · {session.date}</div>
                      {sets.map((set, setIdx) => {
                        const prev = isFirst ? null : prevSets[setIdx]
                        return (
                          <div className="progress-set-row" key={set.id} style={{ animationDelay: `${setIdx * 0.05}s` }}>
                            <div className="progress-set-label">{renderEntryDisplay(set)}</div>
                            {renderProgressIndicators(set, prev)}
                          </div>
                        )
                      })}
                    </div>
                  ))}
                </>}
              </>
          }
        </div>
      )}

      {tab === "convert" && (
        <div className="page" key="convert">
          <div className="page-title">Convert</div>
          <div className="page-subtitle">Quick unit conversion</div>
          <div className="converter-display">
            <OdometerValue text={convertValue(converterValue, converterInputUnit).toFixed(2)} fontSize={48} />
            <span className="converter-unit-label">{PAIR_UNIT[converterInputUnit]}</span>
          </div>
          <div className="converter-unit-group">
            <div className="converter-group-label">Weight</div>
            <div className="converter-btn-row">
              <button className={`converter-unit-btn ${converterInputUnit === "lbs" ? "active" : ""}`} onClick={() => { setConverterInputUnit("lbs"); setConverterValue("") }}>Lbs</button>
              <button className={`converter-unit-btn ${converterInputUnit === "kg" ? "active" : ""}`} onClick={() => { setConverterInputUnit("kg"); setConverterValue("") }}>Kg</button>
            </div>
          </div>
          <div className="converter-unit-group">
            <div className="converter-group-label">Distance</div>
            <div className="converter-btn-row">
              <button className={`converter-unit-btn ${converterInputUnit === "miles" ? "active" : ""}`} onClick={() => { setConverterInputUnit("miles"); setConverterValue("") }}>Miles</button>
              <button className={`converter-unit-btn ${converterInputUnit === "km" ? "active" : ""}`} onClick={() => { setConverterInputUnit("km"); setConverterValue("") }}>Km</button>
            </div>
          </div>
          <div className="form-row" style={{ marginTop: "20px" }}>
            <span className="form-label" style={{ textTransform: "capitalize", color: "var(--text-secondary)" }}>Enter {converterInputUnit}</span>
            <input className="form-input" type="number" value={converterValue} onChange={e => setConverterValue(e.target.value)} placeholder="0" />
          </div>
        </div>
      )}

      {/* ── FINISH MODAL ── */}
      {showFinishModal && (
        <div className="modal-overlay" onClick={(e) => { if (e.target.className === "modal-overlay") setShowFinishModal(false) }}>
          <div className="modal">
            <h3>Save Session</h3>
            <p>Give today's workout a name</p>
            <div className="form-row">
              <input className="form-input" value={sessionName} onChange={e => setSessionName(e.target.value)}
                placeholder="e.g. Push Day, Leg Day..." autoFocus
                onKeyDown={e => { if (e.key === "Enter") finishSession() }} />
            </div>
            <div className="modal-actions">
              <button className="btn-primary" onClick={finishSession} disabled={!sessionName.trim()}>Save & Finish</button>
              <button className="btn-ghost" onClick={() => setShowFinishModal(false)}>Cancel</button>
            </div>
          </div>
        </div>
      )}

      {/* ── DRAWER ── */}
      {showDrawer && (
        <>
          <div className="drawer-overlay" onClick={() => setShowDrawer(false)} />
          <div className="drawer">
            <div className="drawer-header">
              <div className="drawer-title">Menu</div>
              <button className="drawer-close" onClick={() => setShowDrawer(false)}>✕</button>
            </div>

            {/* Navigation */}
            <div className="drawer-section">
              <div className="drawer-section-title">Navigate</div>
              {[
                { id: "today", label: "Today" },
                { id: "log", label: "Session Log" },
                { id: "history", label: "History" },
                { id: "progress", label: "Progress" },
                { id: "convert", label: "Convert" },
              ].map(item => (
                <button key={item.id} className={`drawer-nav-btn ${tab === item.id ? "active" : ""}`} onClick={() => navigateTo(item.id)}>
                  {item.label}
                </button>
              ))}
            </div>

            {/* Premade Themes */}
            <div className="drawer-section">
              <div className="drawer-section-title">Themes</div>
              <div className="theme-grid">
                {/* Default Dark */}
                <div className={`theme-swatch ${activeThemeId === "dark" ? "active" : ""}`} onClick={() => handleApplyTheme(DEFAULT_DARK)}>
                  <div className="swatch-preview">
                    <div className="swatch-60" style={{ background: DEFAULT_DARK.bg }} />
                    <div className="swatch-30" style={{ background: DEFAULT_DARK.surface }} />
                    <div className="swatch-10" style={{ background: DEFAULT_DARK.accent }} />
                  </div>
                  <div className="swatch-label">Dark</div>
                </div>
                {PREMADE_THEMES.map(theme => (
                  <div key={theme.id} className={`theme-swatch ${activeThemeId === theme.id ? "active" : ""}`} onClick={() => handleApplyTheme(theme)}>
                    <div className="swatch-preview">
                      <div className="swatch-60" style={{ background: theme.bg }} />
                      <div className="swatch-30" style={{ background: theme.surface }} />
                      <div className="swatch-10" style={{ background: theme.accent }} />
                    </div>
                    <div className="swatch-label">{theme.name}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Custom Themes */}
            <div className="drawer-section">
              <div className="drawer-section-title">Custom Themes</div>
              {customThemes.map((theme, idx) => (
                <div key={theme.id} className="custom-theme-slot">
                  <div className="custom-theme-header">
                    <input
                      className="custom-theme-name-input"
                      value={theme.name}
                      onChange={e => updateCustomTheme(idx, "name", e.target.value)}
                      placeholder="Theme name" />
                  </div>
                  {[
                    { field: "bg", label: "60%" },
                    { field: "surface", label: "30%" },
                    { field: "accent", label: "10%" },
                  ].map(({ field, label }) => (
                    <div key={field} className="custom-color-row">
                      <span className="custom-color-label">{label}</span>
                      <div className="color-picker-wrapper">
                        <input type="color" value={theme[field]}
                          onChange={e => updateCustomTheme(idx, field, e.target.value)} />
                      </div>
                      <input className="color-hex-input" value={theme[field]}
                        onChange={e => { if (/^#[0-9A-Fa-f]{0,6}$/.test(e.target.value)) updateCustomTheme(idx, field, e.target.value) }}
                        placeholder="#000000" />
                    </div>
                  ))}
                  <button
                    className={`btn-apply-theme ${activeThemeId === theme.id ? "active-theme" : ""}`}
                    onClick={() => handleApplyTheme(theme)}>
                    {activeThemeId === theme.id ? "✓ Applied" : "Apply Theme"}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  )
}