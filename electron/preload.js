const { contextBridge, ipcRenderer } = require('electron')

// Esponi l'API al renderer in modo sicuro tramite contextBridge
contextBridge.exposeInMainWorld('electronAPI', {
  // Database - scontrini
  getReceipts: (filters) => ipcRenderer.invoke('db:getReceipts', filters),
  getReceipt: (id) => ipcRenderer.invoke('db:getReceipt', id),
  saveReceipt: (data) => ipcRenderer.invoke('db:saveReceipt', data),
  deleteReceipt: (id) => ipcRenderer.invoke('db:deleteReceipt', id),

  // Database - impostazioni
  getSetting: (key) => ipcRenderer.invoke('db:getSetting', key),
  setSetting: (key, value) => ipcRenderer.invoke('db:setSetting', key, value),

  // Analytics
  getAnalytics: (params) => ipcRenderer.invoke('db:getAnalytics', params),

  // Claude Vision
  analyzeReceipt: (params) => ipcRenderer.invoke('analyze:receipt', params),

  // File system
  saveImage: (params) => ipcRenderer.invoke('file:saveImage', params),
  readImage: (filePath) => ipcRenderer.invoke('file:readImage', filePath),
})
