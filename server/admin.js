// Admin rights are managed here, on the server, and nowhere else:
//   npm run admin -- list
//   npm run admin -- grant <email> [--yes]
//   npm run admin -- revoke <email> [--yes]
// Works on the same database as the server: DB_PATH from server/.env, or from the shell if you set it there for the server.
import './env.js'
import fs from 'node:fs'
import { resolveDbPath } from './config.js'

const USAGE = 'Usage: npm run admin -- list | grant <email> [--yes] | revoke <email> [--yes]'
// Names and e-mails are typed by users: quoted, so control characters cannot disguise an account
const describe = (u) => `#${u.id}  ${JSON.stringify(u.email)}  ${JSON.stringify(u.name)}  registered ${u.created_at}`

let closeDb = () => {}

async function main(args) {
  const confirmed = args.includes('--yes')
  const [command, email, ...rest] = args.filter((a) => a !== '--yes')
  const isList = command === 'list' && !email
  const isChange = ['grant', 'revoke'].includes(command) && email && !rest.length
  if (!isList && !isChange) throw new Error(USAGE)

  // Opening a missing file would create an empty database, so look first
  const dbPath = resolveDbPath()
  if (!fs.existsSync(dbPath)) throw new Error(`No database at ${dbPath}. Start the server once, or set DB_PATH as for the server.`)
  console.log(`Database: ${dbPath}`)
  const { db, initDb, findUserByEmail, setUserAdmin, listAdmins } = await import('./db.js')
  closeDb = () => db.close()
  await initDb()

  if (isList) {
    const admins = await listAdmins()
    console.log(admins.length ? admins.map(describe).join('\n') : 'No admins yet.')
    return
  }

  const user = await findUserByEmail(email.trim())
  if (!user) throw new Error(`No account with the e-mail ${email}. Register it first.`)
  console.log(describe(user))
  const grant = command === 'grant'
  if (!!user.is_admin === grant) {
    console.log(grant ? 'Already an admin.' : 'Not an admin.')
    return
  }
  if (!confirmed) {
    throw new Error(
      'Nothing changed. E-mail addresses are not verified, so make sure this account belongs to the right person, ' +
        `then run: npm run admin -- ${command} ${user.email} --yes`
    )
  }
  await setUserAdmin(user.id, grant)
  console.log(grant ? 'Admin rights granted.' : 'Admin rights revoked.')
}

try {
  await main(process.argv.slice(2))
} catch (e) {
  console.error(e.message)
  process.exitCode = 1
} finally {
  closeDb()
}
