import { app, ready } from './app.js'
import { db } from './db.js'

const PORT = process.env.PORT || 4000

await ready
// Express 5 calls this callback for listen errors too (e.g. a busy port)
app.listen(PORT, (err) => {
  if (err) {
    console.error(`Auth API could not listen on port ${PORT}: ${err.message}`)
    process.exit(1)
  }
  console.log(`Auth API listening on http://localhost:${PORT}`)
})

process.on('SIGINT', () => {
  db.close()
  process.exit(0)
})
