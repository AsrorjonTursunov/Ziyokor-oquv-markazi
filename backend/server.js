import express from 'express'
import applications from './routes/applications.js'
const app = express()
app.disable('x-powered-by')
app.use(express.json({ limit: '10kb' }))
app.use('/api/applications', applications)
app.use((err, req, res, next) => {
  console.error(err)
  res.status(err.status || 500).json({ error: 'So‘rovni bajarib bo‘lmadi.' })
})
app.listen(process.env.PORT || 4000, () => console.log('API tayyor'))
