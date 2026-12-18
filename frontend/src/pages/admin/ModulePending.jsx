import { Link } from 'react-router-dom'
import { ArrowLeft, Construction } from 'lucide-react'
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js'
import { Badge, Button, Card, EmptyState, PageHeader } from '../../components/ui/index.js'

/**
 * Honest placeholder for a module scheduled in a later phase: it says what the
 * module will do and when, instead of showing fake buttons or sample data.
 */
export default function ModulePending({ item }) {
  useDocumentTitle(item.label)
  return (
    <>
      <PageHeader
        breadcrumbs={[{ label: 'Boshqaruv', to: '/admin/dashboard' }, { label: item.label }]}
        title={item.label}
        actions={<Badge tone="neutral">{item.phase}-bosqich</Badge>}
      />
      <Card>
        <EmptyState
          icon={Construction}
          title="Bu bo‘lim ishlab chiqilmoqda"
          description={`${item.summary} Modul ${item.phase}-bosqichda qo‘shiladi.`}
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
