// PDF and Excel export of the reports (TZ §15).
// Each report becomes one table model (title, sections, columns, rows), and
// both formats are rendered from that model, so they always show the same data.
import { createRequire } from 'node:module'
import path from 'node:path'
import PDFDocument from 'pdfkit'
import writeExcelFile from 'write-excel-file/node'

const require = createRequire(import.meta.url)
// DejaVu Sans covers Uzbek Latin (o‘, g‘, ’) and Cyrillic names.
const FONT_DIR = path.join(path.dirname(require.resolve('dejavu-fonts-ttf/package.json')), 'ttf')
const FONTS = { body: path.join(FONT_DIR, 'DejaVuSans.ttf'), bold: path.join(FONT_DIR, 'DejaVuSans-Bold.ttf') }

const MONTHS = ['Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'Iyun', 'Iyul', 'Avgust', 'Sentabr', 'Oktabr', 'Noyabr', 'Dekabr']
const METHODS = { cash: 'Naqd', card: 'Karta', transfer: 'Bank o‘tkazmasi', click: 'Click', payme: 'Payme', uzum: 'Uzum', other: 'Boshqa' }
const STATUS = { active: 'Faol', inactive: 'Nofaol' }

// ── Formatting ───────────────────────────────────────────────────────────────

const NBSP = '\u00A0'
const grouped = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, NBSP)
export const formatDate = (iso) => (iso ? `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}` : '—')
export const formatMonth = (period) => `${MONTHS[Number(period.slice(5, 7)) - 1]} ${period.slice(0, 4)}`
const formatPeriod = (key) => (key.length === 10 ? formatDate(key) : key.length === 7 ? formatMonth(key) : key)
const rangeLabel = (from, to) => `${formatDate(from)} – ${formatDate(to)}`

/** Cell text for the PDF. */
function display(value, type) {
  if (value === null || value === undefined || value === '') return '—'
  switch (type) {
    case 'money':
      return `${grouped(value)}${NBSP}so‘m`
    case 'int':
      return grouped(value)
    case 'decimal':
      return String(value).replace('.', ',')
    case 'percent':
      return `${String(Math.round(value * 1000) / 10).replace('.', ',')}%`
    case 'date':
      return formatDate(value)
    case 'period':
      return formatPeriod(value)
    default:
      return String(value)
  }
}

// ── Table models ─────────────────────────────────────────────────────────────

const col = (label, type = 'text', width = 1) => ({ label, type, width })
const sum = (rows, i) => rows.reduce((s, r) => s + (Number(r[i]) || 0), 0)

const BUILDERS = {
  revenue(d) {
    const byMonth = d.granularity !== 'day'
    const unit = { day: 'Kun', month: 'Oy', year: 'Yil' }[d.granularity]
    const rows = d.series.map((x) => [x.period, x.count, x.total, ...(byMonth ? [x.billed] : [])])
    const methodTotal = d.byMethod.reduce((s, m) => s + m.total, 0)
    return {
      title: { day: 'Kunlik tushum', month: 'Oylik tushum', year: 'Yillik tushum' }[d.granularity],
      slug: { day: 'kunlik-tushum', month: 'oylik-tushum', year: 'yillik-tushum' }[d.granularity],
      subtitle: rangeLabel(d.from, d.to),
      sections: [
        {
          name: 'Tushum',
          columns: [col(unit, 'period', 1.4), col('To‘lovlar soni', 'int'), col('Tushum', 'money', 1.4), ...(byMonth ? [col('Hisoblangan', 'money', 1.4)] : [])],
          rows,
          total: ['Jami', sum(rows, 1), sum(rows, 2), ...(byMonth ? [sum(rows, 3)] : [])],
        },
        {
          name: 'To‘lov usullari',
          columns: [col('To‘lov usuli', 'text', 1.6), col('Soni', 'int'), col('Summa', 'money', 1.4), col('Ulushi', 'percent')],
          rows: d.byMethod.map((m) => [METHODS[m.method] ?? m.method, m.count, m.total, methodTotal ? m.total / methodTotal : null]),
          total: ['Jami', d.summary.count, methodTotal, methodTotal ? 1 : null],
        },
      ],
    }
  },

  students(d) {
    const s = d.summary
    return {
      title: 'O‘quvchilar statistikasi',
      slug: 'oquvchilar',
      subtitle: rangeLabel(d.from, d.to),
      sections: [
        {
          name: 'Umumiy',
          columns: [col('Ko‘rsatkich', 'text', 2.4), col('Soni', 'int')],
          rows: [
            ['Jami o‘quvchilar', s.total],
            ['Faol', s.active],
            ['Nofaol', s.inactive],
            ['Hozir guruhda o‘qiyotganlar', s.studyingNow],
            ['Faol, lekin guruhsiz', s.withoutGroup],
            ['Davr ichida ro‘yxatdan o‘tganlar', s.newInRange],
          ],
        },
        {
          name: 'Oylar bo‘yicha',
          columns: [col('Oy', 'period', 1.4), col('O‘qiganlar', 'int'), col('Yangi ro‘yxatdan o‘tganlar', 'int', 1.4), col('Ketganlar', 'int')],
          rows: d.series.map((x) => [x.period, x.studying, x.joined, x.left]),
        },
        {
          name: 'Kurslar bo‘yicha',
          columns: [col('Kurs', 'text', 2.4), col('O‘quvchilar', 'int')],
          rows: d.byCourse.map((c) => [c.name, c.students]),
        },
      ],
    }
  },

  attendance(d) {
    const groupRows = d.groups.map((g) => [g.name, g.courseName, g.teacherName ?? '', g.lessons, g.marks, g.present, g.late, g.absent, g.rate])
    const s = d.summary
    return {
      title: d.group ? `Davomat hisoboti: ${d.group.name}` : 'Davomat hisoboti',
      slug: 'davomat',
      subtitle: rangeLabel(d.from, d.to),
      sections: [
        {
          name: 'Guruhlar',
          columns: [
            col('Guruh', 'text', 1.4), col('Kurs', 'text', 1.4), col('O‘qituvchi', 'text', 1.4), col('Darslar', 'int', 0.8),
            col('Belgilar', 'int', 0.8), col('Keldi', 'int', 0.8), col('Kechikdi', 'int', 0.8), col('Kelmadi', 'int', 0.8), col('Davomat', 'percent', 0.9),
          ],
          rows: groupRows,
          total: ['Jami', '', '', s.lessons, s.marks, s.present, s.late, s.absent, s.rate],
        },
        {
          name: 'Oylar bo‘yicha',
          columns: [col('Oy', 'period', 1.4), col('Keldi', 'int'), col('Kechikdi', 'int'), col('Kelmadi', 'int'), col('Davomat', 'percent')],
          rows: d.series.map((x) => [x.period, x.present, x.late, x.absent, x.rate]),
        },
        {
          name: 'Davomati past',
          heading: 'Davomati 70% dan past o‘quvchilar (kamida 3 ta dars)',
          columns: [col('O‘quvchi', 'text', 2), col('Telefon', 'text', 1.4), col('Belgilar', 'int'), col('Kelmadi', 'int'), col('Davomat', 'percent')],
          rows: d.lowAttendance.map((x) => [x.fullName, x.phone, x.marks, x.absent, x.rate]),
        },
      ],
    }
  },

  debt(d) {
    const rows = d.items.map((x) => [x.fullName, x.phone, x.groups, x.monthly || null, x.balance, x.monthsOwed, x.oldestUnpaid, x.lastPaidDate])
    return {
      title: 'Qarzdorlik hisoboti',
      slug: 'qarzdorlik',
      subtitle: `${formatDate(d.date)} holatiga`,
      sections: [
        {
          name: 'Qarzdorlar',
          columns: [
            col('O‘quvchi', 'text', 1.7), col('Telefon', 'text', 1.2), col('Guruhlar', 'text', 1.5), col('Oylik to‘lov', 'money', 1.2),
            col('Qarz', 'money', 1.2), col('Necha oylik', 'decimal', 0.8), col('Qaysi oydan', 'period', 1.1), col('Oxirgi to‘lov', 'date', 1),
          ],
          rows,
          total: ['Jami', '', `${d.summary.debtors} nafar`, '', d.summary.total, '', '', ''],
        },
      ],
    }
  },

  courses(d) {
    const rows = d.items.map((c) => [c.name, STATUS[c.status], c.monthlyPrice, c.groups, c.students, c.joined, c.left, c.billed, c.discounts])
    return {
      title: 'Kurslar statistikasi',
      slug: 'kurslar',
      subtitle: rangeLabel(d.from, d.to),
      sections: [
        {
          name: 'Kurslar',
          columns: [
            col('Kurs', 'text', 1.8), col('Holat', 'text', 0.8), col('Oylik narx', 'money', 1.2), col('Guruhlar', 'int', 0.8), col('O‘quvchilar', 'int', 0.9),
            col('Qo‘shilgan', 'int', 0.9), col('Chiqqan', 'int', 0.8), col('Hisoblangan', 'money', 1.3), col('Chegirmalar', 'money', 1.2),
          ],
          rows,
          total: ['Jami', '', '', sum(rows, 3), sum(rows, 4), sum(rows, 5), sum(rows, 6), sum(rows, 7), sum(rows, 8)],
        },
      ],
    }
  },

  teachers(d) {
    const rows = d.items.map((t) => [t.fullName, t.specialization, STATUS[t.status], t.groups, t.students, t.lessons, t.rate, t.billed])
    return {
      title: 'O‘qituvchilar faoliyati',
      slug: 'oqituvchilar',
      subtitle: rangeLabel(d.from, d.to),
      sections: [
        {
          name: 'O‘qituvchilar',
          columns: [
            col('O‘qituvchi', 'text', 1.7), col('Mutaxassislik', 'text', 1.5), col('Holat', 'text', 0.8), col('Guruhlar', 'int', 0.8),
            col('O‘quvchilar', 'int', 0.9), col('O‘tilgan darslar', 'int', 1), col('Davomat', 'percent', 0.9), col('Hisoblangan', 'money', 1.3),
          ],
          rows,
          total: ['Jami', '', '', sum(rows, 3), sum(rows, 4), sum(rows, 5), null, sum(rows, 7)],
        },
      ],
    }
  },
}

/** The table model of a report's data. */
export function buildReportTable(report, data) {
  return BUILDERS[report](data)
}

export function exportFileName(model, data, format) {
  const range = data.from ? `${data.from}_${data.to}` : data.date
  return `ziyokor-${model.slug}-${range}.${format}`
}

// ── Excel ────────────────────────────────────────────────────────────────────

const XLSX_FORMAT = { money: '#,##0', int: '#,##0', decimal: '0.0', percent: '0.0%' }
const sheetName = (name, used) => {
  let base = name.replace(/[[\]:*?/\\]/g, ' ').slice(0, 31)
  for (let i = 2; used.has(base); i++) base = `${name.slice(0, 28)} ${i}`
  used.add(base)
  return base
}

function xlsxCell(value, type, extra = {}) {
  if (value === null || value === undefined || value === '') return { value: null, ...extra }
  if (type === 'period') return { value: formatPeriod(value), ...extra }
  if (type === 'date') return { value: formatDate(value), ...extra }
  if (XLSX_FORMAT[type] && typeof value === 'number') return { value, type: Number, format: XLSX_FORMAT[type], ...extra }
  return { value: String(value), type: String, ...extra }
}

export async function toXlsx(model, { centerName, generatedAt }) {
  const used = new Set()
  const sheets = model.sections.map((section) => {
    const width = section.columns.length
    const data = [
      [{ value: `${centerName} — ${model.title}`, fontWeight: 'bold', fontSize: 13, columnSpan: width }],
      [{ value: `${model.subtitle}. Tuzilgan: ${generatedAt}`, textColor: '#5f5a50', columnSpan: width }],
      ...(section.heading ? [[{ value: section.heading, fontWeight: 'bold', columnSpan: width }]] : []),
      [],
      section.columns.map((c) => ({ value: c.label, fontWeight: 'bold', backgroundColor: '#EFE8D8', bottomBorderStyle: 'thin', wrap: true })),
      ...(section.rows.length
        ? section.rows.map((row) => row.map((v, i) => xlsxCell(v, section.columns[i].type)))
        : [[{ value: 'Ma’lumot yo‘q', textColor: '#5f5a50', columnSpan: width }]]),
      ...(section.total
        ? [section.total.map((v, i) => xlsxCell(v, section.columns[i].type, { fontWeight: 'bold', topBorderStyle: 'thin' }))]
        : []),
    ]
    const headerRow = data.findIndex((r) => r[0]?.backgroundColor)
    return {
      sheet: sheetName(section.name, used),
      data,
      columns: section.columns.map((c) => ({ width: Math.max(10, Math.round(c.width * 14)) })),
      stickyRowsCount: headerRow + 1,
      orientation: section.columns.length > 5 ? 'landscape' : 'portrait',
    }
  })
  return writeExcelFile(sheets, { fontFamily: 'Calibri', fontSize: 11 }).toBuffer()
}

// ── PDF ──────────────────────────────────────────────────────────────────────

const INK = '#1f1d1a'
const MUTED = '#5f5a50'
const GREEN = '#174c38'
const HEAD_BG = '#efe8d8'
const ZEBRA = '#faf7f0'
const LINE = '#d9cfb8'
const NUMERIC = new Set(['money', 'int', 'decimal', 'percent'])

export function toPdf(model, { centerName, generatedAt }) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      layout: 'landscape',
      margins: { top: 40, bottom: 48, left: 40, right: 40 },
      bufferPages: true,
      info: { Title: `${centerName} — ${model.title}`, Author: centerName, Creator: 'ZIYOKOR boshqaruv tizimi' },
    })
    const chunks = []
    doc.on('data', (c) => chunks.push(c))
    doc.on('end', () => resolve(Buffer.concat(chunks)))
    doc.on('error', reject)
    doc.registerFont('body', FONTS.body)
    doc.registerFont('bold', FONTS.bold)

    const left = doc.page.margins.left
    const width = doc.page.width - left - doc.page.margins.right
    const bottom = () => doc.page.height - doc.page.margins.bottom

    // Title block
    doc.font('bold').fontSize(16).fillColor(GREEN).text(centerName, left, 40)
    doc.font('bold').fontSize(13).fillColor(INK).text(model.title)
    doc.font('body').fontSize(9).fillColor(MUTED).text(`${model.subtitle}  ·  Tuzilgan: ${generatedAt}`)
    doc.moveDown(0.8)

    for (const section of model.sections) {
      const weights = section.columns.reduce((s, c) => s + c.width, 0)
      const widths = section.columns.map((c) => (c.width / weights) * width)
      const pad = 4

      const rowHeight = (cells, font) => {
        doc.font(font).fontSize(8.5)
        return Math.max(...cells.map((t, i) => doc.heightOfString(t, { width: widths[i] - pad * 2 }))) + pad * 2
      }
      const drawRow = (cells, { font = 'body', fill = null, rule = false } = {}) => {
        const h = rowHeight(cells, font)
        if (doc.y + h > bottom()) {
          doc.addPage()
          drawHeader()
        }
        const y = doc.y
        if (fill) doc.rect(left, y, width, h).fill(fill)
        if (rule) doc.moveTo(left, y).lineTo(left + width, y).lineWidth(0.8).strokeColor(INK).stroke()
        let x = left
        doc.font(font).fontSize(8.5).fillColor(INK)
        cells.forEach((text, i) => {
          const align = NUMERIC.has(section.columns[i].type) ? 'right' : 'left'
          doc.text(text, x + pad, y + pad, { width: widths[i] - pad * 2, align })
          x += widths[i]
        })
        doc.moveTo(left, y + h).lineTo(left + width, y + h).lineWidth(0.4).strokeColor(LINE).stroke()
        doc.x = left
        doc.y = y + h
      }
      const drawHeader = () => drawRow(section.columns.map((c) => c.label), { font: 'bold', fill: HEAD_BG })

      // Keep the section heading with at least its table header and one row.
      if (doc.y + 70 > bottom()) doc.addPage()
      doc.font('bold').fontSize(11).fillColor(GREEN).text(section.heading ?? section.name, left)
      doc.moveDown(0.3)
      drawHeader()
      if (!section.rows.length) {
        doc.font('body').fontSize(8.5).fillColor(MUTED).text('Ma’lumot yo‘q', left + pad, doc.y + pad)
        doc.y += pad
      }
      section.rows.forEach((row, n) => {
        drawRow(row.map((v, i) => display(v, section.columns[i].type)), { fill: n % 2 ? ZEBRA : null })
      })
      if (section.total) {
        drawRow(section.total.map((v, i) => (i === 0 ? String(v) : display(v === '' ? null : v, section.columns[i].type)).replace(/^—$/, '')), {
          font: 'bold',
          rule: true,
        })
      }
      doc.moveDown(1.2)
    }

    // Footer with page numbers on every page.
    const range = doc.bufferedPageRange()
    for (let i = range.start; i < range.start + range.count; i++) {
      doc.switchToPage(i)
      // The footer sits below the bottom margin; without this pdfkit would start a new page.
      const margin = doc.page.margins.bottom
      doc.page.margins.bottom = 0
      const y = doc.page.height - 30
      doc.font('body').fontSize(7.5).fillColor(MUTED)
      doc.text(`${centerName} · ${model.title}`, left, y, { width: width / 2, lineBreak: false })
      doc.text(`${i + 1} / ${range.count}`, left + width / 2, y, { width: width / 2, align: 'right', lineBreak: false })
      doc.page.margins.bottom = margin
    }
    doc.end()
  })
}
