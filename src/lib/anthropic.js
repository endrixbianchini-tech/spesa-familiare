// Wrapper per le chiamate all'API Claude Vision
// L'effettiva chiamata HTTP avviene nel processo main di Electron (electron/main.js)
// tramite IPC, poiché il main ha accesso a Node.js e all'SDK Anthropic.

/**
 * Analizza un'immagine di scontrino usando Claude Vision.
 * @param {string} base64Image - Immagine in base64
 * @param {string} mediaType - MIME type (es. 'image/jpeg')
 * @param {string} apiKey - Chiave API Anthropic
 * @returns {Promise<{shop, date, total, items}>}
 */
export async function analyzeReceipt(base64Image, mediaType, apiKey) {
  if (!window.electronAPI) {
    throw new Error('electronAPI non disponibile. Assicurati di eseguire dentro Electron.')
  }
  if (!apiKey) {
    throw new Error('Chiave API Anthropic non configurata. Vai nelle Impostazioni.')
  }
  return window.electronAPI.analyzeReceipt({ base64Image, mediaType, apiKey })
}

/**
 * Legge la chiave API dalle impostazioni del database.
 * @returns {Promise<string|null>}
 */
export async function getApiKey() {
  if (!window.electronAPI) return null
  return window.electronAPI.getSetting('anthropic_api_key')
}
