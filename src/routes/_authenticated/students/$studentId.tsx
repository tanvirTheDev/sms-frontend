import { createFileRoute, Link } from '@tanstack/react-router'
import { useState, useEffect, useRef } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod/v4'
import { format } from 'date-fns'
import {
  ArrowLeft, Pencil, X, Loader2, Phone,
  BookOpen, UserX, AlertTriangle, Save, Camera,
  QrCode, Download, CreditCard,
} from 'lucide-react'
import { useAuthStore } from '@/store/authStore'
import { useStudent, useUpdateStudent, useDropStudent, useStudentQr, useGenerateIdCard } from '@/features/students/hooks'
import { useClasses } from '@/features/academic-setup/hooks'
import { classApi } from '@/api/academic'
import {
  Form, FormControl, FormField, FormItem, FormLabel, FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { STUDENT_SUBJECT_GROUPS, RELIGIONS, BLOOD_GROUPS, GENDERS, GROUP_COLORS } from '@/features/students/constants'
import type { ClassSection } from '@/types/academic'
import type { StudentSubjectGroup } from '@/types/student'

export const Route = createFileRoute('/_authenticated/students/$studentId')({
  component: StudentDetailPage,
})

const CAN_MANAGE = ['SUPER_ADMIN', 'SCHOOL_ADMIN', 'PRINCIPAL', 'OFFICE_STAFF']

const updateSchema = z.object({
  name: z.string().min(2),
  nameBn: z.string().optional().or(z.literal('')),
  gender: z.enum(['MALE', 'FEMALE', 'OTHER']),
  classId: z.string().optional().or(z.literal('')),
  sectionId: z.string().optional().or(z.literal('')),
  subjectGroup: z.enum(['NONE', 'SCIENCE', 'HUMANITIES', 'COMMERCE', 'GENERAL', 'DAKHIL_SCIENCE', 'DAKHIL_GENERAL', 'ALIM_SCIENCE', 'ALIM_GENERAL']).optional(),
  dateOfBirth: z.string().optional().or(z.literal('')),
  religion: z.enum(['ISLAM', 'HINDUISM', 'CHRISTIANITY', 'BUDDHISM', 'OTHER']).optional(),
  bloodGroup: z.enum(['A_POSITIVE', 'A_NEGATIVE', 'B_POSITIVE', 'B_NEGATIVE', 'AB_POSITIVE', 'AB_NEGATIVE', 'O_POSITIVE', 'O_NEGATIVE']).optional(),
  nid: z.string().optional().or(z.literal('')),
  birthRegNo: z.string().optional().or(z.literal('')),
  address: z.string().optional().or(z.literal('')),
  previousSchool: z.string().optional().or(z.literal('')),
  rollNo: z.string().regex(/^\d+$/, 'Must be a whole number').optional().or(z.literal('')),
})
type UpdateForm = z.infer<typeof updateSchema>

function InfoRow({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">{label}</span>
      <span className="text-sm">{value}</span>
    </div>
  )
}

function StudentDetailPage() {
  const { studentId } = Route.useParams()
  const { user } = useAuthStore()
  const schoolId = user?.schoolId ?? ''
  const canManage = CAN_MANAGE.includes(user?.role ?? '')

  const { data: student, isLoading } = useStudent(schoolId || null, studentId)
  const { mutate: update, isPending: updating } = useUpdateStudent(schoolId, studentId)
  const { mutate: drop, isPending: dropping } = useDropStudent(schoolId)
  const { data: qr, isLoading: qrLoading, isError: qrError } = useStudentQr(schoolId || null, studentId)
  const { mutate: generateCard, isPending: generatingCard } = useGenerateIdCard(schoolId, studentId)

  const [editing, setEditing] = useState(false)
  const [dropReason, setDropReason] = useState('')
  const [showDrop, setShowDrop] = useState(false)
  const [photoFile, setPhotoFile] = useState<File | null>(null)
  const [photoPreview, setPhotoPreview] = useState<string | null>(null)
  const photoInputRef = useRef<HTMLInputElement>(null)

  const { data: classes = [] } = useClasses(schoolId || null)
  const [sections, setSections] = useState<ClassSection[]>([])

  const form = useForm<UpdateForm>({
    resolver: zodResolver(updateSchema),
    defaultValues: {
      name: '', nameBn: '', gender: 'MALE', classId: '', sectionId: '',
      subjectGroup: 'NONE', dateOfBirth: '', nid: '', birthRegNo: '', address: '', previousSchool: '', rollNo: '',
    },
  })

  // Populate form when student data loads
  useEffect(() => {
    if (!student) return
    form.reset({
      name: student.name,
      nameBn: student.nameBn ?? '',
      gender: student.gender,
      classId: student.section?.class.id ?? '',
      sectionId: student.sectionId,
      subjectGroup: student.subjectGroup,
      dateOfBirth: student.dateOfBirth ? student.dateOfBirth.slice(0, 10) : '',
      religion: student.religion ?? undefined,
      bloodGroup: student.bloodGroup ?? undefined,
      nid: student.nid ?? '',
      birthRegNo: student.birthRegNo ?? '',
      address: student.address ?? '',
      previousSchool: student.previousSchool ?? '',
      rollNo: student.rollNo != null ? String(student.rollNo) : '',
    })
  }, [student])

  const watchedClassId = form.watch('classId')

  useEffect(() => {
    if (!watchedClassId || !schoolId) { setSections([]); return }
    classApi.listSections(schoolId, watchedClassId).then((res) => {
      setSections(res.data.data ?? [])
    }).catch(() => setSections([]))
  }, [watchedClassId, schoolId])

  const onPhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setPhotoFile(file)
    setPhotoPreview(URL.createObjectURL(file))
  }

  const clearPhoto = () => {
    setPhotoFile(null)
    setPhotoPreview(null)
    if (photoInputRef.current) photoInputRef.current.value = ''
  }

  const onSubmit = (data: UpdateForm) => {
    const clean = (v?: string) => v?.trim() || undefined
    update({
      payload: {
        name: data.name,
        nameBn: clean(data.nameBn),
        gender: data.gender,
        sectionId: clean(data.sectionId),
        subjectGroup: data.subjectGroup,
        dateOfBirth: clean(data.dateOfBirth),
        religion: data.religion ?? undefined,
        bloodGroup: data.bloodGroup ?? undefined,
        nid: clean(data.nid),
        birthRegNo: clean(data.birthRegNo),
        address: clean(data.address),
        previousSchool: clean(data.previousSchool),
        rollNo: data.rollNo ? Number(data.rollNo) : null,
      },
      photoFile: photoFile ?? undefined,
    }, { onSuccess: () => { setEditing(false); clearPhoto() } })
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (!student) {
    return (
      <div className="text-center py-24 text-muted-foreground">
        <p>Student not found.</p>
        <Link to="/students"><Button variant="outline" className="mt-4">Back to Students</Button></Link>
      </div>
    )
  }

  const avatarColor = student.gender === 'FEMALE' ? 'bg-pink-500' : student.gender === 'MALE' ? 'bg-blue-500' : 'bg-gray-500'

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-16">
      {/* Back + title */}
      <div className="flex items-center gap-3">
        <Link to="/students">
          <Button variant="ghost" size="icon" className="h-8 w-8"><ArrowLeft className="h-4 w-4" /></Button>
        </Link>
        <div className="flex-1">
          <h1 className="text-xl font-bold">{student.name}</h1>
          <p className="text-sm text-muted-foreground font-mono">{student.studentId}</p>
        </div>
        {canManage && student.isActive && !editing && (
          <Button size="sm" variant="outline" onClick={() => setEditing(true)}>
            <Pencil className="h-3.5 w-3.5 mr-1.5" /> Edit
          </Button>
        )}
        {editing && (
          <Button size="sm" variant="ghost" onClick={() => { setEditing(false); form.reset() }}>
            <X className="h-3.5 w-3.5 mr-1.5" /> Cancel
          </Button>
        )}
      </div>

      {/* Quick info bar */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className={cn('h-14 w-14 rounded-full flex items-center justify-center text-white font-bold text-xl shrink-0 overflow-hidden', avatarColor)}>
          {student.photo
            ? <img src={student.photo} alt={student.name} className="h-full w-full object-cover" />
            : student.name.charAt(0).toUpperCase()}
        </div>
        <div className="space-y-1">
          {student.nameBn && <p className="text-muted-foreground text-sm">{student.nameBn}</p>}
          <div className="flex items-center gap-2 flex-wrap">
            {student.section && (
              <Badge variant="outline" className="text-xs">
                <BookOpen className="h-3 w-3 mr-1" />
                {student.section.class.name} · Section {student.section.name}
              </Badge>
            )}
            {student.subjectGroup && student.subjectGroup !== 'NONE' && (
              <Badge className={cn('text-xs', GROUP_COLORS[student.subjectGroup as StudentSubjectGroup])}>
                {student.subjectGroup.replace(/_/g, ' ')}
              </Badge>
            )}
            {!student.isActive && (
              <Badge variant="destructive" className="text-xs">
                <UserX className="h-3 w-3 mr-1" /> Dropped
              </Badge>
            )}
          </div>
        </div>
      </div>

      {!editing ? (
        /* ── View mode ── */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card>
            <CardContent className="p-4 space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Personal</h3>
              <InfoRow label="Gender" value={student.gender} />
              <InfoRow label="Date of Birth" value={student.dateOfBirth ? format(new Date(student.dateOfBirth), 'dd MMM yyyy') : null} />
              <InfoRow label="Religion" value={student.religion} />
              <InfoRow label="Blood Group" value={student.bloodGroup?.replace(/_/g, ' ')} />
              <InfoRow label="NID / Reg. No." value={student.nid} />
              <InfoRow label="Birth Reg. No." value={student.birthRegNo} />
              <InfoRow label="Address" value={student.address} />
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4 space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Academic</h3>
              <InfoRow label="Class" value={student.section?.class.name} />
              <InfoRow label="Section" value={student.section ? `Section ${student.section.name}` : null} />
              <InfoRow label="Subject Group" value={student.subjectGroup !== 'NONE' ? student.subjectGroup?.replace(/_/g, ' ') : null} />
              <InfoRow label="Roll No" value={student.rollNo != null ? String(student.rollNo) : null} />
              <InfoRow label="Previous School" value={student.previousSchool} />
              <InfoRow label="Enrolled" value={format(new Date(student.createdAt), 'dd MMM yyyy')} />
              {student.droppedAt && <InfoRow label="Dropped On" value={format(new Date(student.droppedAt), 'dd MMM yyyy')} />}
              {student.dropReason && <InfoRow label="Drop Reason" value={student.dropReason} />}
            </CardContent>
          </Card>

          {/* Attendance QR */}
          <Card>
            <CardContent className="p-4 space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <QrCode className="h-3.5 w-3.5" /> Attendance QR
              </h3>
              {qrLoading && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground py-8">
                  <Loader2 className="h-4 w-4 animate-spin" /> Loading QR…
                </div>
              )}
              {qrError && (
                <p className="text-sm text-destructive py-4">
                  QR unavailable. Ask admin to set QR_SIGNING_SECRET on the server.
                </p>
              )}
              {qr && (
                <div className="flex flex-col items-center gap-3">
                  <img
                    src={qr.qrDataUrl}
                    alt={`Attendance QR for ${student.name}`}
                    className="h-44 w-44 rounded-md border p-1.5 bg-white"
                  />
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Badge variant="outline">QR v{qr.version}</Badge>
                    {qr.expiresAt && <span>Valid till {format(new Date(qr.expiresAt), 'dd MMM yyyy')}</span>}
                  </div>
                  <div className="flex gap-2">
                    <a
                      href={qr.qrDataUrl}
                      download={`qr-${student.name.replace(/\s+/g, '-')}-v${qr.version}.png`}
                      className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md border border-input bg-background text-sm hover:bg-muted"
                    >
                      <Download className="h-3.5 w-3.5" /> Download
                    </a>
                    {canManage && student.isActive && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={generatingCard}
                        onClick={() => generateCard()}
                      >
                        {generatingCard
                          ? <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                          : <CreditCard className="h-3.5 w-3.5 mr-1.5" />}
                        {generatingCard ? 'Generating…' : 'ID Card (PDF)'}
                      </Button>
                    )}
                  </div>
                  <p className="text-[11px] text-muted-foreground text-center max-w-60">
                    Regenerating the card invalidates previously printed QR codes.
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Guardians */}
          {student.guardians.length > 0 && (
            <Card className="md:col-span-2">
              <CardContent className="p-4">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">Guardians</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {student.guardians.map((g) => (
                    <div key={g.id} className="flex items-center gap-3 p-3 rounded-lg border">
                      <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                        <span className="text-xs font-bold text-primary">{g.name.charAt(0)}</span>
                      </div>
                      <div>
                        <p className="text-sm font-medium">{g.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {g.relation}
                          {g.isEmergency && ' · Emergency Contact'}
                        </p>
                        <div className="flex items-center gap-1 text-xs text-muted-foreground mt-0.5">
                          <Phone className="h-3 w-3" /> {g.phone}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      ) : (
        /* ── Edit mode ── */
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <Card>
              <CardContent className="p-6">
                <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider pb-2 border-b mb-4">
                  Personal Information
                </h3>

                {/* Photo change */}
                <div className="flex items-start gap-4 mb-6">
                  <div className="relative h-20 w-20 rounded-full border-2 border-dashed border-muted-foreground/30 bg-muted/30 flex items-center justify-center overflow-hidden shrink-0">
                    {photoPreview
                      ? <img src={photoPreview} alt="Preview" className="h-full w-full object-cover" />
                      : student.photo
                        ? <img src={student.photo} alt={student.name} className="h-full w-full object-cover" />
                        : <Camera className="h-6 w-6 text-muted-foreground/50" />}
                    {photoPreview && (
                      <button type="button" onClick={clearPhoto}
                        className="absolute top-0.5 right-0.5 h-5 w-5 rounded-full bg-destructive text-white flex items-center justify-center">
                        <X className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                  <div>
                    <p className="text-sm font-medium mb-1">Photo <span className="text-muted-foreground text-xs">(optional)</span></p>
                    <p className="text-xs text-muted-foreground mb-2">JPG, PNG, WEBP — max 5 MB</p>
                    <input ref={photoInputRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={onPhotoChange} />
                    <Button type="button" variant="outline" size="sm" onClick={() => photoInputRef.current?.click()}>
                      {student.photo ? 'Change Photo' : 'Add Photo'}
                    </Button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FormField control={form.control} name="name" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Full Name (English)</FormLabel>
                      <FormControl><Input {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="nameBn" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Full Name (Bengali)</FormLabel>
                      <FormControl><Input {...field} /></FormControl>
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="gender" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Gender</FormLabel>
                      <FormControl>
                        <select className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-sm" {...field}>
                          {GENDERS.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}
                        </select>
                      </FormControl>
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="dateOfBirth" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Date of Birth</FormLabel>
                      <FormControl><Input type="date" {...field} /></FormControl>
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="religion" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Religion</FormLabel>
                      <FormControl>
                        <select className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-sm" {...field}>
                          <option value="">Select</option>
                          {RELIGIONS.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
                        </select>
                      </FormControl>
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="bloodGroup" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Blood Group</FormLabel>
                      <FormControl>
                        <select className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-sm" {...field}>
                          <option value="">Select</option>
                          {BLOOD_GROUPS.map((b) => <option key={b.value} value={b.value}>{b.label}</option>)}
                        </select>
                      </FormControl>
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="nid" render={({ field }) => (
                    <FormItem>
                      <FormLabel>NID</FormLabel>
                      <FormControl><Input {...field} /></FormControl>
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="birthRegNo" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Birth Reg. No.</FormLabel>
                      <FormControl><Input {...field} /></FormControl>
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="address" render={({ field }) => (
                    <FormItem className="md:col-span-2">
                      <FormLabel>Address</FormLabel>
                      <FormControl><Input {...field} /></FormControl>
                    </FormItem>
                  )} />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider pb-2 border-b mb-4">
                  Academic Details
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FormField control={form.control} name="classId" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Class (for section transfer)</FormLabel>
                      <FormControl>
                        <select className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-sm" value={field.value} onChange={field.onChange}>
                          <option value="">Select class</option>
                          {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                        </select>
                      </FormControl>
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="sectionId" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Section</FormLabel>
                      <FormControl>
                        <select className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-sm" value={field.value} onChange={field.onChange} disabled={sections.length === 0}>
                          <option value="">Select section</option>
                          {sections.map((s) => <option key={s.id} value={s.id}>Section {s.name}</option>)}
                        </select>
                      </FormControl>
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="subjectGroup" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Subject Group</FormLabel>
                      <FormControl>
                        <select className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-sm" {...field}>
                          {STUDENT_SUBJECT_GROUPS.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}
                        </select>
                      </FormControl>
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="rollNo" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Class Roll No</FormLabel>
                      <FormControl><Input type="number" min={1} {...field} /></FormControl>
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="previousSchool" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Previous School</FormLabel>
                      <FormControl><Input {...field} /></FormControl>
                    </FormItem>
                  )} />
                </div>
              </CardContent>
            </Card>

            <div className="flex gap-3 pt-2 border-t">
              <Button type="submit" disabled={updating}>
                {updating ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
                Save Changes
              </Button>
              <Button type="button" variant="outline" onClick={() => { setEditing(false); form.reset() }}>
                Cancel
              </Button>
            </div>
          </form>
        </Form>
      )}

      {/* Drop Student */}
      {canManage && student.isActive && !editing && (
        <Card className="border-destructive/30">
          <CardContent className="p-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="font-semibold text-sm">Drop Student</p>
                <p className="text-xs text-muted-foreground mb-3">
                  Marking a student as dropped will deactivate their account. This action can't be undone easily.
                </p>
                {!showDrop ? (
                  <Button
                    variant="destructive" size="sm"
                    onClick={() => setShowDrop(true)}
                  >
                    <UserX className="h-3.5 w-3.5 mr-1.5" /> Drop Student
                  </Button>
                ) : (
                  <div className="space-y-3">
                    <div>
                      <label className="text-xs font-medium">Reason (required, min 5 chars)</label>
                      <Input
                        className="mt-1"
                        placeholder="e.g. TC issued, moved to another school"
                        value={dropReason}
                        onChange={(e) => setDropReason(e.target.value)}
                      />
                    </div>
                    <div className="flex gap-2">
                      <Button
                        variant="destructive" size="sm"
                        disabled={dropping || dropReason.trim().length < 5}
                        onClick={() => drop({ id: studentId, payload: { dropReason: dropReason.trim() } })}
                      >
                        {dropping ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Confirm Drop'}
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => { setShowDrop(false); setDropReason('') }}>
                        Cancel
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
