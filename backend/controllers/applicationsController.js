export function createApplicationsController({ applications }) {
  return {
    submit(req, res) {
      applications.submit(req.valid.body)
      // The id is not returned: sequential ids would reveal how many applications exist.
      res.status(201).json({ ok: true })
    },
  }
}
