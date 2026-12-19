import { app, ready } from './app.js'
import { db } from './db.js'

const PORT = process.env.PORT || 4000

await ready
app.listen(PORT, () => {
  console.log(`Auth API listening on http://localhost:${PORT}`)
})

process.on('SIGINT', () => {
  db.close()
  process.exit(0)
})
