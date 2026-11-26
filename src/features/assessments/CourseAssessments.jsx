import { useState } from 'react'
import { Plus } from 'lucide-react'
import { Can } from '@/auth/Can'
import { Button } from '@/components/ui/button'
import { Permissions } from '@/lib/permissions'
import { AssessmentList } from './AssessmentList'
import { CreateAssessmentDialog } from './CreateAssessmentDialog'

/**
 * Assessments of one course (course editor → Assessments tab).
 * @param {{ course: import('@/api/types').CourseDetail }} props
 */
export function CourseAssessments({ course }) {
  const [page, setPage] = useState(1)
  const [open, setOpen] = useState(false)
  return (
    <section className="grid gap-4" aria-label="Assessments">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Quizzes and exams of this course. Each can sit after a module or at the end.
        </p>
        {course.status !== 'archived' && (
          <Can permission={Permissions.ASSESSMENTS_MANAGE}>
            <Button onClick={() => setOpen(true)}>
              <Plus aria-hidden="true" /> New assessment
            </Button>
          </Can>
        )}
      </div>
      <AssessmentList
        params={{ courseId: course.id, page, pageSize: 20 }}
        onPageChange={setPage}
        showCourse={false}
        emptyTitle="No assessments yet"
        emptyDescription="Add a quiz or exam and pick its questions from your question banks."
      />
      <CreateAssessmentDialog open={open} onOpenChange={setOpen} courseId={course.id} />
    </section>
  )
}
