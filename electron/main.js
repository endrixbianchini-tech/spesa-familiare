const { app, BrowserWindow, ipcMain, dialog } = require('electron')
const path = require('path')
const fs = require('fs')

// Variabile globale per il database
let db = null
let SQL = null

// Percorso del file database nell'userData
const DB_PATH = path.join(app.getPath('userData'), 'spesa.db')

// Inizializza sql.js e carica/crea il database
async function initDatabase() {
  const initSqlJs = require('sql.js')

  // Cerca il file WASM in vari percorsi possibili
  const wasmPaths = [
    path.join(__dirname, '../node_modules/sql.js/dist/sql-wasm.wasm'),
    path.join(process.resourcesPath, 'sql-wasm.wasm'),
    path.join(__dirname, '../sql-wasm.wasm'),
  ]

  let wasmPath = wasmPaths.find(p => fs.existsSync(p))
  if (!wasmPath) {
    wasmPath = wasmPaths[0]
  }

  SQL = await initSqlJs({
    locateFile: () => wasmPath,
  })

  // Carica il database esistente o creane uno nuovo
  if (fs.existsSync(DB_PATH)) {
    const fileBuffer = fs.readFileSync(DB_PATH)
    db = new SQL.Database(fileBuffer)
  } else {
    db = new SQL.Database()
  }

  // Crea le tabelle se non esistono
  db.run(`
    CREATE TABLE IF NOT EXISTS receipts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      shop TEXT NOT NULL,
      date TEXT NOT NULL,
      total REAL NOT NULL,
      image_path TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      receipt_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      price REAL NOT NULL,
      category TEXT,
      subcategory TEXT,
      FOREIGN KEY (receipt_id) REFERENCES receipts(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT
    );
  `)

  saveDatabase()
}

// Salva il database su disco
function saveDatabase() {
  if (!db) return
  const data = db.export()
  fs.writeFileSync(DB_PATH, Buffer.from(data))
}

// Crea la finestra principale
function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    backgroundColor: '#0f172a',
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  })

  // In sviluppo carica il dev server di Vite, in produzione il build
  if (process.env.NODE_ENV === 'development') {
    win.loadURL('http://localhost:5173')
    win.webContents.openDevTools()
  } else {
    win.loadFile(path.join(__dirname, '../dist/index.html'))
  }
}

// --- IPC Handlers ---

// Ottieni tutti gli scontrini con filtri opzionali
ipcMain.handle('db:getReceipts', (_event, filters = {}) => {
  let query = `
    SELECT r.*, COUNT(i.id) as item_count
    FROM receipts r
    LEFT JOIN items i ON i.receipt_id = r.id
  `
  const params = []
  const conditions = []

  if (filters.shop) {
    conditions.push(`r.shop LIKE ?`)
    params.push(`%${filters.shop}%`)
  }
  if (filters.dateFrom) {
    conditions.push(`r.date >= ?`)
    params.push(filters.dateFrom)
  }
  if (filters.dateTo) {
    conditions.push(`r.date <= ?`)
    params.push(filters.dateTo)
  }
  if (filters.category) {
    conditions.push(`r.id IN (SELECT receipt_id FROM items WHERE category = ?)`)
    params.push(filters.category)
  }

  if (conditions.length > 0) {
    query += ' WHERE ' + conditions.join(' AND ')
  }
  query += ' GROUP BY r.id ORDER BY r.date DESC, r.created_at DESC'

  const stmt = db.prepare(query)
  stmt.bind(params)
  const rows = []
  while (stmt.step()) {
    rows.push(stmt.getAsObject())
  }
  stmt.free()
  return rows
})

// Ottieni un singolo scontrino con i suoi articoli
ipcMain.handle('db:getReceipt', (_event, id) => {
  const receiptStmt = db.prepare('SELECT * FROM receipts WHERE id = ?')
  receiptStmt.bind([id])
  const receipt = receiptStmt.step() ? receiptStmt.getAsObject() : null
  receiptStmt.free()

  if (!receipt) return null

  const itemsStmt = db.prepare('SELECT * FROM items WHERE receipt_id = ? ORDER BY category, name')
  itemsStmt.bind([id])
  const items = []
  while (itemsStmt.step()) {
    items.push(itemsStmt.getAsObject())
  }
  itemsStmt.free()

  return { ...receipt, items }
})

// Salva uno scontrino con i suoi articoli
ipcMain.handle('db:saveReceipt', (_event, { shop, date, total, imagePath, items }) => {
  db.run(
    'INSERT INTO receipts (shop, date, total, image_path) VALUES (?, ?, ?, ?)',
    [shop, date, total, imagePath || null]
  )

  const idResult = db.exec('SELECT last_insert_rowid() as id')
  const receiptId = idResult[0].values[0][0]

  const stmt = db.prepare(
    'INSERT INTO items (receipt_id, name, price, category, subcategory) VALUES (?, ?, ?, ?, ?)'
  )
  for (const item of items) {
    stmt.run([receiptId, item.name, item.price, item.category || null, item.subcategory || null])
  }
  stmt.free()

  saveDatabase()
  return receiptId
})

// Elimina uno scontrino e i suoi articoli
ipcMain.handle('db:deleteReceipt', (_event, id) => {
  db.run('DELETE FROM items WHERE receipt_id = ?', [id])
  db.run('DELETE FROM receipts WHERE id = ?', [id])
  saveDatabase()
  return true
})

// Leggi una impostazione
ipcMain.handle('db:getSetting', (_event, key) => {
  const stmt = db.prepare('SELECT value FROM settings WHERE key = ?')
  stmt.bind([key])
  const result = stmt.step() ? stmt.getAsObject() : null
  stmt.free()
  return result ? result.value : null
})

// Salva una impostazione
ipcMain.handle('db:setSetting', (_event, key, value) => {
  db.run(
    'INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)',
    [key, value]
  )
  saveDatabase()
  return true
})

// Dati per analytics: totale per categoria e mese
ipcMain.handle('db:getAnalytics', (_event, { year, month } = {}) => {
  // Spesa per categoria
  let categoryQuery = `
    SELECT i.category, SUM(i.price) as total, COUNT(*) as count
    FROM items i
    JOIN receipts r ON r.id = i.receipt_id
  `
  const categoryParams = []
  if (year) {
    categoryQuery += ` WHERE strftime('%Y', r.date) = ?`
    categoryParams.push(String(year))
  }
  categoryQuery += ' GROUP BY i.category ORDER BY total DESC'

  const categoryStmt = db.prepare(categoryQuery)
  categoryStmt.bind(categoryParams)
  const byCategory = []
  while (categoryStmt.step()) {
    byCategory.push(categoryStmt.getAsObject())
  }
  categoryStmt.free()

  // Spesa mensile
  const monthlyQuery = `
    SELECT strftime('%Y-%m', date) as month, SUM(total) as total, COUNT(*) as receipts
    FROM receipts
    GROUP BY month
    ORDER BY month DESC
    LIMIT 12
  `
  const monthlyStmt = db.prepare(monthlyQuery)
  const byMonth = []
  while (monthlyStmt.step()) {
    byMonth.push(monthlyStmt.getAsObject())
  }
  monthlyStmt.free()

  // Top negozi
  const shopQuery = `
    SELECT shop, SUM(total) as total, COUNT(*) as visits
    FROM receipts
    GROUP BY shop
    ORDER BY total DESC
    LIMIT 10
  `
  const shopStmt = db.prepare(shopQuery)
  const byShop = []
  while (shopStmt.step()) {
    byShop.push(shopStmt.getAsObject())
  }
  shopStmt.free()

  // Statistiche generali
  const statsResult = db.exec(`
    SELECT
      COUNT(*) as totalReceipts,
      SUM(total) as totalSpent,
      AVG(total) as avgReceipt
    FROM receipts
  `)
  const stats = statsResult[0]
    ? {
        totalReceipts: statsResult[0].values[0][0],
        totalSpent: statsResult[0].values[0][1],
        avgReceipt: statsResult[0].values[0][2],
      }
    : { totalReceipts: 0, totalSpent: 0, avgReceipt: 0 }

  return { byCategory, byMonth, byShop, stats }
})

// Analisi scontrino tramite Claude Vision (main process ha accesso a Node.js)
ipcMain.handle('analyze:receipt', async (_event, { base64Image, mediaType, apiKey }) => {
  const Anthropic = require('@anthropic-ai/sdk')
  const client = new Anthropic.default({ apiKey })

  const response = await client.messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 2048,
    messages: [
      {
        role: 'user',
        content: [
          {
            type: 'image',
            source: {
              type: 'base64',
              media_type: mediaType,
              data: base64Image,
            },
          },
          {
            type: 'text',
            text: `Analizza questo scontrino e restituisci un JSON con la seguente struttura:
{
  "shop": "nome del negozio",
  "date": "YYYY-MM-DD",
  "total": 0.00,
  "items": [
    {
      "name": "nome articolo",
      "price": 0.00,
      "category": "categoria principale",
      "subcategory": "sottocategoria dettagliata"
    }
  ]
}

Categorie principali da usare: Alimentari, Bevande, Cura della persona, Casa e Pulizia, Elettronica, Abbigliamento, Farmacia, Animali, Altro.
Per gli Alimentari usa sottocategorie dettagliate come: Carne, Pesce, Frutta, Verdura, Latticini, Pane e Cereali, Dolci, Condimenti, Surgelati, ecc.
Restituisci SOLO il JSON, senza testo aggiuntivo.`,
          },
        ],
      },
    ],
  })

  const text = response.content[0].text.trim()
  // Rimuovi eventuali blocchi di codice markdown
  const cleaned = text.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/```\s*$/i, '')
  return JSON.parse(cleaned)
})

// Salva immagine scontrino nella cartella userData
ipcMain.handle('file:saveImage', (_event, { base64Data, fileName }) => {
  const imagesDir = path.join(app.getPath('userData'), 'receipts')
  if (!fs.existsSync(imagesDir)) {
    fs.mkdirSync(imagesDir, { recursive: true })
  }
  const filePath = path.join(imagesDir, fileName)
  fs.writeFileSync(filePath, Buffer.from(base64Data, 'base64'))
  return filePath
})

// Leggi immagine come base64
ipcMain.handle('file:readImage', (_event, filePath) => {
  if (!filePath || !fs.existsSync(filePath)) return null
  const data = fs.readFileSync(filePath)
  return data.toString('base64')
})

// Avvia l'app
app.whenReady().then(async () => {
  await initDatabase()
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
