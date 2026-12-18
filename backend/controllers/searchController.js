export function createSearchController({ search }) {
  return {
    search(req, res) {
      res.json({ results: search.search(req.valid.query.q) })
    },
  }
}
