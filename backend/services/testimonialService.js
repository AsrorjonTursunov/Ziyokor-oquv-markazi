import { notFound } from '../utils/AppError.js'

const toTestimonial = (r) => ({
  id: r.id,
  authorName: r.author_name,
  authorRole: r.author_role,
  text: r.text,
  isPublished: r.is_published === 1,
  sortOrder: r.sort_order,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
})

/** Parents' and students' reviews for the website (TZ §4), entered by the admin. */
export function createTestimonialService({ db }) {
  const statements = {
    list: db.prepare('SELECT * FROM testimonials ORDER BY sort_order, id DESC'),
    get: db.prepare('SELECT * FROM testimonials WHERE id = ?'),
    insert: db.prepare(`INSERT INTO testimonials (author_name, author_role, text, is_published, sort_order)
      VALUES (@authorName, @authorRole, @text, @isPublished, @sortOrder)`),
    update: db.prepare(`UPDATE testimonials SET author_name = @authorName, author_role = @authorRole, text = @text,
      is_published = @isPublished, sort_order = @sortOrder, updated_at = CURRENT_TIMESTAMP WHERE id = @id`),
    remove: db.prepare('DELETE FROM testimonials WHERE id = ?'),
    published: db.prepare('SELECT * FROM testimonials WHERE is_published = 1 ORDER BY sort_order, id DESC LIMIT 12'),
  }
  const row = (input) => ({ ...input, isPublished: input.isPublished ? 1 : 0 })
  function get(id) {
    const found = statements.get.get(id)
    if (!found) throw notFound('Fikr topilmadi.')
    return toTestimonial(found)
  }
  return {
    list: () => statements.list.all().map(toTestimonial),
    get,
    create: (input) => get(Number(statements.insert.run(row(input)).lastInsertRowid)),
    update: db.transaction((id, input) => {
      get(id)
      statements.update.run({ ...row(input), id })
      return get(id)
    }),
    remove: db.transaction((id) => {
      get(id)
      statements.remove.run(id)
    }),
    published: () => statements.published.all().map((t) => ({ id: t.id, authorName: t.author_name, authorRole: t.author_role, text: t.text })),
  }
}
