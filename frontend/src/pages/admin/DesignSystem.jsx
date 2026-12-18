// DEVELOPMENT ONLY. A gallery of the design system for review. It is excluded from
// the production build (see AdminApp.jsx). The rows below are visual samples only
// and are never stored or shown anywhere else.
import { useState } from 'react'
import { Banknote, GraduationCap, HandCoins, Inbox, Pencil, Plus, Search, Trash2, User } from 'lucide-react'
import {
  Alert, Badge, Button, Card, DataTable, EmptyState, ErrorState, Field, Input, Modal, Money, PageHeader, Pagination, PasswordInput, Select, Skeleton, StatCard, Textarea,
} from '../../components/ui/index.js'
import { useToast } from '../../context/ToastContext.jsx'
import { useConfirm } from '../../context/ConfirmContext.jsx'
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js'
import { formatMoney } from '../../utils/format.js'

const SAMPLE_ROWS = [
  { id: 1, name: 'Namuna Birinchi', phone: '+998 00 000 00 01', group: 'Namuna guruh A', balance: 0 },
  { id: 2, name: 'Namuna Ikkinchi', phone: '+998 00 000 00 02', group: 'Namuna guruh B', balance: 250000 },
  { id: 3, name: 'Namuna Uchinchi', phone: '+998 00 000 00 03', group: 'Namuna guruh A', balance: 0 },
]

export default function DesignSystem() {
  useDocumentTitle('Dizayn tizimi')
  const toast = useToast()
  const confirm = useConfirm()
  const [modalOpen, setModalOpen] = useState(false)
  const [page, setPage] = useState(3)
  const [tableLoading, setTableLoading] = useState(false)

  const askDelete = async () => {
    const ok = await confirm({
      title: 'O‘chirishni tasdiqlang',
      message: 'Bu namuna tasdiqlash oynasi. Haqiqiy sahifalarda o‘chirishdan oldin aynan shunday oyna chiqadi.',
      confirmLabel: 'O‘chirish',
      tone: 'danger',
    })
    toast[ok ? 'success' : 'info'](ok ? 'Tasdiqlandi (namuna).' : 'Bekor qilindi.')
  }

  return (
    <div className="ds">
      <PageHeader
        breadcrumbs={[{ label: 'Boshqaruv', to: '/admin/dashboard' }, { label: 'Dizayn tizimi' }]}
        title="Dizayn tizimi"
        description="Faqat ishlab chiqish rejimida ko‘rinadi. Barcha sahifalar shu komponentlardan quriladi."
        actions={<Badge tone="warning">Faqat dev</Badge>}
      />

      <Card title="Tugmalar">
        <div className="ds-row">
          <Button icon={Plus}>Asosiy</Button>
          <Button variant="secondary" icon={Pencil}>Ikkinchi darajali</Button>
          <Button variant="ghost">Shaffof</Button>
          <Button variant="danger" icon={Trash2}>O‘chirish</Button>
          <Button variant="gold">Oltin urg‘u</Button>
          <Button loading>Saqlanmoqda</Button>
          <Button disabled>Faol emas</Button>
          <Button variant="secondary" icon={Search} aria-label="Qidirish" />
        </div>
        <div className="ds-row">
          <Button size="sm">Kichik</Button>
          <Button>O‘rta</Button>
          <Button size="lg">Katta</Button>
        </div>
      </Card>

      <Card title="Forma elementlari">
        <div className="ds-form">
          <Field label="Ism familiya" required hint="Pasportdagidek yozing.">
            <Input icon={User} placeholder="Ism familiya" />
          </Field>
          <Field label="Telefon" required error="Telefon raqami +998901234567 ko‘rinishida bo‘lishi kerak.">
            <Input defaultValue="90123" inputMode="tel" />
          </Field>
          <Field label="Kurs">
            <Select defaultValue="">
              <option value="">Tanlang</option>
              <option>Namuna kurs</option>
            </Select>
          </Field>
          <Field label="Parol">
            <PasswordInput defaultValue="namuna-parol" />
          </Field>
          <Field label="Izoh" className="ds-form__wide">
            <Textarea placeholder="Qo‘shimcha ma’lumot" />
          </Field>
        </div>
      </Card>

      <Card title="Holat belgilari va ogohlantirishlar">
        <div className="ds-row">
          <Badge>Neytral</Badge>
          <Badge tone="success">Faol</Badge>
          <Badge tone="gold">Yangi</Badge>
          <Badge tone="info">Ko‘rib chiqilmoqda</Badge>
          <Badge tone="warning">Muddati yaqin</Badge>
          <Badge tone="danger">Qarzdor</Badge>
        </div>
        <div className="ds-stack">
          <Alert tone="success">Ma’lumotlar saqlandi.</Alert>
          <Alert tone="info">Davomat bugun hali kiritilmagan.</Alert>
          <Alert tone="warning">3 nafar o‘quvchining to‘lov muddati yaqinlashmoqda.</Alert>
          <Alert tone="danger">Login yoki parol noto‘g‘ri.</Alert>
        </div>
      </Card>

      <section className="dash-stats">
        <StatCard icon={GraduationCap} label="Yashil karta" value="128" hint="izoh matni" />
        <StatCard icon={Banknote} tone="gold" label="Oltin karta" value={<Money value={12500000} />} hint="izoh matni" />
        <StatCard icon={HandCoins} tone="walnut" label="Yong‘oq karta" value={<Money value={750000} />} hint="izoh matni" />
        <StatCard icon={Inbox} label="Yuklanmoqda" loading />
      </section>

      <Card
        title="Jadval (telefonda kartalarga aylanadi)"
        padded={false}
        actions={
          <Button size="sm" variant="secondary" onClick={() => setTableLoading((v) => !v)}>
            {tableLoading ? 'Ma’lumotni ko‘rsatish' : 'Yuklanish holati'}
          </Button>
        }
      >
        <DataTable
          loading={tableLoading}
          rows={SAMPLE_ROWS}
          columns={[
            { key: 'name', header: 'Ism familiya', primary: true },
            { key: 'phone', header: 'Telefon' },
            { key: 'group', header: 'Guruh' },
            {
              key: 'balance',
              header: 'Qarzdorlik',
              align: 'right',
              render: (r) => (r.balance ? <Badge tone="danger">{formatMoney(r.balance)}</Badge> : <Badge tone="success">Qarz yo‘q</Badge>),
            },
          ]}
        />
        <Pagination page={page} pageSize={20} total={243} onChange={setPage} />
      </Card>

      <div className="ds-split">
        <Card title="Bo‘sh holat">
          <EmptyState icon={Inbox} title="Hozircha ma’lumot yo‘q" description="Birinchi yozuvni qo‘shing." action={<Button icon={Plus}>Qo‘shish</Button>} />
        </Card>
        <Card title="Xatolik holati">
          <ErrorState message="Server bilan aloqa yo‘q. Internet aloqasini tekshiring." onRetry={() => toast.info('Qayta urinish bosildi.')} />
        </Card>
      </div>

      <Card title="Modal oynalar va bildirishnomalar">
        <div className="ds-row">
          <Button variant="secondary" onClick={() => setModalOpen(true)}>Modal oynani ochish</Button>
          <Button variant="danger" icon={Trash2} onClick={askDelete}>Tasdiqlash oynasi</Button>
          <Button variant="secondary" onClick={() => toast.success('Muvaffaqiyatli saqlandi.')}>Muvaffaqiyat</Button>
          <Button variant="secondary" onClick={() => toast.error('Saqlab bo‘lmadi.')}>Xatolik</Button>
          <Button variant="secondary" onClick={() => toast.info('Ma’lumot uchun xabar.')}>Ma’lumot</Button>
        </div>
        <div className="ds-stack">
          <Skeleton width="40%" />
          <Skeleton width="70%" />
          <Skeleton width="55%" />
        </div>
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Namuna modal oyna"
        description="Formalar va tafsilotlar shunday oynada ochiladi."
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Bekor qilish</Button>
            <Button onClick={() => setModalOpen(false)}>Saqlash</Button>
          </>
        }
      >
        <div className="ds-form">
          <Field label="Nomi" required>
            <Input />
          </Field>
          <Field label="Holati">
            <Select>
              <option>Faol</option>
              <option>Nofaol</option>
            </Select>
          </Field>
        </div>
      </Modal>
    </div>
  )
}
