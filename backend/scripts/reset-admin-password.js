// Sets a new administrator password and signs out every existing session.
// Usage on the server:  npm run reset-admin-password
import { askNewPassword, runScript } from './lib.js'

await runScript(async ({ auth, prompt }) => {
  const usernames = auth.listUsernames()
  if (usernames.length === 0) {
    console.error('Admin hali yaratilmagan. Avval: npm run create-admin')
    process.exitCode = 1
    return
  }
  const username = usernames.length === 1 ? usernames[0] : (await prompt.ask(`Login (${usernames.join(', ')}): `)).trim()
  console.log(`\nAdmin: ${username}`)
  const password = await askNewPassword(prompt, username)
  await auth.setPassword(username, password)
  console.log('\nParol yangilandi. Barcha faol sessiyalar bekor qilindi.')
})
