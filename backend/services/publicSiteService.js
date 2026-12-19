// Content for the public website (TZ §4). Only what the admin has published:
// public courses and teachers, published results (short names) and reviews.
// No phone numbers or other personal data of students leave the admin panel.

export function createPublicSiteService({ db, settings, teachers, results, testimonials }) {
  const statements = {
    courses: db.prepare(`SELECT id, name, description, monthly_price, duration_months FROM courses
      WHERE status = 'active' AND is_public = 1 ORDER BY name COLLATE NOCASE`),
    // Active groups of public courses: their lesson times and teachers. A teacher is
    // named only if the admin publishes them on the website.
    groups: db.prepare(`SELECT g.course_id, g.lesson_days, g.start_time, g.end_time,
        CASE WHEN t.status = 'active' AND t.is_public = 1 THEN t.id END AS teacher_id,
        CASE WHEN t.status = 'active' AND t.is_public = 1 THEN t.full_name END AS teacher_name
      FROM groups g
      JOIN courses c ON c.id = g.course_id AND c.status = 'active' AND c.is_public = 1
      LEFT JOIN teachers t ON t.id = g.teacher_id
      WHERE g.status = 'active'
      ORDER BY g.start_time, g.lesson_days`),
    stats: db.prepare(`SELECT
        (SELECT COUNT(*) FROM students WHERE status = 'active') AS students,
        (SELECT COUNT(*) FROM teachers WHERE status = 'active') AS teachers,
        (SELECT COUNT(*) FROM courses WHERE status = 'active' AND is_public = 1) AS courses,
        (SELECT COUNT(*) FROM groups WHERE status = 'active') AS groups`),
  }

  /** course id → { teachers: [{ id, fullName }], schedule: [{ days, startTime, endTime }] }, without repeats. */
  function groupDetails() {
    const byCourse = new Map()
    for (const g of statements.groups.all()) {
      if (!byCourse.has(g.course_id)) byCourse.set(g.course_id, { teachers: new Map(), schedule: new Map() })
      const course = byCourse.get(g.course_id)
      if (g.teacher_id && !course.teachers.has(g.teacher_id)) course.teachers.set(g.teacher_id, { id: g.teacher_id, fullName: g.teacher_name })
      const key = `${g.lesson_days}|${g.start_time}|${g.end_time}`
      if (!course.schedule.has(key)) {
        course.schedule.set(key, { days: g.lesson_days.split(',').map(Number), startTime: g.start_time, endTime: g.end_time })
      }
    }
    return byCourse
  }

  function courses() {
    const details = groupDetails()
    return statements.courses.all().map((c) => {
      const extra = details.get(c.id)
      return {
        id: c.id,
        name: c.name,
        description: c.description,
        monthlyPrice: c.monthly_price,
        durationMonths: c.duration_months,
        teachers: extra ? [...extra.teachers.values()] : [],
        schedule: extra ? [...extra.schedule.values()] : [],
      }
    })
  }

  return {
    site() {
      const { center, system } = settings.get()
      return {
        center,
        courses: courses(),
        teachers: teachers.published(),
        results: results.published(),
        testimonials: testimonials.published(),
        stats: system.showStats ? statements.stats.get() : null,
      }
    },
  }
}
