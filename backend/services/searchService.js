import { containsPattern } from '../utils/sql.js'

const PER_TYPE = 5

/** Global search for the admin header (TZ §5): students, teachers, groups, courses, applications. */
export function createSearchService({ db }) {
  // Phone numbers are matched on digits only, so "90 123" finds "+998901234567".
  const phoneMatch = (column) => `(@digits <> '' AND replace(${column}, '+', '') LIKE @digitsLike)`
  const statements = {
    students: db.prepare(`SELECT id, full_name, phone, status FROM students
      WHERE full_name LIKE @like ESCAPE '\\' OR ${phoneMatch('phone')}
      ORDER BY full_name LIMIT ${PER_TYPE}`),
    teachers: db.prepare(`SELECT id, full_name, phone, specialization FROM teachers
      WHERE full_name LIKE @like ESCAPE '\\' OR specialization LIKE @like ESCAPE '\\' OR ${phoneMatch("COALESCE(phone, '')")}
      ORDER BY full_name LIMIT ${PER_TYPE}`),
    groups: db.prepare(`SELECT g.id, g.name, c.name AS course_name FROM groups g JOIN courses c ON c.id = g.course_id
      WHERE g.name LIKE @like ESCAPE '\\'
      ORDER BY g.name LIMIT ${PER_TYPE}`),
    courses: db.prepare(`SELECT id, name, status FROM courses
      WHERE name LIKE @like ESCAPE '\\'
      ORDER BY name LIMIT ${PER_TYPE}`),
    applications: db.prepare(`SELECT id, name, phone, course_name FROM applications
      WHERE name LIKE @like ESCAPE '\\' OR ${phoneMatch('phone')}
      ORDER BY created_at DESC LIMIT ${PER_TYPE}`),
  }

  return {
    search(query) {
      const term = query.trim()
      const digits = term.replace(/\D/g, '')
      const params = {
        like: containsPattern(term),
        digits: digits.length >= 3 ? digits : '',
        digitsLike: containsPattern(digits),
      }
      return [
        ...statements.students.all(params).map((r) => ({
          type: 'student', id: r.id, title: r.full_name, subtitle: r.phone, link: `/admin/students/${r.id}`,
        })),
        ...statements.teachers.all(params).map((r) => ({
          type: 'teacher', id: r.id, title: r.full_name, subtitle: r.specialization || r.phone || '', link: `/admin/teachers/${r.id}`,
        })),
        ...statements.groups.all(params).map((r) => ({
          type: 'group', id: r.id, title: r.name, subtitle: r.course_name, link: `/admin/groups?id=${r.id}`,
        })),
        ...statements.courses.all(params).map((r) => ({
          type: 'course', id: r.id, title: r.name, subtitle: '', link: `/admin/courses?id=${r.id}`,
        })),
        ...statements.applications.all(params).map((r) => ({
          type: 'application', id: r.id, title: r.name, subtitle: `${r.phone} · ${r.course_name}`, link: `/admin/applications?id=${r.id}`,
        })),
      ]
    },
  }
}
