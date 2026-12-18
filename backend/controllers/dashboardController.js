export function createDashboardController({ dashboard }) {
  return {
    summary(req, res) {
      res.json(dashboard.summary())
    },
  }
}
