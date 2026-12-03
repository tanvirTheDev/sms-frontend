export type ExamType = 'CLASS_TEST' | 'MONTHLY' | 'HALF_YEARLY' | 'ANNUAL' | 'TEST'

export interface ExamSchedule {
  id: string
  schoolId: string
  academicYearId: string
  classId: string
  examType: ExamType
  name: string
  startDate: string
  endDate: string
  resultPublishedAt: string | null
  isPublished: boolean
  createdAt: string
  class: { id: string; name: string }
  academicYear: { id: string; name: string; year: number }
  _count?: { results: number }
}

export interface ExamResult {
  id: string
  examScheduleId: string
  studentId: string
  sectionId: string
  subjectId: string
  theoryMarks: string | null
  practicalMarks: string | null
  marksObtained: string
  grade: string | null
  gpa: string | null
  isAbsent: boolean
  isPracticalAbsent: boolean
  teacherComment: string | null
  student: { id: string; name: string; studentId: string }
  subject: { id: string; name: string; code: string | null }
  section?: { id: string; name: string }
}

export interface StudentExamResult extends ExamResult {
  examSchedule: { id: string; name: string; examType: ExamType; startDate: string }
}

export interface ResultCardSubjectRow {
  subject: {
    id: string
    name: string
    nameBn: string | null
    fullMarks: number
    passMarks: number
    isFourthSubject: boolean
  }
  theoryMarks: number | null
  practicalMarks: number | null
  marksObtained: number
  grade: string | null
  gpa: number | null
  isAbsent: boolean
  isPracticalAbsent: boolean
  teacherComment: string | null
}

export interface ResultCardEntry {
  examSchedule: {
    id: string
    name: string
    examType: ExamType
    startDate: string
    resultPublishedAt: string | null
    academicYear: { name: string; year: number }
  }
  subjects: ResultCardSubjectRow[]
  totalMarksObtained: number
  gpa?: number | null
  gpaWithoutAdditional?: number | null
  isFailed?: boolean
  position?: number | null
}

export interface ResultCardPayload {
  cards: ResultCardEntry[]
  student: {
    id: string
    studentId: string
    rollNo: number | null
    name: string
    nameBn: string | null
    photo: string | null
    subjectGroup: string
    fatherName: string | null
    motherName: string | null
    sectionName: string
    className: string
    wing: string
    shift: string | null
  }
  school: {
    name: string
    nameBn: string | null
    address: string
    logoUrl: string | null
    medium: string
    establishedYear: number | null
  } | null
  displaySettings: {
    showGpaOnResult: boolean
    showPositionOnResult: boolean
  }
}

export interface UpsertResultEntry {
  studentId: string
  subjectId: string
  theoryMarks?: number
  practicalMarks?: number
  marksObtained: number
  isAbsent?: boolean
  teacherComment?: string
}

export interface CreateExamSchedulePayload {
  academicYearId: string
  classId: string
  examType: ExamType
  name: string
  startDate: string
  endDate: string
  resultPublishedAt?: string
  isPublished?: boolean
}

export type UpdateExamSchedulePayload = Partial<CreateExamSchedulePayload>
