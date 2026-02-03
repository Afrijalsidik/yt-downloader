const { app, BrowserWindow, ipcMain, shell } = require('electron')
const path = require('path')
const { spawn } = require('child_process')
const fs = require('fs')

// BINARY PATHS
const P_BIN = path.join(__dirname, 'bin')
const P_TEMP = path.join(__dirname, 'temp')
const P_OUTPUT = path.join(__dirname, 'output')

const YT_DLP = path.join(P_BIN, 'yt-dlp.exe')
const FFMPEG = path.join(P_BIN, 'ffmpeg.exe')

// Ensure directories exist
if (!fs.existsSync(P_TEMP)) fs.mkdirSync(P_TEMP)
if (!fs.existsSync(P_OUTPUT)) fs.mkdirSync(P_OUTPUT)

let win = null

function createWindow() {
    win = new BrowserWindow({
        width: 1000,
        height: 700,
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            contextIsolation: true,
            nodeIntegration: false
        }
    })

    win.loadFile('renderer/index.html')
    // win.webContents.openDevTools() 
}

app.whenReady().then(createWindow)

/**
 * UTILS
 */
function sendLog(msg) {
    if (win) win.webContents.send('log', msg)
    console.log('[LOG]', msg)
}

function sendProgress(percent) {
    if (win) win.webContents.send('progress', percent)
}

/**
 * 1. DOWNLOAD HANDLER (Full or Partial) - FIXED VERSION
 */
ipcMain.handle('download', async (event, { url, format, start, end, resolution }) => {
    return new Promise((resolve, reject) => {
        if (!url) return reject('URL is required')

        const isClip = start && end;
        const resLabel = resolution ? `[${resolution}p]` : '[Best]';
        sendLog(isClip ? `Starting CLIP download: ${url} (${start}-${end}) ${resLabel}` : `Starting FULL download: ${url} ${resLabel}`)
        sendProgress(0)

        // 1. Generate timestamp-based filename
        const now = new Date()
        const timestamp = now.getFullYear() +
            String(now.getMonth() + 1).padStart(2, '0') +
            String(now.getDate()).padStart(2, '0') + '_' +
            String(now.getHours()).padStart(2, '0') +
            String(now.getMinutes()).padStart(2, '0') +
            String(now.getSeconds()).padStart(2, '0')

        let filename
        if (isClip) {
            const safeStart = start.replace(/:/g, '')
            const safeEnd = end.replace(/:/g, '')
            filename = `${timestamp}_CLIP_${safeStart}-${safeEnd}.${format}`
        } else {
            filename = `${timestamp}.${format}`
        }

        const targetDir = isClip ? P_OUTPUT : P_TEMP
        const filePath = path.join(targetDir, filename)

        // 2. Build Command Arguments
        let args = []

        // CRITICAL: Point to ffmpeg location
        args.push('--ffmpeg-location', P_BIN)

        args.push('-o', filePath)

        // Format / Quality / Resolution
        if (format === 'mp3') {
            args.push('-x', '--audio-format', 'mp3')
        } else {
            // Video Format Logic with Resolution
            const maxRes = resolution || '1080';

            // FIXED: Safer format selector that GUARANTEES audio
            // Priority:
            // 1. Best video (up to maxRes) + best audio, prefer mp4/m4a for compatibility
            // 2. Best combined format (fallback)
            args.push('-f', `bestvideo[height<=${maxRes}][ext=mp4]+bestaudio[ext=m4a]/bestvideo[height<=${maxRes}]+bestaudio/best[height<=${maxRes}]`)

            // Ensure output is MP4
            args.push('--merge-output-format', 'mp4')
        }

        // Download Sections (The Key Feature)
        if (isClip) {
            args.push('--download-sections', `*${start}-${end}`)
            args.push('--force-keyframes-at-cuts')

            // CRITICAL: For clips, we need to re-encode to cut at exact timestamps
            // Ensure both video and audio are properly encoded
            args.push('--postprocessor-args', 'ffmpeg:-c:v libx264 -preset fast -crf 23 -c:a aac -b:a 192k')
        } else if (format === 'mp4') {
            // For full downloads, just ensure audio is in compatible format
            // Use stream copy when possible for speed
            args.push('--postprocessor-args', 'ffmpeg:-c:v copy -c:a aac -b:a 192k')
        }

        // Progress output
        args.push('--newline')

        args.push(url)

        sendLog(`Downloading...`)
        console.log('YT-DLP Command:', YT_DLP, args.join(' '))

        // 3. Execute with spawn for progress tracking
        const dlProc = spawn(YT_DLP, args)

        dlProc.stdout.on('data', (data) => {
            const output = data.toString()
            console.log(output)

            // Parse progress: [download]  45.2% of 10.5MiB at 1.2MiB/s ETA 00:05
            const progressMatch = output.match(/\[download\]\s+(\d+\.?\d*)%/)
            if (progressMatch) {
                const percent = parseFloat(progressMatch[1])
                sendProgress(percent)
            }
        })

        dlProc.stderr.on('data', (data) => {
            const errMsg = data.toString()
            console.error('STDERR:', errMsg)
            // Send important errors to UI (but filter out verbose FFmpeg info)
            if (errMsg.includes('ERROR') || errMsg.includes('WARNING')) {
                sendLog(`⚠️ ${errMsg.substring(0, 100)}`)
            }
        })

        dlProc.on('close', (code) => {
            if (code !== 0) {
                // Check if file exists anyway (sometimes warnings cause non-zero)
                if (fs.existsSync(filePath)) {
                    sendLog(isClip ? 'Clip saved (with warnings)!' : 'Download complete (with warnings)!')
                    sendProgress(100)
                    return resolve(filename)
                }
                return reject('Download process failed')
            }
            sendLog(isClip ? 'Clip saved to output!' : 'Download complete!')
            sendProgress(100)
            resolve(filename)
        })
    })
})

ipcMain.handle('open-output-folder', () => {
    shell.openPath(P_OUTPUT)
})
