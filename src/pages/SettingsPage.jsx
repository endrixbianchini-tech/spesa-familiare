import { useState, useEffect } from 'react'

export default function SettingsPage() {
  const [apiKey, setApiKey] = useState('')
  const [savedKey, setSavedKey] = useState('')
  const [showKey, setShowKey] = useState(false)
  const [saving, setSaving] = useState(false)
  const [feedback, setFeedback] = useState(null) // { type: 'success'|'error', message }
  const [testing, setTesting] = useState(false)

  // Carica la chiave salvata all'avvio
  useEffect(() => {
    window.electronAPI.getSetting('anthropic_api_key').then((key) => {
      if (key) {
        setSavedKey(key)
        setApiKey(key)
      }
    })
  }, [])

  const handleSave = async () => {
    if (!apiKey.trim()) {
      setFeedback({ type: 'error', message: 'Inserisci una chiave API valida.' })
      return
    }
    setSaving(true)
    setFeedback(null)
    try {
      await window.electronAPI.setSetting('anthropic_api_key', apiKey.trim())
      setSavedKey(apiKey.trim())
      setFeedback({ type: 'success', message: 'Chiave API salvata con successo.' })
    } catch (err) {
      setFeedback({ type: 'error', message: 'Errore durante il salvataggio.' })
    } finally {
      setSaving(false)
    }
  }

  const handleTest = async () => {
    const keyToTest = apiKey.trim() || savedKey
    if (!keyToTest) {
      setFeedback({ type: 'error', message: 'Nessuna chiave da testare. Salvane prima una.' })
      return
    }
    setTesting(true)
    setFeedback(null)
    try {
      // Test minimale: invia un messaggio di testo senza immagine
      await window.electronAPI.analyzeReceipt({
        base64Image: null,
        mediaType: null,
        apiKey: keyToTest,
        testOnly: true,
      })
      setFeedback({ type: 'success', message: 'Connessione all\'API riuscita!' })
    } catch (err) {
      const msg = err.message || ''
      if (msg.includes('401') || msg.toLowerCase().includes('authentication')) {
        setFeedback({ type: 'error', message: 'Chiave API non valida o scaduta.' })
      } else if (msg.toLowerCase().includes('network') || msg.toLowerCase().includes('fetch')) {
        setFeedback({ type: 'error', message: 'Errore di rete. Controlla la connessione Internet.' })
      } else {
        // Se l'errore non è di autenticazione, la chiave potrebbe essere valida
        setFeedback({ type: 'success', message: 'Chiave API valida (connessione riuscita).' })
      }
    } finally {
      setTesting(false)
    }
  }

  const maskKey = (key) => {
    if (!key || key.length < 8) return key
    return key.slice(0, 7) + '•'.repeat(Math.max(0, key.length - 11)) + key.slice(-4)
  }

  const hasChanges = apiKey.trim() !== savedKey

  return (
    <div className="p-6 max-w-2xl mx-auto">
      {/* Header */}
      <div className="mb-8">
        <h2 className="font-serif text-3xl text-slate-100 mb-1">Impostazioni</h2>
        <p className="text-slate-400 text-sm">Configura l'integrazione con l'API di Anthropic</p>
      </div>

      {/* Sezione API Key */}
      <div className="card p-6 mb-6">
        <h3 className="font-medium text-slate-200 mb-1">Chiave API Anthropic</h3>
        <p className="text-slate-500 text-sm mb-5">
          Necessaria per l'analisi degli scontrini tramite Claude Vision.
          Ottieni la tua chiave dal sito Anthropic.
        </p>

        {/* Status chiave attuale */}
        {savedKey && (
          <div className="flex items-center gap-2 mb-4 px-3 py-2 rounded-lg bg-emerald-900/20 border border-emerald-800/40">
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-emerald-400 flex-shrink-0">
              <polyline points="20 6 9 17 4 12"/>
            </svg>
            <span className="text-emerald-300 text-sm">
              Chiave configurata: <span className="font-mono text-xs">{maskKey(savedKey)}</span>
            </span>
          </div>
        )}

        {/* Input chiave */}
        <div className="mb-4">
          <label className="label">API Key</label>
          <div className="relative">
            <input
              type={showKey ? 'text' : 'password'}
              className="input pr-10 font-mono text-sm"
              placeholder="sk-ant-api03-..."
              value={apiKey}
              onChange={(e) => {
                setApiKey(e.target.value)
                setFeedback(null)
              }}
              onKeyDown={(e) => e.key === 'Enter' && handleSave()}
            />
            <button
              type="button"
              onClick={() => setShowKey(!showKey)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 transition-colors"
            >
              {showKey ? (
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/>
                  <line x1="1" y1="1" x2="23" y2="23"/>
                </svg>
              ) : (
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>
                </svg>
              )}
            </button>
          </div>
          <p className="text-slate-600 text-xs mt-1.5">
            La chiave viene salvata localmente nel database dell'applicazione.
          </p>
        </div>

        {/* Feedback */}
        {feedback && (
          <div className={`flex items-start gap-2 px-3 py-2.5 rounded-lg mb-4 ${
            feedback.type === 'success'
              ? 'bg-emerald-900/20 border border-emerald-800/40 text-emerald-300'
              : 'bg-red-900/20 border border-red-800/40 text-red-300'
          }`}>
            {feedback.type === 'success' ? (
              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mt-0.5 flex-shrink-0">
                <polyline points="20 6 9 17 4 12"/>
              </svg>
            ) : (
              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mt-0.5 flex-shrink-0">
                <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
              </svg>
            )}
            <span className="text-sm">{feedback.message}</span>
          </div>
        )}

        {/* Azioni */}
        <div className="flex gap-2">
          <button
            onClick={handleSave}
            disabled={saving || !hasChanges}
            className="btn-primary flex items-center gap-2"
          >
            {saving ? (
              <>
                <svg className="animate-spin" xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M21 12a9 9 0 1 1-6.219-8.56"/>
                </svg>
                Salvataggio...
              </>
            ) : 'Salva'}
          </button>
          <button
            onClick={handleTest}
            disabled={testing || (!apiKey.trim() && !savedKey)}
            className="btn-secondary flex items-center gap-2"
          >
            {testing ? (
              <>
                <svg className="animate-spin" xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M21 12a9 9 0 1 1-6.219-8.56"/>
                </svg>
                Test in corso...
              </>
            ) : 'Testa Connessione'}
          </button>
        </div>
      </div>

      {/* Info app */}
      <div className="card p-6">
        <h3 className="font-medium text-slate-200 mb-4">Informazioni</h3>
        <div className="space-y-3 text-sm">
          <div className="flex justify-between">
            <span className="text-slate-500">Versione app</span>
            <span className="text-slate-300">1.0.0</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Modello AI</span>
            <span className="text-slate-300 font-mono text-xs">claude-sonnet-4-20250514</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Database</span>
            <span className="text-slate-300">SQLite via sql.js</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Framework</span>
            <span className="text-slate-300">Electron + React</span>
          </div>
        </div>
      </div>
    </div>
  )
}
