import { useState, useEffect, useCallback } from 'react'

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

function formatDate(dateStr) {
  if (!dateStr) return ''
  return new Date(dateStr).toLocaleDateString('it-IT', { day: '2-digit', month: 'short', year: 'numeric' })
}

// Modale dettaglio scontrino
function ReceiptModal({ receiptId, onClose, onDelete }) {
  const [receipt, setReceipt] = useState(null)
  const [loading, setLoading] = useState(true)
  const [confirmDelete, setConfirmDelete] = useState(false)

  useEffect(() => {
    window.electronAPI.getReceipt(receiptId).then((data) => {
      setReceipt(data)
      setLoading(false)
    })
  }, [receiptId])

  const handleDelete = async () => {
    await window.electronAPI.deleteReceipt(receiptId)
    onDelete(receiptId)
    onClose()
  }

  const itemsByCategory = receipt?.items?.reduce((acc, item) => {
    const cat = item.category || 'Altro'
    if (!acc[cat]) acc[cat] = []
    acc[cat].push(item)
    return acc
  }, {})

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
      <div
        className="relative card max-w-lg w-full max-h-[85vh] overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header modale */}
        <div className="p-5 border-b border-slate-700/50 flex items-start justify-between gap-3">
          <div>
            {loading ? (
              <div className="shimmer h-7 w-40 rounded" />
            ) : (
              <>
                <h3 className="font-serif text-xl text-slate-100">{receipt?.shop}</h3>
                <p className="text-slate-400 text-sm mt-0.5">{formatDate(receipt?.date)}</p>
              </>
            )}
          </div>
          <div className="flex items-center gap-2">
            {!loading && (
              <span className="font-serif text-xl text-amber-400">{formatEur(receipt?.total)}</span>
            )}
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-slate-400 hover:text-slate-200 transition-colors"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
              </svg>
            </button>
          </div>
        </div>

        {/* Contenuto */}
        <div className="overflow-y-auto flex-1 p-5">
          {loading ? (
            <div className="space-y-2">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="shimmer h-8 rounded" style={{ width: `${70 + Math.random() * 30}%` }} />
              ))}
            </div>
          ) : (
            <div className="space-y-4">
              {itemsByCategory && Object.entries(itemsByCategory).map(([category, items]) => (
                <div key={category}>
                  <div className="flex items-center gap-2 mb-2">
                    <span className={`badge border ${categoryColor(category)}`}>{category}</span>
                    <span className="text-slate-500 text-xs">{formatEur(items.reduce((s, i) => s + i.price, 0))}</span>
                  </div>
                  <div className="space-y-1">
                    {items.map((item, idx) => (
                      <div key={idx} className="flex items-center justify-between py-1 px-2 rounded-lg hover:bg-slate-700/30 transition-colors">
                        <div className="flex-1 min-w-0">
                          <p className="text-slate-200 text-sm truncate">{item.name}</p>
                          {item.subcategory && <p className="text-slate-500 text-xs">{item.subcategory}</p>}
                        </div>
                        <p className="text-slate-300 text-sm font-medium ml-3 tabular-nums">{formatEur(item.price)}</p>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-700/50 flex items-center justify-between">
          {!confirmDelete ? (
            <button onClick={() => setConfirmDelete(true)} className="btn-danger text-sm py-1.5">
              Elimina scontrino
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <span className="text-red-300 text-sm">Sei sicuro?</span>
              <button onClick={handleDelete} className="px-3 py-1.5 bg-red-700 hover:bg-red-600 text-white rounded-lg text-sm transition-colors">
                Sì, elimina
              </button>
              <button onClick={() => setConfirmDelete(false)} className="btn-secondary text-sm py-1.5">
                Annulla
              </button>
            </div>
          )}
          <p className="text-slate-500 text-xs">{receipt?.items?.length ?? 0} articoli</p>
        </div>
      </div>
    </div>
  )
}

export default function HistoryPage() {
  const [receipts, setReceipts] = useState([])
  const [loading, setLoading] = useState(true)
  const [selectedId, setSelectedId] = useState(null)
  const [filters, setFilters] = useState({ shop: '', dateFrom: '', dateTo: '', category: '' })

  const loadReceipts = useCallback(async (f = filters) => {
    setLoading(true)
    try {
      const data = await window.electronAPI.getReceipts(f)
      setReceipts(data)
    } finally {
      setLoading(false)
    }
  }, [filters])

  useEffect(() => {
    loadReceipts()
  }, [])

  const handleFilterChange = (key, value) => {
    const newFilters = { ...filters, [key]: value }
    setFilters(newFilters)
  }

  const handleSearch = () => loadReceipts(filters)

  const handleResetFilters = () => {
    const empty = { shop: '', dateFrom: '', dateTo: '', category: '' }
    setFilters(empty)
    loadReceipts(empty)
  }

  const handleDelete = (id) => {
    setReceipts((prev) => prev.filter((r) => r.id !== id))
  }

  const totalSpent = receipts.reduce((s, r) => s + (r.total || 0), 0)

  return (
    <div className="p-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="mb-6 flex items-end justify-between">
        <div>
          <h2 className="font-serif text-3xl text-slate-100 mb-1">Storico Scontrini</h2>
          <p className="text-slate-400 text-sm">
            {loading ? 'Caricamento...' : `${receipts.length} scontrini · ${formatEur(totalSpent)} totale`}
          </p>
        </div>
      </div>

      {/* Filtri */}
      <div className="card p-4 mb-6">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div>
            <label className="label">Negozio</label>
            <input
              type="text"
              className="input"
              placeholder="Cerca negozio..."
              value={filters.shop}
              onChange={(e) => handleFilterChange('shop', e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
            />
          </div>
          <div>
            <label className="label">Dal</label>
            <input
              type="date"
              className="input"
              value={filters.dateFrom}
              onChange={(e) => handleFilterChange('dateFrom', e.target.value)}
            />
          </div>
          <div>
            <label className="label">Al</label>
            <input
              type="date"
              className="input"
              value={filters.dateTo}
              onChange={(e) => handleFilterChange('dateTo', e.target.value)}
            />
          </div>
          <div>
            <label className="label">Categoria</label>
            <select
              className="input"
              value={filters.category}
              onChange={(e) => handleFilterChange('category', e.target.value)}
            >
              <option value="">Tutte le categorie</option>
              {Object.keys(CATEGORY_COLORS).map((cat) => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="flex gap-2 mt-3">
          <button onClick={handleSearch} className="btn-primary text-sm py-1.5 px-3">
            Cerca
          </button>
          <button onClick={handleResetFilters} className="btn-secondary text-sm py-1.5 px-3">
            Reset
          </button>
        </div>
      </div>

      {/* Lista scontrini */}
      {loading ? (
        <div className="space-y-3">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="card p-4">
              <div className="flex justify-between">
                <div className="space-y-2">
                  <div className="shimmer h-5 w-36 rounded" />
                  <div className="shimmer h-4 w-24 rounded" />
                </div>
                <div className="shimmer h-6 w-20 rounded" />
              </div>
            </div>
          ))}
        </div>
      ) : receipts.length === 0 ? (
        <div className="card p-12 flex flex-col items-center justify-center text-center gap-3">
          <svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" className="text-slate-700">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/>
          </svg>
          <div>
            <p className="text-slate-400 font-medium">Nessuno scontrino trovato</p>
            <p className="text-slate-600 text-sm mt-1">
              {Object.values(filters).some(Boolean)
                ? 'Prova a modificare i filtri di ricerca'
                : 'Inizia scansionando il tuo primo scontrino'}
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {receipts.map((receipt) => (
            <button
              key={receipt.id}
              onClick={() => setSelectedId(receipt.id)}
              className="card p-4 w-full text-left hover:bg-slate-700/30 hover:border-slate-600/50 transition-all duration-200 group"
            >
              <div className="flex items-center justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className="font-medium text-slate-100 truncate group-hover:text-amber-400 transition-colors">
                      {receipt.shop}
                    </h3>
                    <span className="text-slate-600 text-xs flex-shrink-0">·</span>
                    <span className="text-slate-500 text-sm flex-shrink-0">{receipt.item_count} articoli</span>
                  </div>
                  <p className="text-slate-500 text-sm">{formatDate(receipt.date)}</p>
                </div>
                <div className="flex items-center gap-3 flex-shrink-0">
                  <span className="font-serif text-lg text-amber-400">{formatEur(receipt.total)}</span>
                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-slate-600 group-hover:text-slate-400 transition-colors">
                    <polyline points="9 18 15 12 9 6"/>
                  </svg>
                </div>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Modale dettaglio */}
      {selectedId && (
        <ReceiptModal
          receiptId={selectedId}
          onClose={() => setSelectedId(null)}
          onDelete={handleDelete}
        />
      )}
    </div>
  )
}
