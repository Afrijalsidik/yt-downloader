const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('api', {
    clipVideo: (start, end) => {
        return ipcRenderer.invoke('clip-video', { start, end })
    }
})
