// Content for the public website (TZ §4). Only what the admin has published:
// public courses and teachers, published results (short names) and reviews.
// No phone numbers or other personal data of students leave the admin panel.

export function createPublicSiteService({ db, settings, teachers, results, testimonials }) {
  const statements = {
    courses: db.prepare(`SELECT id, name, description, duration_months FROM courses
      WHERE status = 'active' AND is_public = 1 ORDER BY name COLLATE NOCASE`),
    stats: db.prepare(`SELECT
        (SELECT COUNT(*) FROM students WHERE status = 'active') AS students,
        (SELECT COUNT(*) FROM teachers WHERE status = 'active') AS teachers,
        (SELECT COUNT(*) FROM courses WHERE status = 'active' AND is_public = 1) AS courses,
        (SELECT COUNT(*) FROM groups WHERE status = 'active') AS groups`),
  }

  return {
    site() {
      const { center, system } = settings.get()
      return {
        center,
        courses: statements.courses.all().map((c) => ({ id: c.id, name: c.name, description: c.description, durationMonths: c.duration_months })),
        teachers: teachers.published(),
        results: results.published(),
        testimonials: testimonials.published(),
        stats: system.showStats ? statements.stats.get() : null,
      }
    },
  }
}
