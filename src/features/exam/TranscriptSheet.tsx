import type { ResultCardEntry, ResultCardPayload } from '@/types/exam'

const GPA_SCALE: [string, string, string][] = [
  ['A+', '80-100', '5.00'],
  ['A', '70-79', '4.00'],
  ['A-', '60-69', '3.50'],
  ['B', '50-59', '3.00'],
  ['C', '40-49', '2.00'],
  ['D', '33-39', '1.00'],
  ['F', '0-32', '0.00'],
]

const MEDIUM_LABEL: Record<string, string> = {
  BANGLA: 'Bangla Version',
  ENGLISH: 'English Version',
  BOTH: 'Bangla & English Version',
}

const titleCase = (s: string | null | undefined) =>
  s ? s.charAt(0) + s.slice(1).toLowerCase() : ''

const fmt2 = (n: number | null | undefined) =>
  n == null ? '—' : Number(n).toFixed(2)

interface TranscriptSheetProps {
  payload: ResultCardPayload
  card: ResultCardEntry
}

/**
 * A4 academic transcript mirroring the BD school marksheet layout:
 * framed border, school header, grading scale table, student info grid,
 * subject table with merged GPA columns, signature + publication footer.
 * Rendered inside a `print-area` wrapper; hidden on screen, visible in print.
 */
export function TranscriptSheet({ payload, card }: TranscriptSheetProps) {
  const { student, school, displaySettings } = payload
  const showGpa = displaySettings.showGpaOnResult

  const groupLabel =
    student.subjectGroup && student.subjectGroup !== 'NONE'
      ? titleCase(student.subjectGroup)
      : (MEDIUM_LABEL[school?.medium ?? ''] ?? '')

  const publishedAt = card.examSchedule.resultPublishedAt
    ? new Date(card.examSchedule.resultPublishedAt).toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      })
    : null

  return (
    <div className="transcript-sheet bg-white text-black text-[12px] leading-snug">
      <div className="border-4 border-double border-black p-4">
        {/* School header */}
        <div className="text-center">
          <h1 className="text-xl font-bold uppercase tracking-wide">{school?.name ?? ''}</h1>
          {school?.nameBn && <p className="text-[13px]">{school.nameBn}</p>}
          <p className="text-[11px]">{school?.address ?? ''}</p>
          <p className="mt-1 text-sm font-semibold">{card.examSchedule.name}</p>
        </div>

        <div className="mt-2 flex items-start justify-between gap-3">
          {/* Photo + ID */}
          <div className="w-28 shrink-0">
            <p className="text-[11px] font-semibold">Student ID : {student.studentId}</p>
            <div className="mt-1 h-20 w-16 border border-black bg-gray-100">
              {student.photo && (
                <img src={student.photo} alt={student.name} className="h-full w-full object-cover" />
              )}
            </div>
          </div>

          {/* Logo + title */}
          <div className="flex flex-1 flex-col items-center justify-center pt-1">
            {school?.logoUrl ? (
              <img src={school.logoUrl} alt="" className="h-14 w-14 object-contain" />
            ) : (
              <div className="h-14 w-14" />
            )}
            <p className="mt-1 text-center text-base font-bold uppercase tracking-widest">
              Academic
              <br />
              Transcript
            </p>
          </div>

          {/* Grading scale */}
          <table className="shrink-0 border-collapse text-[10px]">
            <tbody>
              <tr>
                <th className="border border-black px-1.5 py-0.5">Letter Grade</th>
                <th className="border border-black px-1.5 py-0.5">Class Interval (%)</th>
                <th className="border border-black px-1.5 py-0.5">Grade Point</th>
              </tr>
              {GPA_SCALE.map(([grade, interval, point]) => (
                <tr key={grade}>
                  <td className="border border-black px-1.5 py-0.5 text-center font-semibold">{grade}</td>
                  <td className="border border-black px-1.5 py-0.5 text-center">{interval}</td>
                  <td className="border border-black px-1.5 py-0.5 text-center">{point}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Student info grid */}
        <div className="mt-3 grid grid-cols-2 gap-x-8 gap-y-1 border-t border-black pt-2 text-[12px]">
          <div className="space-y-1">
            <p><span className="font-semibold">Name of Student</span> : <em className="font-semibold">{student.name}</em></p>
            <p><span className="font-semibold">Father's Name</span> : <em className="font-semibold">{student.fatherName ?? '—'}</em></p>
            <p><span className="font-semibold">Mother's Name</span> : <em className="font-semibold">{student.motherName ?? '—'}</em></p>
            <p><span className="font-semibold">Class</span> : <em className="font-semibold">{titleCase(student.className)}</em></p>
            <p><span className="font-semibold">Shift</span> : <em className="font-semibold">{titleCase(student.shift)}</em></p>
            <p><span className="font-semibold">Roll No.</span> : <em className="font-semibold">{student.rollNo ?? '—'}</em></p>
          </div>
          <div className="space-y-1">
            <p><span className="font-semibold">Section</span> : <em className="font-semibold">{student.sectionName}</em></p>
            <p><span className="font-semibold">Group</span> : <em className="font-semibold">{groupLabel || '—'}</em></p>
            <p><span className="font-semibold">Year</span> : <em className="font-semibold">{card.examSchedule.academicYear?.name ?? ''}</em></p>
          </div>
        </div>

        {/* Subjects table */}
        <table className="mt-3 w-full border-collapse text-[12px]">
          <thead>
            <tr>
              <th className="border border-black px-1.5 py-1">Sl. No.</th>
              <th className="border border-black px-1.5 py-1">Name of Subjects</th>
              <th className="border border-black px-1.5 py-1">Marks Obtained</th>
              <th className="border border-black px-1.5 py-1">Letter Grade</th>
              <th className="border border-black px-1.5 py-1">Grade Point</th>
              {showGpa && (
                <th className="border border-black px-1.5 py-1">
                  GPA
                  <br />
                  <span className="text-[9px] font-normal">(without additional subject)</span>
                </th>
              )}
              {showGpa && <th className="border border-black px-1.5 py-1">GPA</th>}
            </tr>
          </thead>
          <tbody>
            {card.subjects.map((row, i) => (
              <tr key={row.subject.id}>
                <td className="border border-black px-1.5 py-1 text-center">{i + 1}</td>
                <td className="border border-black px-1.5 py-1 font-semibold">
                  {row.subject.name}
                  {row.subject.isFourthSubject ? ' (4th Subject)' : ''}
                </td>
                <td className="border border-black px-1.5 py-1 text-center">
                  {row.isAbsent ? 'Absent' : row.marksObtained}
                </td>
                <td className="border border-black px-1.5 py-1 text-center">{row.isAbsent ? '—' : (row.grade ?? '—')}</td>
                <td className="border border-black px-1.5 py-1 text-center">
                  {row.isAbsent ? '—' : (row.gpa ?? '—')}
                </td>
                {showGpa && i === 0 && (
                  <td rowSpan={card.subjects.length} className="border border-black px-1.5 py-1 text-center text-base font-bold">
                    {card.isFailed ? '—' : fmt2(card.gpaWithoutAdditional)}
                  </td>
                )}
                {showGpa && i === 0 && (
                  <td rowSpan={card.subjects.length} className="border border-black px-1.5 py-1 text-center text-base font-bold">
                    {card.isFailed ? (
                      <span className="text-red-600">FAILED</span>
                    ) : (
                      fmt2(card.gpa)
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>

        {displaySettings.showPositionOnResult && card.position != null && (
          <p className="mt-2 text-[12px] font-semibold">Position in section: {card.position}</p>
        )}

        {/* Footer */}
        <div className="mt-10 flex items-end justify-between text-[11px]">
          <p>{publishedAt ? `Date of Publication : ${publishedAt}` : ''}</p>
          <div className="text-center">
            <div className="mb-1 h-8 w-40 border-b border-dotted border-black" />
            <p className="font-semibold">Head Teacher</p>
          </div>
        </div>
      </div>
    </div>
  )
}
