const { exec } = require('child_process')

exec('bin\\ffmpeg.exe -version', (err, stdout) => {
    if (err) console.error(err)
    else console.log(stdout)
})
