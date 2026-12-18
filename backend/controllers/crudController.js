/**
 * The standard list / options / get / create / update / remove handlers for a
 * service with that interface. Input always comes from req.valid (validated).
 */
export function createCrudController(service) {
  return {
    list(req, res) {
      res.json(service.list(req.valid.query))
    },
    options(req, res) {
      res.json({ items: service.options(req.valid?.query ?? {}) })
    },
    get(req, res) {
      res.json(service.get(req.valid.params.id))
    },
    create(req, res) {
      res.status(201).json(service.create(req.valid.body))
    },
    update(req, res) {
      res.json(service.update(req.valid.params.id, req.valid.body))
    },
    remove(req, res) {
      const result = service.remove(req.valid.params.id)
      res.json({ ok: true, ...result })
    },
  }
}
