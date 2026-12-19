import { createAuthService } from './authService.js'
import { createNotificationService } from './notificationService.js'
import { createApplicationService } from './applicationService.js'
import { createDashboardService } from './dashboardService.js'
import { createReportService } from './reportService.js'
import { createSearchService } from './searchService.js'
import { createBillingService } from './billingService.js'
import { createEnrollmentService } from './enrollmentService.js'
import { createCourseService } from './courseService.js'
import { createTeacherService } from './teacherService.js'
import { createGroupService } from './groupService.js'
import { createStudentService } from './studentService.js'
import { createAttendanceService } from './attendanceService.js'
import { createPaymentService } from './paymentService.js'
import { createUploadService } from './uploadService.js'
import { createSettingsService } from './settingsService.js'
import { createResultService } from './resultService.js'
import { createTestimonialService } from './testimonialService.js'
import { createReminderService } from './reminderService.js'
import { createPublicSiteService } from './publicSiteService.js'

/** Builds every service once, with its dependencies, for one app instance. */
export function createServices({ db, config, clock, log }) {
  const notifications = createNotificationService({ db })
  const billing = createBillingService({ db, clock })
  const enrollments = createEnrollmentService({ db, clock, billing })
  const uploads = createUploadService({ dir: config.uploadDir, log })
  const settings = createSettingsService({ db })
  const teachers = createTeacherService({ db, uploads })
  const results = createResultService({ db, clock, uploads })
  const testimonials = createTestimonialService({ db })
  const reports = createReportService({ db, clock, billing })
  return {
    auth: createAuthService({ db, config }),
    notifications,
    billing,
    enrollments,
    applications: createApplicationService({ db, notifications }),
    dashboard: createDashboardService({ db, clock, billing, reports }),
    reports,
    search: createSearchService({ db }),
    courses: createCourseService({ db }),
    teachers,
    groups: createGroupService({ db, enrollments, billing }),
    students: createStudentService({ db, billing, enrollments, notifications, uploads }),
    attendance: createAttendanceService({ db, clock }),
    payments: createPaymentService({ db, clock, billing }),
    uploads,
    settings,
    results,
    testimonials,
    reminders: createReminderService({ db, clock, billing, settings, notifications }),
    publicSite: createPublicSiteService({ db, settings, teachers, results, testimonials }),
  }
}
