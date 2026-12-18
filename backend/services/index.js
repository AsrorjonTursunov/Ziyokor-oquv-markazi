import { createAuthService } from './authService.js'
import { createNotificationService } from './notificationService.js'
import { createApplicationService } from './applicationService.js'
import { createDashboardService } from './dashboardService.js'
import { createSearchService } from './searchService.js'
import { createBillingService } from './billingService.js'
import { createEnrollmentService } from './enrollmentService.js'
import { createCourseService } from './courseService.js'
import { createTeacherService } from './teacherService.js'
import { createGroupService } from './groupService.js'
import { createStudentService } from './studentService.js'
import { createAttendanceService } from './attendanceService.js'
import { createPaymentService } from './paymentService.js'

/** Builds every service once, with its dependencies, for one app instance. */
export function createServices({ db, config, clock }) {
  const notifications = createNotificationService({ db })
  const billing = createBillingService({ db, clock })
  const enrollments = createEnrollmentService({ db, clock, billing })
  return {
    auth: createAuthService({ db, config }),
    notifications,
    billing,
    enrollments,
    applications: createApplicationService({ db, notifications }),
    dashboard: createDashboardService({ db, clock, billing }),
    search: createSearchService({ db }),
    courses: createCourseService({ db }),
    teachers: createTeacherService({ db }),
    groups: createGroupService({ db, enrollments, billing }),
    students: createStudentService({ db, billing, enrollments, notifications }),
    attendance: createAttendanceService({ db, clock }),
    payments: createPaymentService({ db, clock, billing }),
  }
}
