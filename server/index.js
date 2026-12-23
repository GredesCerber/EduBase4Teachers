import { app, ready } from './app.js'
import { db } from './db.js'
import { resolveApiHost } from './config.js'

const PORT = process.env.PORT || 4000
const HOST = resolveApiHost()
const address = `${HOST.includes(':') ? `[${HOST}]` : HOST}:${PORT}`

await ready
// Express 5 calls this callback for listen errors too (e.g. a busy port)
app.listen(PORT, HOST, (err) => {
  if (err) {
    console.error(`Auth API could not listen on ${address}: ${err.message}`)
    process.exit(1)
  }
  console.log(`Auth API listening on http://${address}`)
})

process.on('SIGINT', () => {
  db.close()
  process.exit(0)
})
