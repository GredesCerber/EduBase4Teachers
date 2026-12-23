// Loads server/.env, wherever the process was started from. Import this before anything that reads
// process.env while loading (db.js opens the database then). Variables set in the shell win.
import { fileURLToPath } from 'node:url'
import dotenv from 'dotenv'

// Tests set their own environment; do not let a developer's .env leak into them
if (process.env.NODE_ENV !== 'test') dotenv.config({ path: fileURLToPath(new URL('.env', import.meta.url)) })
