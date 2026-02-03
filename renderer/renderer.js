// Elements
const urlInput = document.getElementById('urlInput');
const btnAction = document.getElementById('btnAction');
const timeSection = document.getElementById('timeSection');
const resContainer = document.getElementById('resContainer');
const progressBar = document.getElementById('progressBar');
const progressPercent = document.getElementById('progressPercent');
const logBox = document.getElementById('logBox');
const loadingOverlay = document.getElementById('loadingOverlay');
const successModal = document.getElementById('successModal');
const modalTitle = document.getElementById('modalTitle');
const modalMessage = document.getElementById('modalMessage');

// Time inputs
const startHour = document.getElementById('startHour');
const startMin = document.getElementById('startMin');
const startSec = document.getElementById('startSec');
const endHour = document.getElementById('endHour');
const endMin = document.getElementById('endMin');
const endSec = document.getElementById('endSec');

let isProcessing = false;
let lastFilename = null;

// Mode toggle
const modes = document.querySelectorAll('input[name="mode"]');
modes.forEach(radio => {
    radio.addEventListener('change', (e) => {
        if (e.target.value === 'clip') {
            timeSection.style.display = 'block';
            btnAction.innerHTML = `
                <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor">
                    <path d="M18 4l2 3h-3l-2-3h-2l2 3h-3l-2-3H8l2 3H7L5 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V4h-4z"/>
                </svg>
                Download Clip
            `;
        } else {
            timeSection.style.display = 'none';
            btnAction.innerHTML = `
                <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor">
                    <path d="M10 0C4.5 0 0 4.5 0 10s4.5 10 10 10 10-4.5 10-10S15.5 0 10 0zm0 15l-5-5h3V6h4v4h3l-5 5z"/>
                </svg>
                Download Full Video
            `;
        }
    });
});

// Format toggle (show/hide resolution)
const formats = document.querySelectorAll('input[name="format"]');
formats.forEach(radio => {
    radio.addEventListener('change', (e) => {
        if (e.target.value === 'mp3') {
            resContainer.style.display = 'none';
        } else {
            resContainer.style.display = 'block';
        }
    });
});

// Helper functions
function log(msg) {
    const timestamp = new Date().toLocaleTimeString();
    logBox.textContent = `[${timestamp}] ${msg}\n` + logBox.textContent;
}

function setProcessing(bool) {
    isProcessing = bool;
    btnAction.disabled = bool;
}

function getFormat() {
    return document.querySelector('input[name="format"]:checked').value;
}

function getResolution() {
    return document.getElementById('resolutionSelect').value;
}

function getMode() {
    return document.querySelector('input[name="mode"]:checked').value;
}

function padZero(num) {
    return String(num).padStart(2, '0');
}

function formatTime(hour, min, sec) {
    return `${padZero(hour)}:${padZero(min)}:${padZero(sec)}`;
}

function validateTime(hour, min, sec) {
    const h = parseInt(hour) || 0;
    const m = parseInt(min) || 0;
    const s = parseInt(sec) || 0;

    if (h < 0 || h > 23) return false;
    if (m < 0 || m > 59) return false;
    if (s < 0 || s > 59) return false;

    return true;
}

function showLoading(text = 'Preparing download...') {
    loadingOverlay.querySelector('.loading-text').textContent = text;
    loadingOverlay.classList.add('active');
}

function hideLoading() {
    loadingOverlay.classList.remove('active');
}

function showSuccessModal(filename, isClip) {
    const title = isClip ? 'Clip Downloaded!' : 'Download Complete!';
    const message = `File saved: ${filename}\n\nLocation: ${isClip ? 'output/' : 'temp/'}`;

    modalTitle.textContent = title;
    modalMessage.textContent = message;
    successModal.classList.add('active');
}

function hideModal() {
    successModal.classList.remove('active');
}

// Auto-pad time inputs
[startHour, startMin, startSec, endHour, endMin, endSec].forEach(input => {
    input.addEventListener('blur', (e) => {
        const val = parseInt(e.target.value) || 0;
        e.target.value = padZero(val);
    });

    input.addEventListener('input', (e) => {
        const val = parseInt(e.target.value);
        const max = parseInt(e.target.max);

        if (val > max) {
            e.target.value = max;
        }

        // Auto-advance to next field when 2 digits entered
        if (e.target.value.length === 2) {
            const inputs = [startHour, startMin, startSec, endHour, endMin, endSec];
            const currentIndex = inputs.indexOf(e.target);
            if (currentIndex < inputs.length - 1) {
                inputs[currentIndex + 1].focus();
                inputs[currentIndex + 1].select();
            }
        }
    });
});

// Main download handler
btnAction.addEventListener('click', async () => {
    const url = urlInput.value.trim();
    if (!url) {
        alert('Please enter a YouTube URL');
        return;
    }

    const mode = getMode();
    const format = getFormat();
    let options = { format };

    // Add resolution only if video
    if (format === 'mp4') {
        options.resolution = getResolution();
    }

    // Handle clip mode
    if (mode === 'clip') {
        const sH = parseInt(startHour.value) || 0;
        const sM = parseInt(startMin.value) || 0;
        const sS = parseInt(startSec.value) || 0;
        const eH = parseInt(endHour.value) || 0;
        const eM = parseInt(endMin.value) || 0;
        const eS = parseInt(endSec.value) || 0;

        // Validate times
        if (!validateTime(sH, sM, sS) || !validateTime(eH, eM, eS)) {
            alert('Invalid time format!\n\nPlease check your time inputs.');
            return;
        }

        const startTime = formatTime(sH, sM, sS);
        const endTime = formatTime(eH, eM, eS);

        // Validate start < end
        const startSeconds = sH * 3600 + sM * 60 + sS;
        const endSeconds = eH * 3600 + eM * 60 + eS;

        if (startSeconds >= endSeconds) {
            alert('Invalid duration!\n\nStart time must be before end time.');
            return;
        }

        if (startSeconds === 0 && endSeconds === 0) {
            alert('Please set clip duration!');
            return;
        }

        options.start = startTime;
        options.end = endTime;
    }

    // Show loading
    showLoading('Initializing download...');
    setProcessing(true);

    try {
        // Small delay to show loading animation
        await new Promise(resolve => setTimeout(resolve, 800));

        hideLoading();
        log(`Starting download: ${mode === 'clip' ? 'CLIP' : 'FULL'} | ${format.toUpperCase()}`);

        const filename = await window.api.download(url, options);
        lastFilename = filename;

        const isClip = mode === 'clip';
        log(`✅ Success: ${filename}`);

        // Show success modal
        showSuccessModal(filename, isClip);

    } catch (err) {
        log(`❌ Error: ${err}`);
        alert(`Download Failed!\n\n${err}\n\nPlease check the URL and try again.`);
    } finally {
        setProcessing(false);
        hideLoading();
    }
});

// Modal actions
document.getElementById('btnOpenFolderModal').addEventListener('click', () => {
    window.api.openOutputFolder();
    hideModal();
});

document.getElementById('btnCloseModal').addEventListener('click', () => {
    hideModal();
});

document.getElementById('btnOpenFolder').addEventListener('click', () => {
    window.api.openOutputFolder();
});

// Close modal on background click
successModal.addEventListener('click', (e) => {
    if (e.target === successModal) {
        hideModal();
    }
});

// IPC Listeners
window.api.onLog(msg => log(msg));

window.api.onProgress(val => {
    const percent = Math.min(100, Math.max(0, val));
    progressBar.style.width = percent + '%';
    progressPercent.textContent = Math.round(percent) + '%';

    if (percent >= 100) {
        progressBar.style.width = '100%';
        progressPercent.textContent = '100%';
    }
});

// Initialize
log('Ready to download...');
progressBar.style.width = '0%';
progressPercent.textContent = '0%';
