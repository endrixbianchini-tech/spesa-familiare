import { useState, useEffect } from 'react'
import {
  BarChart, Bar, PieChart, Pie, Cell, LineChart, Line,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts'

const CATEGORY_PALETTE = [
  '#f59e0b', // amber
  '#10b981', // emerald
  '#3b82f6', // blue
  '#f472b6', // pink
  '#22d3ee', // cyan
  '#a78bfa', // violet
  '#fb923c', // orange
  '#ef4444', // red
  '#94a3b8', // slate
]

function formatEur(val) {
  return new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(val ?? 0)
}

function formatMonth(monthStr) {
  if (!monthStr) return ''
  const [year, month] = monthStr.split('-')
  return new Date(year, month - 1).toLocaleDateString('it-IT', { month: 'short', year: '2-digit' })
}

// Tooltip personalizzato per i grafici
function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 shadow-xl">
      <p className="text-slate-400 text-xs mb-1">{label}</p>
      {payload.map((entry, i) => (
        <p key={i} className="text-sm font-medium" style={{ color: entry.color || '#f59e0b' }}>
          {formatEur(entry.value)}
        </p>
      ))}
    </div>
  )
}

// Scheda statistica singola
function StatCard({ label, value, sub }) {
  return (
    <div className="card p-5">
      <p className="text-slate-500 text-sm mb-1">{label}</p>
      <p className="font-serif text-2xl text-amber-400">{value}</p>
      {sub && <p className="text-slate-600 text-xs mt-1">{sub}</p>}
    </div>
  )
}

export default function AnalyticsPage() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [year, setYear] = useState(new Date().getFullYear())

  useEffect(() => {
    setLoading(true)
    window.electronAPI.getAnalytics({ year }).then((d) => {
      setData(d)
      setLoading(false)
    })
  }, [year])

  if (loading) {
    return (
      <div className="p-6 max-w-5xl mx-auto">
        <div className="mb-8">
          <div className="shimmer h-9 w-56 rounded mb-2" />
          <div className="shimmer h-5 w-40 rounded" />
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          {[...Array(4)].map((_, i) => <div key={i} className="card p-5 shimmer h-24" />)}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="card p-5 shimmer h-72" />
          <div className="card p-5 shimmer h-72" />
        </div>
      </div>
    )
  }

  const { byCategory = [], byMonth = [], byShop = [], stats = {} } = data || {}
  const monthlyReversed = [...byMonth].reverse()

  // Dati torta categoria (top 8)
  const pieData = byCategory.slice(0, 8).map((c, i) => ({
    name: c.category || 'Altro',
    value: c.total,
    color: CATEGORY_PALETTE[i % CATEGORY_PALETTE.length],
  }))

  return (
    <div className="p-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="mb-6 flex items-end justify-between">
        <div>
          <h2 className="font-serif text-3xl text-slate-100 mb-1">Analisi Spese</h2>
          <p className="text-slate-400 text-sm">Panoramica dettagliata dei tuoi acquisti</p>
        </div>
        <select
          className="input w-auto"
          value={year}
          onChange={(e) => setYear(Number(e.target.value))}
        >
          {Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - i).map((y) => (
            <option key={y} value={y}>{y}</option>
          ))}
        </select>
      </div>

      {/* Statistiche generali */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <StatCard
          label="Totale speso"
          value={formatEur(stats.totalSpent)}
          sub={`${year}`}
        />
        <StatCard
          label="Scontrini"
          value={stats.totalReceipts ?? 0}
          sub="acquisti registrati"
        />
        <StatCard
          label="Scontrino medio"
          value={formatEur(stats.avgReceipt)}
          sub="per visita"
        />
        <StatCard
          label="Negozi"
          value={byShop.length}
          sub="punti vendita diversi"
        />
      </div>

      {/* Grafici riga 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        {/* Spesa mensile */}
        <div className="card p-5">
          <h3 className="font-medium text-slate-200 mb-4">Spesa Mensile</h3>
          {monthlyReversed.length === 0 ? (
            <div className="flex items-center justify-center h-48 text-slate-600 text-sm">Nessun dato disponibile</div>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={monthlyReversed} margin={{ top: 4, right: 4, left: 4, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" vertical={false} />
                <XAxis
                  dataKey="month"
                  tickFormatter={formatMonth}
                  tick={{ fill: '#64748b', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={(v) => `€${(v / 1000).toFixed(v >= 1000 ? 1 : 0)}${v >= 1000 ? 'k' : ''}`}
                  tick={{ fill: '#64748b', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={48}
                />
                <Tooltip content={<CustomTooltip />} cursor={{ fill: '#334155', radius: 4 }} />
                <Bar dataKey="total" fill="#f59e0b" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Distribuzione categorie (torta) */}
        <div className="card p-5">
          <h3 className="font-medium text-slate-200 mb-4">Spesa per Categoria</h3>
          {pieData.length === 0 ? (
            <div className="flex items-center justify-center h-48 text-slate-600 text-sm">Nessun dato disponibile</div>
          ) : (
            <div className="flex items-center gap-4">
              <ResponsiveContainer width="55%" height={200}>
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={85}
                    paddingAngle={2}
                    dataKey="value"
                  >
                    {pieData.map((entry, i) => (
                      <Cell key={i} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null
                      const d = payload[0].payload
                      return (
                        <div className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 shadow-xl">
                          <p className="text-slate-300 text-sm font-medium">{d.name}</p>
                          <p className="text-amber-400 text-sm">{formatEur(d.value)}</p>
                        </div>
                      )
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="flex-1 space-y-2">
                {pieData.map((entry, i) => (
                  <div key={i} className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: entry.color }} />
                      <span className="text-slate-400 text-xs truncate">{entry.name}</span>
                    </div>
                    <span className="text-slate-300 text-xs flex-shrink-0">{formatEur(entry.value)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Grafici riga 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top negozi */}
        <div className="card p-5">
          <h3 className="font-medium text-slate-200 mb-4">Top Negozi</h3>
          {byShop.length === 0 ? (
            <div className="flex items-center justify-center h-48 text-slate-600 text-sm">Nessun dato disponibile</div>
          ) : (
            <div className="space-y-3">
              {byShop.slice(0, 6).map((shop, i) => {
                const maxTotal = byShop[0]?.total || 1
                const pct = Math.round((shop.total / maxTotal) * 100)
                return (
                  <div key={i}>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-slate-300 text-sm truncate">{shop.shop}</span>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <span className="text-slate-500 text-xs">{shop.visits} visite</span>
                        <span className="text-amber-400 text-sm font-medium">{formatEur(shop.total)}</span>
                      </div>
                    </div>
                    <div className="h-1.5 bg-slate-700/60 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-amber-500/70 rounded-full transition-all duration-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Dettaglio categorie tabella */}
        <div className="card p-5">
          <h3 className="font-medium text-slate-200 mb-4">Dettaglio Categorie</h3>
          {byCategory.length === 0 ? (
            <div className="flex items-center justify-center h-48 text-slate-600 text-sm">Nessun dato disponibile</div>
          ) : (
            <div className="space-y-2">
              {byCategory.slice(0, 7).map((cat, i) => (
                <div key={i} className="flex items-center justify-between py-1.5 border-b border-slate-700/40 last:border-0">
                  <div className="flex items-center gap-2">
                    <div
                      className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                      style={{ backgroundColor: CATEGORY_PALETTE[i % CATEGORY_PALETTE.length] }}
                    />
                    <span className="text-slate-300 text-sm">{cat.category || 'Altro'}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-slate-600 text-xs">{cat.count} articoli</span>
                    <span className="text-slate-200 text-sm font-medium tabular-nums">{formatEur(cat.total)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
