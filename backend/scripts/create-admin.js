// Creates the first (and for now only) administrator account.
// Usage on the server:  npm run create-admin
import { askNewPassword, runScript } from './lib.js'

await runScript(async ({ auth, prompt }) => {
  if (auth.adminCount() > 0) {
    console.error('Admin allaqachon yaratilgan. Parolni almashtirish uchun: npm run reset-admin-password')
    process.exitCode = 1
    return
  }
  console.log('\nZIYOKOR — administrator yaratish\n')
  const username = (await prompt.ask('Login (lotin harflari, raqamlar, . _ -): ')).trim()
  const fullName = (await prompt.ask('To‘liq ism (ixtiyoriy): ')).trim()
  const password = await askNewPassword(prompt, username)
  const admin = await auth.createAdmin({ username, fullName, password })
  console.log(`\nAdmin yaratildi: ${admin.username}. Endi /admin/login sahifasi orqali kiring.`)
})
