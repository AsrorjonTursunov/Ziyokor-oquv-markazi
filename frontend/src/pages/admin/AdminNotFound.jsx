import { Link } from 'react-router-dom'
import { ArrowLeft, SearchX } from 'lucide-react'
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js'
import { Button, Card, EmptyState, PageHeader } from '../../components/ui/index.js'

export default function AdminNotFound() {
  useDocumentTitle('Sahifa topilmadi')
  return (
    <>
      <PageHeader breadcrumbs={[{ label: 'Boshqaruv', to: '/admin/dashboard' }, { label: 'Topilmadi' }]} title="Sahifa topilmadi" />
      <Card>
        <EmptyState
          icon={SearchX}
          title="Bunday sahifa mavjud emas"
          description="Manzilni tekshiring yoki chap menyudan kerakli bo‘limni tanlang."
          action={
            <Button as={Link} to="/admin/dashboard" variant="secondary" icon={ArrowLeft}>
              Dashboardga qaytish
            </Button>
          }
        />
      </Card>
    </>
  )
}
