const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('api', {
    download: (url, options) => ipcRenderer.invoke('download', { url, ...options }),
    openOutputFolder: () => ipcRenderer.invoke('open-output-folder'),

    // Events
    onLog: (callback) => ipcRenderer.on('log', (_event, value) => callback(value)),
    onProgress: (callback) => ipcRenderer.on('progress', (_event, value) => callback(value)),

    // Remove listeners (good practice)
    removeLogListener: () => ipcRenderer.removeAllListeners('log'),
    removeProgressListener: () => ipcRenderer.removeAllListeners('progress')
})
