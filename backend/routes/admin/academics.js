import { Router } from 'express'
import { validate } from '../../middleware/validate.js'
import { idParams } from '../../validators/common.js'
import { courseBody, courseListQuery } from '../../validators/courses.js'
import { teacherBody, teacherListQuery } from '../../validators/teachers.js'
import { enrollmentTermsBody, enrollStudentBody, groupBody, groupListQuery, leaveGroupBody } from '../../validators/groups.js'
import { createStudentBody, studentBody, studentListQuery, studentOptionsQuery, studentStatusBody } from '../../validators/students.js'
import { imageBody } from '../../validators/settings.js'
import { crudRouter } from './crud.js'

// Courses, teachers, groups, students and enrollments (TZ §7–§10).

export const courseRoutes = ({ services }) => crudRouter(services.courses, { listQuery: courseListQuery, body: courseBody })

export const teacherRoutes = ({ services }) =>
  crudRouter(services.teachers, {
    listQuery: teacherListQuery,
    body: teacherBody,
    // Photo for the website (TZ §4): uploaded as a resized image from the browser.
    extend: (router, { params }) => {
      router.post('/:id/photo', params, validate(imageBody), (req, res) => {
        res.json(services.teachers.setPhoto(req.valid.params.id, req.valid.body.image))
      })
      router.delete('/:id/photo', params, (req, res) => res.json(services.teachers.removePhoto(req.valid.params.id)))
    },
  })

export function groupRoutes({ services }) {
  const router = crudRouter(services.groups, { listQuery: groupListQuery, body: groupBody })
  // POST /groups/:id/students — add a student to the group.
  router.post('/:id/students', validate(idParams, 'params'), validate(enrollStudentBody), (req, res) => {
    const enrollment = services.enrollments.enroll({ ...req.valid.body, groupId: req.valid.params.id })
    res.status(201).json({ enrollment })
  })
  return router
}

export function enrollmentRoutes({ services }) {
  const router = Router()
  const params = validate(idParams, 'params')
  router.put('/:id', params, validate(enrollmentTermsBody), (req, res) => {
    res.json({ enrollment: services.enrollments.updateTerms(req.valid.params.id, req.valid.body) })
  })
  router.post('/:id/leave', params, validate(leaveGroupBody), (req, res) => {
    res.json({ enrollment: services.enrollments.leave(req.valid.params.id, req.valid.body.leftDate) })
  })
  router.delete('/:id', params, (req, res) => {
    services.enrollments.remove(req.valid.params.id)
    res.json({ ok: true })
  })
  return router
}

export function studentRoutes({ services }) {
  const students = services.students
  const router = Router()
  const params = validate(idParams, 'params')
  router.get('/', validate(studentListQuery, 'query'), (req, res) => res.json(students.list(req.valid.query)))
  router.get('/options', validate(studentOptionsQuery, 'query'), (req, res) => res.json({ items: students.options(req.valid.query) }))
  router.get('/:id', params, (req, res) => res.json(students.get(req.valid.params.id)))
  router.post('/', validate(createStudentBody), (req, res) => res.status(201).json(students.create(req.valid.body)))
  router.put('/:id', params, validate(studentBody), (req, res) => res.json(students.update(req.valid.params.id, req.valid.body)))
  router.patch('/:id/status', params, validate(studentStatusBody), (req, res) => {
    res.json(students.setStatus(req.valid.params.id, req.valid.body.status))
  })
  router.delete('/:id', params, (req, res) => {
    students.remove(req.valid.params.id)
    res.json({ ok: true })
  })
  return router
}
