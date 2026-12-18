import { createAuthService } from './authService.js'
import { createNotificationService } from './notificationService.js'
import { createApplicationService } from './applicationService.js'
import { createDashboardService } from './dashboardService.js'
import { createSearchService } from './searchService.js'

/** Builds every service once, with its dependencies, for one app instance. */
export function createServices({ db, config, clock }) {
  const notifications = createNotificationService({ db })
  return {
    auth: createAuthService({ db, config }),
    notifications,
    applications: createApplicationService({ db, notifications }),
    dashboard: createDashboardService({ db, clock }),
    search: createSearchService({ db }),
  }
}
