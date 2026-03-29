import { useState, useRef, useCallback, useEffect } from 'react'
import { analyzeReceipt, getApiKey } from '../lib/anthropic'

// Mappa colori per categoria
const CATEGORY_COLORS = {
  'Alimentari': 'bg-emerald-900/50 text-emerald-300 border-emerald-700/50',
  'Bevande': 'bg-blue-900/50 text-blue-300 border-blue-700/50',
  'Cura della persona': 'bg-pink-900/50 text-pink-300 border-pink-700/50',
  'Casa e Pulizia': 'bg-cyan-900/50 text-cyan-300 border-cyan-700/50',
  'Elettronica': 'bg-violet-900/50 text-violet-300 border-violet-700/50',
  'Abbigliamento': 'bg-orange-900/50 text-orange-300 border-orange-700/50',
  'Farmacia': 'bg-red-900/50 text-red-300 border-red-700/50',
  'Animali': 'bg-yellow-900/50 text-yellow-300 border-yellow-700/50',
  'Altro': 'bg-slate-700/50 text-slate-300 border-slate-600/50',
}

function categoryColor(cat) {
  return CATEGORY_COLORS[cat] || CATEGORY_COLORS['Altro']
}

function formatEur(val) {
  return new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' }).format(val ?? 0)
}

export default function ScanPage() {
  const [imagePreview, setImagePreview] = useState(null)
  const [imageBase64, setImageBase64] = useState(null)
  const [imageMediaType, setImageMediaType] = useState('image/jpeg')
  const [isDragging, setIsDragging] = useState(false)
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)
  const [saved, setSaved] = useState(false)
  const fileInputRef = useRef(null)

  // Gestisce l'incolla da clipboard (Ctrl+V)
  useEffect(() => {
    const handlePaste = (e) => {
      const items = e.clipboardData?.items
      if (!items) return
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile()
          if (file) loadImageFile(file)
          break
        }
      }
    }
    window.addEventListener('paste', handlePaste)
    return () => window.removeEventListener('paste', handlePaste)
  }, [])

  const loadImageFile = useCallback((file) => {
    if (!file.type.startsWith('image/')) {
      setError('Il file selezionato non è un\'immagine.')
      return
    }
    setError(null)
    setResult(null)
    setSaved(false)
    setImageMediaType(file.type)

    const reader = new FileReader()
    reader.onload = (e) => {
      const dataUrl = e.target.result
      setImagePreview(dataUrl)
      // Estrai solo la parte base64 senza il prefisso data:...
      const base64 = dataUrl.split(',')[1]
      setImageBase64(base64)
    }
    reader.readAsDataURL(file)
  }, [])

  // Drag & Drop handlers
  const handleDragOver = (e) => {
    e.preventDefault()
    setIsDragging(true)
  }
  const handleDragLeave = () => setIsDragging(false)
  const handleDrop = (e) => {
    e.preventDefault()
    setIsDragging(false)
    const file = e.dataTransfer.files[0]
    if (file) loadImageFile(file)
  }

  const handleFileChange = (e) => {
    const file = e.target.files[0]
    if (file) loadImageFile(file)
  }

  const handleAnalyze = async () => {
    if (!imageBase64) return
    setIsAnalyzing(true)
    setError(null)
    setResult(null)

    try {
      const apiKey = await getApiKey()
      const data = await analyzeReceipt(imageBase64, imageMediaType, apiKey)
      setResult(data)
    } catch (err) {
      setError(err.message || 'Errore durante l\'analisi. Riprova.')
    } finally {
      setIsAnalyzing(false)
    }
  }

  const handleSave = async () => {
    if (!result) return
    setIsSaving(true)
    setError(null)

    try {
      // Salva l'immagine su disco
      let imagePath = null
      if (imageBase64) {
        const fileName = `receipt_${Date.now()}.${imageMediaType.split('/')[1]}`
        imagePath = await window.electronAPI.saveImage({ base64Data: imageBase64, fileName })
      }

      await window.electronAPI.saveReceipt({
        shop: result.shop,
        date: result.date,
        total: result.total,
        imagePath,
        items: result.items,
      })

      setSaved(true)
      // Reset dopo 2 secondi
      setTimeout(() => {
        setImagePreview(null)
        setImageBase64(null)
        setResult(null)
        setSaved(false)
      }, 2000)
    } catch (err) {
      setError(err.message || 'Errore durante il salvataggio.')
    } finally {
      setIsSaving(false)
    }
  }

  const handleReset = () => {
    setImagePreview(null)
    setImageBase64(null)
    setResult(null)
    setError(null)
    setSaved(false)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  // Raggruppa articoli per categoria
  const itemsByCategory = result?.items?.reduce((acc, item) => {
    const cat = item.category || 'Altro'
    if (!acc[cat]) acc[cat] = []
    acc[cat].push(item)
    return acc
  }, {})

  return (
    <div className="p-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="mb-8">
        <h2 className="font-serif text-3xl text-slate-100 mb-1">Scansiona Scontrino</h2>
        <p className="text-slate-400 text-sm">Carica un'immagine di scontrino per analizzarla con AI</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Colonna sinistra: upload */}
        <div className="space-y-4">
          {!imagePreview ? (
            <div
              className={`drop-zone ${isDragging ? 'dragging' : ''} p-10 flex flex-col items-center justify-center gap-4 cursor-pointer min-h-64`}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
            >
              <div className="w-16 h-16 rounded-full bg-slate-800 flex items-center justify-center">
                <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-amber-400">
                  <rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/>
                  <polyline points="21 15 16 10 5 21"/>
                </svg>
              </div>
              <div className="text-center">
                <p className="text-slate-300 font-medium">Trascina qui la foto dello scontrino</p>
                <p className="text-slate-500 text-sm mt-1">oppure clicca per scegliere un file</p>
                <p className="text-slate-600 text-xs mt-2">Puoi anche incollare da clipboard (Ctrl+V)</p>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleFileChange}
              />
            </div>
          ) : (
            <div className="relative">
              <img
                src={imagePreview}
                alt="Anteprima scontrino"
                className="w-full rounded-xl border border-slate-700/50 object-contain max-h-96"
              />
              <button
                onClick={handleReset}
                className="absolute top-2 right-2 w-8 h-8 rounded-full bg-slate-900/80 hover:bg-slate-800 flex items-center justify-center text-slate-400 hover:text-slate-200 transition-colors"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
              </button>
            </div>
          )}

          {/* Azioni */}
          {imagePreview && !result && (
            <button
              onClick={handleAnalyze}
              disabled={isAnalyzing}
              className="btn-primary w-full flex items-center justify-center gap-2"
            >
              {isAnalyzing ? (
                <>
                  <svg className="animate-spin" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M21 12a9 9 0 1 1-6.219-8.56"/>
                  </svg>
                  Analisi in corso...
                </>
              ) : (
                <>
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
                  </svg>
                  Analizza con AI
                </>
              )}
            </button>
          )}

          {/* Errore */}
          {error && (
            <div className="card p-4 border-red-800/50 bg-red-900/20">
              <p className="text-red-300 text-sm">{error}</p>
            </div>
          )}

          {/* Successo */}
          {saved && (
            <div className="card p-4 border-emerald-800/50 bg-emerald-900/20 flex items-center gap-2">
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-emerald-400">
                <polyline points="20 6 9 17 4 12"/>
              </svg>
              <p className="text-emerald-300 text-sm">Scontrino salvato con successo!</p>
            </div>
          )}
        </div>

        {/* Colonna destra: risultato analisi */}
        {result && (
          <div className="space-y-4">
            {/* Riepilogo */}
            <div className="card p-5">
              <div className="flex items-start justify-between gap-3 mb-4">
                <div>
                  <h3 className="font-serif text-2xl text-slate-100">{result.shop}</h3>
                  <p className="text-slate-400 text-sm mt-0.5">{result.date}</p>
                </div>
                <div className="text-right">
                  <p className="text-amber-400 font-serif text-2xl">{formatEur(result.total)}</p>
                  <p className="text-slate-500 text-xs">{result.items?.length ?? 0} articoli</p>
                </div>
              </div>

              {/* Articoli per categoria */}
              {itemsByCategory && Object.entries(itemsByCategory).map(([category, items]) => (
                <div key={category} className="mb-4 last:mb-0">
                  <div className="flex items-center gap-2 mb-2">
                    <span className={`badge border ${categoryColor(category)}`}>{category}</span>
                    <span className="text-slate-500 text-xs">{items.length} articoli</span>
                  </div>
                  <div className="space-y-1">
                    {items.map((item, idx) => (
                      <div key={idx} className="flex items-center justify-between py-1 px-2 rounded-lg hover:bg-slate-700/30 transition-colors">
                        <div className="flex-1 min-w-0">
                          <p className="text-slate-200 text-sm truncate">{item.name}</p>
                          {item.subcategory && (
                            <p className="text-slate-500 text-xs">{item.subcategory}</p>
                          )}
                        </div>
                        <p className="text-slate-300 text-sm font-medium ml-3 tabular-nums">{formatEur(item.price)}</p>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {/* Pulsante salva */}
            <button
              onClick={handleSave}
              disabled={isSaving || saved}
              className="btn-primary w-full flex items-center justify-center gap-2"
            >
              {isSaving ? (
                <>
                  <svg className="animate-spin" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M21 12a9 9 0 1 1-6.219-8.56"/>
                  </svg>
                  Salvataggio...
                </>
              ) : (
                <>
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/>
                  </svg>
                  Salva Scontrino
                </>
              )}
            </button>
          </div>
        )}

        {/* Placeholder colonna destra quando non c'è risultato */}
        {!result && !imagePreview && (
          <div className="card p-8 flex flex-col items-center justify-center text-center gap-3 min-h-64">
            <svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-slate-600">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/>
              <line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/>
            </svg>
            <p className="text-slate-500 text-sm">I dettagli dello scontrino<br/>appariranno qui dopo l'analisi</p>
          </div>
        )}
      </div>
    </div>
  )
}
