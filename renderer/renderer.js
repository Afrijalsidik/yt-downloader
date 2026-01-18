document.getElementById('download').onclick = async () => {
    const url = document.getElementById('url').value
    const log = document.getElementById('log')

    log.innerText = 'Downloading...'

    try {
        const res = await window.api.download(url)
        log.innerText = res
    } catch (err) {
        log.innerText = err
    }
}
