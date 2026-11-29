import { AnimatePresence, motion } from 'framer-motion'
import { useState } from 'react'
import type { ChangeEvent, FormEvent, InputHTMLAttributes, ReactNode } from 'react'
import axios from 'axios'
import toast from 'react-hot-toast'
import {
  FiAlertCircle,
  FiArrowLeft,
  FiArrowRight,
  FiCamera,
  FiCheck,
  FiFileText,
  FiLock,
  FiShield,
  FiUpload,
} from 'react-icons/fi'
import { driverService } from '@/services/driver.service'

type RegistrationStep = 0 | 1 | 2 | 3
type DocumentKey = 'profilePhoto' | 'aadhaar' | 'licence' | 'vehicleRc' | 'insurance'
type Documents = Record<DocumentKey, File | null>

interface DriverDetails {
  fullName: string
  mobile: string
  email: string
  address: string
  aadhaar: string
  emergencyName: string
  emergencyPhone: string
  licenceNumber: string
  licenceExpiry: string
  vehicleNumber: string
  vehicleMake: string
  vehicleModel: string
  rcNumber: string
  insurancePolicy: string
  insuranceValidUntil: string
  bankName: string
  accountHolder: string
  accountNumber: string
  ifsc: string
}

const initialDetails: DriverDetails = {
  fullName: '',
  mobile: '',
  email: '',
  address: '',
  aadhaar: '',
  emergencyName: '',
  emergencyPhone: '',
  licenceNumber: '',
  licenceExpiry: '',
  vehicleNumber: '',
  vehicleMake: '',
  vehicleModel: '',
  rcNumber: '',
  insurancePolicy: '',
  insuranceValidUntil: '',
  bankName: '',
  accountHolder: '',
  accountNumber: '',
  ifsc: '',
}

const stepNames = ['Personal details', 'Licence & vehicle', 'Documents', 'Review']
const maxFileSize = 5 * 1024 * 1024
const imageTypes = ['image/jpeg', 'image/png', 'image/webp']
const documentTypes = [...imageTypes, 'application/pdf']

const requiredDocuments: { key: DocumentKey; label: string; description: string; photo?: boolean }[] = [
  { key: 'aadhaar', label: 'Aadhaar proof', description: 'Front and back, in one clear image or PDF.' },
  { key: 'licence', label: 'Driving licence', description: 'Both sides, in one clear image or PDF.' },
  { key: 'vehicleRc', label: 'Vehicle registration certificate', description: 'The current RC for the registered bike.' },
  { key: 'insurance', label: 'Valid insurance policy', description: 'Show the policy details and validity dates.' },
]

function maskAadhaar(value: string): string {
  const digits = value.replace(/\D/g, '')
  return digits.length === 12 ? `XXXX-XXXX-${digits.slice(-4)}` : 'Not provided'
}

function errorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const body = error.response?.data
    if (typeof body === 'string' && body.trim()) return body
    if (body && typeof body === 'object' && 'message' in body && typeof body.message === 'string') {
      return body.message
    }
    if (!error.response) return 'Could not reach the driver service. Check the API gateway and try again.'
    return `Could not create the basic driver profile (HTTP ${error.response.status}).`
  }
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.'
}

function Field({
  label,
  name,
  value,
  onChange,
  required = false,
  ...props
}: {
  label: string
  name: keyof DriverDetails
  value: string
  onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => void
  required?: boolean
} & Omit<InputHTMLAttributes<HTMLInputElement>, 'name' | 'value' | 'onChange' | 'required'>) {
  return (
    <label className="block text-sm font-medium" htmlFor={`driver-${name}`}>
      {label}{required && <span className="ml-1 text-cyan-300" aria-label="required">*</span>}
      <input
        {...props}
        id={`driver-${name}`}
        name={name}
        value={value}
        onChange={onChange}
        required={required}
        className="input-field mt-2"
      />
    </label>
  )
}

function TextAreaField({
  label,
  name,
  value,
  onChange,
  required = false,
}: {
  label: string
  name: keyof DriverDetails
  value: string
  onChange: (event: ChangeEvent<HTMLTextAreaElement>) => void
  required?: boolean
}) {
  return (
    <label className="block text-sm font-medium" htmlFor={`driver-${name}`}>
      {label}{required && <span className="ml-1 text-cyan-300" aria-label="required">*</span>}
      <textarea
        id={`driver-${name}`}
        name={name}
        value={value}
        onChange={onChange}
        required={required}
        maxLength={300}
        rows={3}
        className="input-field mt-2 resize-y"
      />
    </label>
  )
}

function DocumentPicker({
  label,
  description,
  file,
  photo = false,
  onChange,
}: {
  label: string
  description: string
  file: File | null
  photo?: boolean
  onChange: (event: ChangeEvent<HTMLInputElement>) => void
}) {
  const inputId = `upload-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`
  return (
    <label htmlFor={inputId} className="flex min-h-32 cursor-pointer flex-col justify-between rounded-xl border border-dashed p-4 transition-colors hover:border-cyan-400/60"
      style={{ borderColor: file ? 'rgba(16,185,129,0.5)' : 'var(--border)', background: 'var(--bg-secondary)' }}>
      <input
        id={inputId}
        type="file"
        accept={photo ? 'image/jpeg,image/png,image/webp' : 'image/jpeg,image/png,image/webp,application/pdf'}
        className="sr-only"
        onChange={onChange}
      />
      <span className="flex items-start justify-between gap-3">
        <span className="rounded-lg p-2 text-cyan-300" style={{ background: 'rgba(0,212,255,0.1)' }}>
          {photo ? <FiCamera /> : file ? <FiCheck className="text-emerald-400" /> : <FiUpload />}
        </span>
        <span className="text-right text-xs" style={{ color: 'var(--text-muted)' }}>Max 5 MB<br />{photo ? 'JPG, PNG, WebP' : 'PDF, JPG, PNG, WebP'}</span>
      </span>
      <span className="mt-4 block">
        <span className="block text-sm font-semibold">{label}{photo ? ' (optional)' : <span className="ml-1 text-cyan-300">*</span>}</span>
        <span className="mt-1 block text-xs" style={{ color: 'var(--text-secondary)' }}>{file ? file.name : description}</span>
      </span>
    </label>
  )
}

function StepSection({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <div>
      <h3 className="text-lg font-semibold">{title}</h3>
      <p className="mb-5 mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>{description}</p>
      {children}
    </div>
  )
}

function DriverRegistrationPortal({ onRegistered }: { onRegistered: () => Promise<void> }) {
  const [step, setStep] = useState<RegistrationStep>(0)
  const [details, setDetails] = useState(initialDetails)
  const [documents, setDocuments] = useState<Documents>({
    profilePhoto: null,
    aadhaar: null,
    licence: null,
    vehicleRc: null,
    insurance: null,
  })
  const [inputVersion, setInputVersion] = useState(0)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [createdDriverId, setCreatedDriverId] = useState<number | null>(null)
  const [today] = useState(() => new Date().toISOString().slice(0, 10))

  const handleFieldChange = (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = event.target
    setDetails((current) => ({ ...current, [name]: value }))
    setError('')
  }

  const handleDocumentChange = (key: DocumentKey) => (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return
    const acceptedTypes = key === 'profilePhoto' ? imageTypes : documentTypes
    if (!acceptedTypes.includes(file.type)) {
      setError(key === 'profilePhoto' ? 'Profile photo must be JPG, PNG, or WebP.' : 'Documents must be PDF, JPG, PNG, or WebP.')
      event.target.value = ''
      return
    }
    if (file.size > maxFileSize) {
      setError('Each file must be 5 MB or smaller.')
      event.target.value = ''
      return
    }
    setDocuments((current) => ({ ...current, [key]: file }))
    setError('')
  }

  const validateStep = (currentStep: RegistrationStep): string => {
    if (currentStep === 0) {
      if (details.fullName.trim().length < 2) return 'Enter your full legal name.'
      if (!/^[6-9]\d{9}$/.test(details.mobile.replace(/\D/g, ''))) return 'Enter a valid 10-digit Indian mobile number.'
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(details.email.trim())) return 'Enter a valid email address.'
      if (details.address.trim().length < 8) return 'Enter your complete residential address.'
      if (!/^\d{12}$/.test(details.aadhaar.replace(/\D/g, ''))) return 'Enter a valid 12-digit Aadhaar number.'
      if (details.emergencyName.trim().length < 2) return 'Enter your emergency contact name.'
      if (!/^[6-9]\d{9}$/.test(details.emergencyPhone.replace(/\D/g, ''))) return 'Enter a valid 10-digit emergency contact number.'
    }
    if (currentStep === 1) {
      if (details.licenceNumber.trim().length < 5) return 'Enter your driving licence number.'
      if (!details.licenceExpiry || details.licenceExpiry <= new Date().toISOString().slice(0, 10)) return 'Your driving licence must be valid beyond today.'
      if (details.vehicleNumber.trim().length < 5) return 'Enter the bike registration number.'
      if (!details.vehicleMake.trim() || !details.vehicleModel.trim()) return 'Enter the bike make and model.'
      if (details.rcNumber.trim().length < 5) return 'Enter the vehicle RC number.'
      if (!details.insurancePolicy.trim()) return 'Enter your insurance policy number.'
      if (!details.insuranceValidUntil || details.insuranceValidUntil <= new Date().toISOString().slice(0, 10)) return 'Your insurance must be valid beyond today.'
      const bankDetailsStarted = details.bankName || details.accountHolder || details.accountNumber || details.ifsc
      if (bankDetailsStarted && (!details.bankName.trim() || !details.accountHolder.trim() || !/^\d{9,18}$/.test(details.accountNumber) || !/^[A-Z]{4}0[A-Z0-9]{6}$/i.test(details.ifsc.trim()))) {
        return 'Complete all bank fields with a valid account number and IFSC, or leave them all blank.'
      }
    }
    if (currentStep === 2) {
      const missingDocument = requiredDocuments.find(({ key }) => !documents[key])
      if (missingDocument) return `Upload the required ${missingDocument.label.toLowerCase()} document.`
    }
    return ''
  }

  const goToStep = (nextStep: RegistrationStep) => {
    setError('')
    setStep(nextStep)
  }

  const handleContinue = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const validationError = validateStep(step)
    if (validationError) {
      setError(validationError)
      return
    }
    goToStep((step + 1) as RegistrationStep)
  }

  const handleSubmit = async () => {
    const validationError = validateStep(0) || validateStep(1) || validateStep(2)
    if (validationError) {
      setError(validationError)
      return
    }
    setSubmitting(true)
    setError('')
    try {
      const driver = await driverService.registerDriver({
        name: details.fullName.trim(),
        phone: details.mobile.replace(/\D/g, ''),
        vehicleNumber: details.vehicleNumber.trim().toUpperCase(),
        vehicleType: 'Motorbike',
        available: false,
      })
      setCreatedDriverId(driver.id)
      setDocuments({ profilePhoto: null, aadhaar: null, licence: null, vehicleRc: null, insurance: null })
      setDetails(initialDetails)
      setInputVersion((version) => version + 1)
      onRegistered()
      toast.success('Basic driver profile created. Verification is still pending.')
    } catch (requestError) {
      setError(errorMessage(requestError))
    } finally {
      setSubmitting(false)
    }
  }

  if (createdDriverId !== null) {
    return (
      <section className="card overflow-hidden border-emerald-500/30">
        <div className="mb-5 flex items-center gap-3">
          <div className="rounded-full p-3 text-emerald-300" style={{ background: 'rgba(16,185,129,0.12)' }}><FiCheck /></div>
          <div><h3 className="text-lg font-semibold">Basic driver profile created</h3><p className="text-sm" style={{ color: 'var(--text-secondary)' }}>Reference #{createdDriverId}</p></div>
        </div>
        <div className="mb-5 flex flex-wrap items-center gap-2">
          <span className="text-sm" style={{ color: 'var(--text-secondary)' }}>Document verification</span>
          <span className="badge badge-warning">Pending</span>
        </div>
        <div className="rounded-xl border p-4 text-sm leading-relaxed" style={{ borderColor: 'var(--border)', background: 'var(--bg-secondary)', color: 'var(--text-secondary)' }}>
          The current driver API saved only your name, mobile number, bike registration, vehicle type, and unavailable status. Aadhaar, contact details, licence/insurance data, bank details, profile photo, and selected files were not sent and have been cleared from this page. Verification has not been submitted to the server.
        </div>
      </section>
    )
  }

  return (
    <section className="space-y-5">
      <div className="rounded-2xl border p-5 sm:p-6" style={{ borderColor: 'rgba(0,212,255,0.2)', background: 'linear-gradient(130deg, rgba(0,212,255,0.06), rgba(124,58,237,0.06))' }}>
        <div className="flex items-start gap-3">
          <FiShield className="mt-1 h-5 w-5 shrink-0 text-cyan-300" />
          <div>
            <h3 className="font-semibold">Driver registration &amp; verification</h3>
            <p className="mt-1 text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              Complete all four steps. Required fields are marked <span className="text-cyan-300">*</span>. Documents are selected in this browser only; the current backend has no secure document-upload or verification API.
            </p>
          </div>
        </div>
      </div>

      <div className="card">
        <ol aria-label="Registration progress" className="mb-8 grid grid-cols-4 gap-2">
          {stepNames.map((name, index) => {
            const isCurrent = step === index
            const isComplete = step > index
            return (
              <li key={name}>
                <button type="button" onClick={() => index < step && goToStep(index as RegistrationStep)} disabled={index > step}
                  aria-current={isCurrent ? 'step' : undefined}
                  className="w-full text-left disabled:cursor-not-allowed">
                  <span className={`mb-2 flex h-8 w-8 items-center justify-center rounded-full border text-xs font-bold ${isCurrent ? 'border-cyan-300 bg-cyan-300 text-slate-950' : isComplete ? 'border-emerald-400 bg-emerald-400/15 text-emerald-300' : 'text-slate-400'}`}
                    style={!isCurrent && !isComplete ? { borderColor: 'var(--border)' } : undefined}>
                    {isComplete ? <FiCheck /> : index + 1}
                  </span>
                  <span className={`hidden text-xs sm:block ${isCurrent ? 'font-semibold text-cyan-300' : ''}`} style={!isCurrent ? { color: 'var(--text-secondary)' } : undefined}>{name}</span>
                </button>
                <span className="mt-2 block h-1 rounded-full" style={{ background: isCurrent || isComplete ? '#00d4ff' : 'var(--border)' }} />
              </li>
            )
          })}
        </ol>

        <AnimatePresence mode="wait" initial={false}>
          <motion.form
            key={step}
            initial={{ opacity: 0, x: 12 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -12 }}
            transition={{ duration: 0.18 }}
            onSubmit={handleContinue}
          >
            {step === 0 && (
              <StepSection title="Personal details" description="Enter your legal identity and a reliable emergency contact.">
                <div className="grid gap-4 md:grid-cols-2">
                  <Field label="Full legal name" name="fullName" autoComplete="name" value={details.fullName} onChange={handleFieldChange} required maxLength={100} />
                  <Field label="Mobile number" name="mobile" type="tel" inputMode="numeric" autoComplete="tel-national" value={details.mobile} onChange={handleFieldChange} required maxLength={16} placeholder="10-digit number" />
                  <Field label="Email address" name="email" type="email" autoComplete="email" value={details.email} onChange={handleFieldChange} required maxLength={254} />
                  <Field label="Aadhaar number" name="aadhaar" type="password" inputMode="numeric" autoComplete="off" value={details.aadhaar} onChange={handleFieldChange} required maxLength={12} placeholder="12 digits; masked on review" />
                  <div className="md:col-span-2"><TextAreaField label="Residential address" name="address" value={details.address} onChange={handleFieldChange} required /></div>
                  <Field label="Emergency contact name" name="emergencyName" autoComplete="off" value={details.emergencyName} onChange={handleFieldChange} required maxLength={100} />
                  <Field label="Emergency contact mobile" name="emergencyPhone" type="tel" inputMode="numeric" value={details.emergencyPhone} onChange={handleFieldChange} required maxLength={16} />
                </div>
                <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  <FiLock className="mt-0.5 shrink-0 text-cyan-300" />
                  Aadhaar is masked in the review step and is never stored in browser storage or sent to the current backend.
                </p>
              </StepSection>
            )}

            {step === 1 && (
              <StepSection title="Driving licence & vehicle" description="Enter current licence, bike, registration, and insurance information.">
                <div className="grid gap-4 md:grid-cols-2">
                  <Field label="Driving licence number" name="licenceNumber" value={details.licenceNumber} onChange={handleFieldChange} required maxLength={30} autoComplete="off" />
                  <Field label="Driving licence expiry" name="licenceExpiry" type="date" value={details.licenceExpiry} onChange={handleFieldChange} required min={today} />
                  <Field label="Bike registration number" name="vehicleNumber" value={details.vehicleNumber} onChange={handleFieldChange} required maxLength={20} autoComplete="off" />
                  <Field label="Vehicle RC number" name="rcNumber" value={details.rcNumber} onChange={handleFieldChange} required maxLength={30} autoComplete="off" />
                  <Field label="Bike make" name="vehicleMake" value={details.vehicleMake} onChange={handleFieldChange} required maxLength={60} />
                  <Field label="Bike model" name="vehicleModel" value={details.vehicleModel} onChange={handleFieldChange} required maxLength={60} />
                  <Field label="Insurance policy number" name="insurancePolicy" value={details.insurancePolicy} onChange={handleFieldChange} required maxLength={60} autoComplete="off" />
                  <Field label="Insurance valid until" name="insuranceValidUntil" type="date" value={details.insuranceValidUntil} onChange={handleFieldChange} required min={today} />
                </div>

                <details className="mt-6 rounded-xl border p-4" style={{ borderColor: 'var(--border)', background: 'var(--bg-secondary)' }}>
                  <summary className="cursor-pointer text-sm font-semibold">Payout bank details <span className="font-normal" style={{ color: 'var(--text-muted)' }}>(optional for this backend)</span></summary>
                  <p className="mb-4 mt-2 text-xs" style={{ color: 'var(--text-secondary)' }}>The current API does not process payouts. Leave these fields blank until a secure payout integration is available.</p>
                  <div className="grid gap-4 md:grid-cols-2">
                    <Field label="Bank name" name="bankName" autoComplete="off" value={details.bankName} onChange={handleFieldChange} maxLength={80} />
                    <Field label="Account holder" name="accountHolder" autoComplete="off" value={details.accountHolder} onChange={handleFieldChange} maxLength={100} />
                    <Field label="Account number" name="accountNumber" type="password" inputMode="numeric" autoComplete="off" value={details.accountNumber} onChange={handleFieldChange} maxLength={18} />
                    <Field label="IFSC code" name="ifsc" autoComplete="off" value={details.ifsc} onChange={handleFieldChange} maxLength={11} />
                  </div>
                </details>
              </StepSection>
            )}

            {step === 2 && (
              <StepSection title="Required documents" description="Choose clear scans or photos. Each file must be PDF, JPG, PNG, or WebP and no larger than 5 MB.">
                <div className="mb-4 flex gap-3 rounded-xl border p-4 text-sm" style={{ borderColor: 'rgba(245,158,11,0.3)', background: 'rgba(245,158,11,0.06)', color: 'var(--text-secondary)' }}>
                  <FiAlertCircle className="mt-0.5 shrink-0 text-amber-300" />
                  <p>These files stay in page memory only. They are not uploaded or saved. Do not select real identity or banking documents until secure document APIs are implemented.</p>
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                  <DocumentPicker key={`photo-${inputVersion}`} label="Profile photo" description="A clear face photo for your profile." photo file={documents.profilePhoto} onChange={handleDocumentChange('profilePhoto')} />
                  {requiredDocuments.map((document) => (
                    <DocumentPicker key={`${document.key}-${inputVersion}`} label={document.label} description={document.description} file={documents[document.key]} onChange={handleDocumentChange(document.key)} />
                  ))}
                </div>
                <div className="mt-5 space-y-2 text-xs" style={{ color: 'var(--text-secondary)' }}>
                  <p className="flex items-center gap-2"><FiLock className="text-cyan-300" /> Private to this form session; never publicly accessible.</p>
                  <p className="flex items-center gap-2"><FiFileText className="text-cyan-300" /> Aadhaar, driving licence, RC, and valid insurance are mandatory for verification.</p>
                </div>
              </StepSection>
            )}

            {step === 3 && (
              <StepSection title="Review your application" description="Review the details before creating the limited driver profile supported by the current API.">
                <div className="grid gap-4 sm:grid-cols-2">
                  <ReviewItem label="Legal name" value={details.fullName} />
                  <ReviewItem label="Mobile number" value={details.mobile} />
                  <ReviewItem label="Email address" value={details.email} />
                  <ReviewItem label="Aadhaar" value={maskAadhaar(details.aadhaar)} />
                  <ReviewItem label="Driving licence" value={`${details.licenceNumber} · expires ${details.licenceExpiry}`} />
                  <ReviewItem label="Bike" value={`${details.vehicleMake} ${details.vehicleModel} · ${details.vehicleNumber}`} />
                  <ReviewItem label="Vehicle RC" value={details.rcNumber} />
                  <ReviewItem label="Insurance" value={`${details.insurancePolicy} · valid until ${details.insuranceValidUntil}`} />
                  <ReviewItem label="Emergency contact" value={`${details.emergencyName} · ${details.emergencyPhone}`} />
                  <ReviewItem label="Profile photo" value={documents.profilePhoto?.name ?? 'Not added'} />
                  {requiredDocuments.map(({ key, label }) => <ReviewItem key={key} label={label} value={documents[key]?.name ?? 'Missing'} />)}
                  <ReviewItem label="Bank details" value={details.accountNumber ? `Account ending ${details.accountNumber.slice(-4)} · ${details.ifsc.toUpperCase()}` : 'Not provided'} />
                </div>
                <div className="mt-5 flex items-start gap-3 rounded-xl border p-4" style={{ borderColor: 'var(--border)', background: 'var(--bg-secondary)' }}>
                  <FiLock className="mt-0.5 shrink-0 text-cyan-300" />
                  <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    <strong className="text-slate-100">Backend limitation:</strong> only full name, mobile number, bike registration, vehicle type, and unavailable status can be sent to the existing driver API. All other details and documents are excluded from the request and cleared after profile creation. The API has no verification-status, private storage, document upload, bank payout, or profile-photo endpoints.
                  </p>
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
                  <span style={{ color: 'var(--text-secondary)' }}>Document verification status</span>
                  <span className="badge badge-warning">Pending</span>
                  <span className="text-xs" style={{ color: 'var(--text-muted)' }}>Portal default until verification APIs are available</span>
                </div>
                <div className="mt-4 flex flex-wrap gap-2" aria-label="Possible document verification statuses">
                  <span className="badge badge-warning">Pending · awaiting review</span>
                  <span className="badge badge-success">Verified · documents approved</span>
                  <span className="badge badge-error">Rejected · changes required</span>
                </div>
              </StepSection>
            )}

            {error && (
              <p role="alert" className="mt-5 flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">
                <FiAlertCircle className="shrink-0" />{error}
              </p>
            )}

            <div className="mt-8 flex flex-col-reverse justify-between gap-3 border-t pt-5 sm:flex-row" style={{ borderColor: 'var(--border)' }}>
              {step > 0 ? (
                <button type="button" className="btn-secondary" onClick={() => goToStep((step - 1) as RegistrationStep)} disabled={submitting}><FiArrowLeft /> Back</button>
              ) : <span />}
              {step < 3 ? (
                <button type="submit" className="btn-primary" disabled={submitting}>Continue <FiArrowRight /></button>
              ) : (
                <button type="button" className="btn-primary" onClick={() => void handleSubmit()} disabled={submitting}>
                  {submitting ? 'Creating basic profile…' : 'Create unavailable driver profile'} <FiCheck />
                </button>
              )}
            </div>
          </motion.form>
        </AnimatePresence>
      </div>
    </section>
  )
}

function ReviewItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-xl border p-3" style={{ borderColor: 'var(--border)', background: 'var(--bg-secondary)' }}>
      <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{label}</p>
      <p className="mt-1 break-words text-sm font-medium">{value || 'Not provided'}</p>
    </div>
  )
}

export default DriverRegistrationPortal
