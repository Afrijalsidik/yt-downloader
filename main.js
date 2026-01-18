const { app, BrowserWindow, ipcMain } = require('electron')
const path = require('path')
const { exec } = require('child_process')

// PATH BINARY
const ffmpegPath = path.join(__dirname, 'bin', 'ffmpeg.exe')
const tempDir = path.join(__dirname, 'temp')

function createWindow() {
    const win = new BrowserWindow({
        width: 900,
        height: 600,
        webPreferences: {
            preload: path.join(__dirname, 'preload.js')
        }
    })

    win.loadFile('renderer/index.html')

    // WAJIB untuk debugging
    win.webContents.openDevTools()
}

app.whenReady().then(createWindow)

/**
 * IPC: DOWNLOAD VIDEO
 * sesuai brief:
 * - yt-dlp
 * - merge ke MP4
 * - simpan di folder temp
 */
ipcMain.handle('download', async (event, url) => {
    return new Promise((resolve, reject) => {

        if (!url) {
            reject('URL kosong')
            return
        }

        // PATH BINARY
        const ytPath = path.join(__dirname, 'bin', 'yt-dlp.exe')
        const outPath = path.join(__dirname, 'temp', 'video.%(ext)s')

        // COMMAND yt-dlp (FIX MP4)
        const cmd = `"${ytPath}" -f "bv*[vcodec^=avc1]+ba[acodec^=mp4a]/b" --merge-output-format mp4 -o "${outPath}" ${url}`



        console.log('==========================')
        console.log('COMMAND YT-DLP:')
        console.log(cmd)
        console.log('==========================')

        exec(cmd, (error, stdout, stderr) => {
            console.log('STDOUT:', stdout)
            console.log('STDERR:', stderr)

            if (error) {
                console.error('ERROR:', error)
                reject('Download gagal')
            } else {
                resolve('Download selesai')
            }
        })
    })
})


// ===============================
// STEP 7 — CLIP VIDEO
// ===============================
ipcMain.handle('clip-video', async (event, data) => {
    const { start, end } = data

    if (!start || !end) {
        throw new Error('Start / End time tidak valid')
    }

    return new Promise((resolve, reject) => {
        const input = path.join(tempDir, 'video.mp4')
        const output = path.join(tempDir, 'clip.mp4')

        const cmd = `"${ffmpegPath}" -ss ${start} -to ${end} -i "${input}" -c copy "${output}"`

        console.log('==========================')
        console.log('COMMAND FFMPEG:')
        console.log(cmd)
        console.log('==========================')

        exec(cmd, (err) => {
            if (err) {
                console.error(err)
                reject('Clip gagal')
            } else {
                resolve('Clip berhasil')
            }
        })
    })
})
