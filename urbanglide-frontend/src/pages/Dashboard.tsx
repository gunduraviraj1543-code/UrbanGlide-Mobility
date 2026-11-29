import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import axios from 'axios'
import L from 'leaflet'
import { motion, useReducedMotion } from 'framer-motion'
import toast from 'react-hot-toast'
import {
  FiArrowRight,
  FiCheck,
  FiCreditCard,
  FiMapPin,
  FiRefreshCw,
  FiStar,
} from 'react-icons/fi'
import DashboardSidebar from '@/components/layout/DashboardSidebar'
import { MapContainer, Marker, Polyline, TileLayer, useMap } from 'react-leaflet'
import DriverRegistrationPortal from '@/components/drivers/DriverRegistrationPortal'
import EmptyState from '@/components/shared/EmptyState'
import LoadingSkeleton from '@/components/shared/LoadingSkeleton'
import StatusBadge from '@/components/shared/StatusBadge'
import { PassIllustration, VehicleIllustration } from '@/components/shared/DashboardVisuals'
import { LocationField, MapLocationPicker } from '@/components/booking/LocationPicker'
import type { LocationResult } from '@/components/booking/LocationPicker'
import { useAuth } from '@/context/useAuth'
import { paymentService } from '@/services/payment.service'
import { rideService } from '@/services/ride.service'
import { subscriptionService } from '@/services/subscription.service'
import type { PassQuote, Payment, Ride, SubscriptionPlan, UserSubscription } from '@/types'
import { formatCurrency, formatDate } from '@/utils/format'

type DashboardSection = 'overview' | 'book' | 'rides' | 'driver' | 'payments' | 'subscriptions' | 'profile'

interface PageData {
  rides: Ride[]
  payments: Payment[]
  plans: SubscriptionPlan[]
  plansLocalOnly: boolean
  subscriptions: UserSubscription[]
}

const vehicleRates = {
  bike: { name: 'Bike', baseFare: 18, perKm: 6, minimumFare: 30, eta: 4, availability: '12 mins' },
  auto: { name: 'Auto Rickshaw', baseFare: 25, perKm: 10, minimumFare: 50, eta: 6, availability: '14 mins' },
  mini: { name: 'Cab Mini', baseFare: 45, perKm: 14, minimumFare: 80, eta: 7, availability: '10 mins' },
  sedan: { name: 'Cab Sedan', baseFare: 60, perKm: 17, minimumFare: 100, eta: 9, availability: '8 mins' },
} as const
const vehicleIds = ['bike', 'auto', 'mini', 'sedan'] as const

const passPaymentMethods = [
  { value: 'UPI', label: 'UPI' },
  { value: 'CARD', label: 'Card' },
  { value: 'WALLET', label: 'Wallet' },
] as const

const knownPassPlans: SubscriptionPlan[] = [
  { id: 1, planName: 'Basic', subscriptionFee: 199, discountPercentage: 20, maxRides: 10, validityDays: 30, active: true },
  { id: 2, planName: 'Plus', subscriptionFee: 399, discountPercentage: 30, maxRides: 20, validityDays: 60, active: true },
  { id: 3, planName: 'Premium', subscriptionFee: 599, discountPercentage: 40, maxRides: 30, validityDays: 90, active: true },
]

interface LocalDemoPass {
  passCode: string;
  username: string;
  planId: number;
  planName: string;
  subscriptionFee: number;
  discountPercentage: number;
  remainingRides: number;
  expiryDate: string;
  createdAt: string;
  redeemedRideIds?: number[];
}

function localPassStorageKey(username: string) {
  return `urbanglide.demoPasses.${username.toLowerCase()}`
}

function localRideStorageKey(username: string) {
  return `urbanglide.demoRides.${username.toLowerCase()}`
}

function isLocalDemoRide(value: unknown): value is Ride {
  if (!value || typeof value !== 'object') return false
  const ride = value as Partial<Ride>
  return ride.localDemo === true
    && typeof ride.id === 'number'
    && typeof ride.username === 'string'
    && typeof ride.pickupLocation === 'string'
    && typeof ride.dropLocation === 'string'
    && typeof ride.status === 'string'
}

function getLocalDemoRides(username: string): Ride[] {
  const savedRides = localStorage.getItem(localRideStorageKey(username))
  if (!savedRides) return []

  const parsedRides: unknown = JSON.parse(savedRides)
  if (!Array.isArray(parsedRides) || !parsedRides.every(isLocalDemoRide)) {
    throw new Error('Saved local demo ride data is invalid. Clear this site’s local storage and try again.')
  }
  return parsedRides
}

function saveLocalDemoRide(username: string, ride: Ride): Ride {
  const rides = getLocalDemoRides(username)
  const updatedRides = [...rides.filter((savedRide) => savedRide.id !== ride.id), ride]
  localStorage.setItem(localRideStorageKey(username), JSON.stringify(updatedRides))
  return ride
}

function createLocalDemoRide(ride: Omit<Ride, 'id' | 'localDemo'>): Ride {
  const rides = getLocalDemoRides(ride.username)
  const id = Math.min(0, ...rides.map((savedRide) => savedRide.id)) - 1
  const localRide: Ride = { ...ride, id, localDemo: true }
  saveLocalDemoRide(ride.username, localRide)
  return localRide
}

function mergeLocalDemoRides(rides: Ride[], username: string): Ride[] {
  const localRides = getLocalDemoRides(username)
  const existingIds = new Set(rides.map((ride) => ride.id))
  return [...rides.filter((ride) => ride.username === username), ...localRides.filter((ride) => !existingIds.has(ride.id))]
}

function isLocalDemoPass(value: unknown): value is LocalDemoPass {
  if (!value || typeof value !== 'object') return false
  const pass = value as Record<string, unknown>
  return typeof pass.passCode === 'string'
    && typeof pass.username === 'string'
    && typeof pass.planId === 'number'
    && typeof pass.planName === 'string'
    && typeof pass.subscriptionFee === 'number'
    && typeof pass.discountPercentage === 'number'
    && typeof pass.remainingRides === 'number'
    && typeof pass.expiryDate === 'string'
    && typeof pass.createdAt === 'string'
    && (pass.redeemedRideIds === undefined
      || (Array.isArray(pass.redeemedRideIds) && pass.redeemedRideIds.every((id) => typeof id === 'number')))
}

function getLocalDemoPasses(username: string): LocalDemoPass[] {
  const savedPasses = localStorage.getItem(localPassStorageKey(username))
  if (!savedPasses) return []

  const parsedPasses: unknown = JSON.parse(savedPasses)
  if (!Array.isArray(parsedPasses) || !parsedPasses.every(isLocalDemoPass)) {
    throw new Error('Saved demo pass data is invalid. Clear this site’s local storage and try again.')
  }
  return parsedPasses
}

function createLocalDemoPass(username: string, plan: SubscriptionPlan): LocalDemoPass {
  const passes = getLocalDemoPasses(username)
  let passCode = ''
  do {
    passCode = `UG-${crypto.randomUUID().replaceAll('-', '').slice(0, 12).toUpperCase()}`
  } while (passes.some((pass) => pass.passCode === passCode))

  const pass: LocalDemoPass = {
    passCode,
    username,
    planId: plan.id,
    planName: plan.planName,
    subscriptionFee: plan.subscriptionFee,
    discountPercentage: plan.discountPercentage,
    remainingRides: plan.maxRides,
    expiryDate: new Date(Date.now() + plan.validityDays * 86400000).toISOString().slice(0, 10),
    createdAt: new Date().toISOString(),
  }
  localStorage.setItem(localPassStorageKey(username), JSON.stringify([...passes, pass]))
  return pass
}

function findLocalDemoPass(username: string, passCode: string): LocalDemoPass | undefined {
  return getLocalDemoPasses(username)
    .find((pass) => pass.passCode.toUpperCase() === passCode.trim().toUpperCase())
}

function quoteLocalDemoPass(pass: LocalDemoPass, ride: Ride): PassQuote {
  const alreadyUsed = pass.redeemedRideIds?.includes(ride.id) ?? false
  if (pass.username.toLowerCase() !== ride.username.toLowerCase()) {
    throw new Error('This pass ID belongs to another account.')
  }
  if (new Date(`${pass.expiryDate}T23:59:59`).getTime() < Date.now()) {
    throw new Error('This pass has expired.')
  }
  if (pass.remainingRides <= 0 && !alreadyUsed) {
    throw new Error('This pass has no rides remaining.')
  }
  const originalFare = ride.originalFare ?? ride.finalFare ?? 0
  const discountAmount = Math.round(originalFare * pass.discountPercentage / 100)
  return {
    subscriptionId: -pass.planId,
    passCode: pass.passCode,
    planName: pass.planName,
    discountPercentage: pass.discountPercentage,
    remainingRides: pass.remainingRides,
    originalFare,
    discountAmount,
    finalFare: Math.max(0, originalFare - discountAmount),
  }
}

function redeemLocalDemoPass(username: string, passCode: string, ride: Ride) {
  const passes = getLocalDemoPasses(username)
  const index = passes.findIndex((pass) => pass.passCode.toUpperCase() === passCode.trim().toUpperCase())
  if (index < 0) throw new Error('The local demo pass could not be found.')
  const pass = passes[index]
  if (!pass) throw new Error('The local demo pass could not be found.')
  const quote = quoteLocalDemoPass(pass, ride)
  const redeemedRideIds = pass.redeemedRideIds ?? []
  if (!redeemedRideIds.includes(ride.id)) {
    passes[index] = {
      ...pass,
      remainingRides: pass.remainingRides - 1,
      redeemedRideIds: [...redeemedRideIds, ride.id],
    }
    localStorage.setItem(localPassStorageKey(username), JSON.stringify(passes))
  }
  return quote
}

function distanceBetweenPointsKm(first: [number, number], second: [number, number]) {
  const radians = (degrees: number) => degrees * Math.PI / 180
  const latitudeDelta = radians(second[0] - first[0])
  const longitudeDelta = radians(second[1] - first[1])
  const haversine = Math.sin(latitudeDelta / 2) ** 2
    + Math.cos(radians(first[0])) * Math.cos(radians(second[0]))
    * Math.sin(longitudeDelta / 2) ** 2
  return 6371 * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine))
}

function driverEstimateFor(pickup: [number, number]): [number, number] {
  return [pickup[0] + 0.006, pickup[1] + 0.008]
}

function TrackingMap({ pickup, driver }: { pickup: [number, number]; driver: [number, number] }) {
  const map = useMap()
  useEffect(() => {
    map.fitBounds(L.latLngBounds(pickup, driver), { padding: [36, 36], maxZoom: 15 })
  }, [driver, map, pickup])
  return null
}

function RideTrackingMap({ pickup }: { pickup: [number, number] }) {
  const driver = driverEstimateFor(pickup)
  const riderIcon = L.divIcon({
    className: '',
    html: '<div style="width:18px;height:18px;border:3px solid white;border-radius:50%;background:#06b6d4;box-shadow:0 1px 8px #0008"></div>',
    iconSize: [18, 18],
    iconAnchor: [9, 9],
  })
  const driverIcon = L.divIcon({
    className: '',
    html: '<div style="width:24px;height:24px;border:3px solid white;border-radius:50%;background:#8b5cf6;box-shadow:0 1px 8px #0008;display:grid;place-items:center;color:white;font-size:12px">D</div>',
    iconSize: [24, 24],
    iconAnchor: [12, 12],
  })

  return (
    <div className="mt-4 overflow-hidden rounded-xl border" style={{ borderColor: 'var(--border)' }}>
      <MapContainer center={pickup} zoom={13} scrollWheelZoom className="h-64 w-full">
        <TrackingMap pickup={pickup} driver={driver} />
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <Marker position={pickup} icon={riderIcon} />
        <Marker position={driver} icon={driverIcon} />
        <Polyline positions={[pickup, driver]} pathOptions={{ color: '#06b6d4', dashArray: '8 8', weight: 4 }} />
      </MapContainer>
    </div>
  )
}

function RideBookingIllustration() {
  const reduceMotion = useReducedMotion()
  const carAnimation = reduceMotion
    ? { x: 510, y: 62 }
    : { x: [410, 450, 495, 545, 590, 410], y: [76, 40, 100, 48, 76, 76] }

  return (
    <div className="relative isolate h-40 overflow-hidden rounded-2xl border"
      style={{ borderColor: 'rgba(0,212,255,0.2)', background: 'linear-gradient(115deg, rgba(0,212,255,0.12), rgba(13,21,38,0.94) 56%, rgba(124,58,237,0.16))' }}>
      <div className="absolute inset-0 opacity-60" aria-hidden="true"
        style={{ backgroundImage: 'radial-gradient(circle at 75% 20%, rgba(0,212,255,.16), transparent 34%), linear-gradient(180deg, transparent 70%, rgba(5,11,24,.4))' }} />
      <div className="absolute inset-y-0 left-0 z-10 flex max-w-[62%] flex-col justify-center p-5 sm:max-w-[55%] sm:p-7">
        <span className="mb-2 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.22em] text-cyan-300">
          <FiMapPin className="h-3.5 w-3.5" /> Your city, your route
        </span>
        <h3 className="text-xl font-bold sm:text-2xl">Your next ride starts here</h3>
        <p className="mt-2 max-w-xs text-xs leading-relaxed sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
          Pick your stops, compare fares, and get moving.
        </p>
      </div>
      <svg viewBox="0 0 640 160" className="absolute inset-0 h-full w-full" fill="none" aria-hidden="true">
        <path d="M45 138h550" stroke="#1D3151" strokeWidth="2" />
        <path d="M45 145h550" stroke="#12223B" strokeWidth="15" />
        <path d="M70 145h500" stroke="#34506F" strokeDasharray="22 20" strokeWidth="2" />
        <path d="M410 91C448 20 478 45 512 91s48 47 74-2 18-25 26-6"
          stroke="#17304F" strokeWidth="11" strokeLinecap="round" />
        <motion.path
          d="M410 91C448 20 478 45 512 91s48 47 74-2 18-25 26-6"
          stroke="url(#booking-route-gradient)"
          strokeWidth="3"
          strokeDasharray="8 8"
          strokeLinecap="round"
          animate={reduceMotion ? undefined : { strokeDashoffset: [0, -64] }}
          transition={{ duration: 4, repeat: Infinity, ease: 'linear' }}
        />
        <defs>
          <linearGradient id="booking-route-gradient" x1="410" y1="91" x2="612" y2="83" gradientUnits="userSpaceOnUse">
            <stop stopColor="#00D4FF" />
            <stop offset="1" stopColor="#A78BFA" />
          </linearGradient>
        </defs>
        <motion.circle
          cx="410" cy="91" r="8" fill="#00D4FF" stroke="#D8FAFF" strokeWidth="3"
          animate={reduceMotion ? undefined : { scale: [1, 1.28, 1] }}
          transition={{ duration: 2, repeat: Infinity }}
        />
        <motion.circle
          cx="612" cy="83" r="8" fill="#8B5CF6" stroke="#F0E9FF" strokeWidth="3"
          animate={reduceMotion ? undefined : { scale: [1, 1.28, 1] }}
          transition={{ duration: 2, repeat: Infinity, delay: 0.8 }}
        />
        <motion.g
          animate={carAnimation}
          transition={reduceMotion ? undefined : { duration: 12, repeat: Infinity, ease: 'easeInOut', times: [0, 0.2, 0.4, 0.6, 0.8, 1] }}
        >
          <path d="m-20 1 5-9h22l7 9v8h-34V1Z" fill="#00D4FF" stroke="#E0FAFF" strokeWidth="1.5" />
          <path d="m-10-7 3-5H3l5 5h-18Z" fill="#9DEBFF" fillOpacity=".85" />
          <circle cx="-11" cy="10" r="3" fill="#07101F" stroke="#A5B8D2" strokeWidth="1.5" />
          <circle cx="9" cy="10" r="3" fill="#07101F" stroke="#A5B8D2" strokeWidth="1.5" />
          <circle cx="13" cy="2" r="1.5" fill="#FFF2B3" />
        </motion.g>
        <path d="M330 28h26v27h-26zM366 40h32v3h-32zM366 48h23v3h-23z" fill="#11213A" stroke="#2B4567" />
        <circle cx="343" cy="37" r="4" fill="#7C3AED" fillOpacity=".8" />
        <path d="M511 19h24v20h-24zM542 28h34v3h-34zM542 35h24v3h-24z" fill="#11213A" stroke="#2B4567" />
        <circle cx="523" cy="28" r="3" fill="#00D4FF" fillOpacity=".8" />
      </svg>
    </div>
  )
}

const emptyData: PageData = {
  rides: [],
  payments: [],
  plans: [],
  plansLocalOnly: false,
  subscriptions: [],
}

function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const response = error.response?.data
    if (typeof response === 'string') return response
    if (response && typeof response === 'object' && 'message' in response) {
      const message = response.message
      if (typeof message === 'string') return message
    }
    return error.message || 'The request could not be completed.'
  }
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.'
}

function PageHeading({ title, description, action }: { title: string; description: string; action?: ReactNode }) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h2 className="text-2xl font-bold">{title}</h2>
        <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>{description}</p>
      </div>
      {action}
    </div>
  )
}

function MetricCard({ label, value, detail, icon }: { label: string; value: string; detail: string; icon: ReactNode }) {
  return (
    <div className="card">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>{label}</p>
          <p className="mt-3 text-3xl font-bold">{value}</p>
          <p className="mt-2 text-xs" style={{ color: 'var(--text-muted)' }}>{detail}</p>
        </div>
        <div className="rounded-xl p-3 text-cyan-300" style={{ background: 'rgba(0,212,255,0.1)' }}>{icon}</div>
      </div>
    </div>
  )
}

function RideSummary({ ride }: { ride: Ride }) {
  return (
    <div className="flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between"
      style={{ borderColor: 'var(--border)', background: 'var(--bg-secondary)' }}>
      <div className="flex min-w-0 items-start gap-3">
        <FiMapPin className="mt-1 shrink-0 text-cyan-300" />
        <div className="min-w-0">
          <p className="truncate font-semibold">{ride.pickupLocation} <span className="text-cyan-300">→</span> {ride.dropLocation}</p>
          <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>Ride #{ride.id} · Driver {ride.driverId ?? 'not assigned'}</p>
        </div>
      </div>
      <div className="flex items-center gap-3">
        <StatusBadge status={ride.status} />
        <span className="font-semibold">{formatCurrency(ride.finalFare ?? ride.originalFare ?? 0)}</span>
      </div>
    </div>
  )
}

function Dashboard() {
  const { user } = useAuth()
  const username = user?.username
  const location = useLocation()
  const route = location.pathname.split('/')[2]
  const role = user?.role?.trim().toUpperCase()
  const isUser = role === 'USER'
  const isDriver = role === 'DRIVER'
  const isUnauthorizedRoute = isDriver
    ? route !== 'driver' && route !== 'profile'
    : isUser
      ? ![undefined, 'book', 'rides', 'payments', 'subscriptions', 'profile'].includes(route)
      : true
  const section: DashboardSection = isDriver
    ? route === 'profile' ? 'profile' : 'driver'
    : isUser && (route === 'book' || route === 'rides' || route === 'payments' || route === 'subscriptions' || route === 'profile')
      ? route
      : 'overview'
  const [data, setData] = useState<PageData>(emptyData)
  const [loadedSection, setLoadedSection] = useState<DashboardSection | null>(null)
  const loading = section !== 'profile' && section !== 'driver' && loadedSection !== section
  const [error, setError] = useState('')
  const requestId = useRef(0)

  const loadData = useCallback(async () => {
    const currentRequestId = ++requestId.current
    if (section === 'profile' || section === 'driver' || isUnauthorizedRoute) return
    try {
      if (section === 'overview') {
        const [rides, payments, subscriptions] = await Promise.all([
          rideService.getAllRides(),
          paymentService.getPaymentsByUsername(username ?? ''),
          subscriptionService.getUserSubscriptions(username ?? ''),
        ])
        if (currentRequestId === requestId.current) {
          setData({ ...emptyData, rides: mergeLocalDemoRides(rides, username ?? ''), payments, subscriptions })
        }
      } else if (section === 'book') {
        if (currentRequestId === requestId.current) setData(emptyData)
      } else if (section === 'rides') {
        let rides: Ride[]
        try {
          rides = await rideService.getAllRides()
        } catch (requestError) {
          const localRides = getLocalDemoRides(username ?? '')
          if (!localRides.length) throw requestError
          rides = []
        }
        if (currentRequestId === requestId.current) {
          setData({ ...emptyData, rides: mergeLocalDemoRides(rides, username ?? '') })
        }
      } else if (section === 'payments') {
        const [payments, rides] = await Promise.all([
          paymentService.getPaymentsByUsername(username ?? ''),
          rideService.getAllRides(),
        ])
        if (currentRequestId === requestId.current) {
          setData({ ...emptyData, payments, rides: mergeLocalDemoRides(rides, username ?? '') })
        }
      } else {
        const [plansResult, subscriptionsResult] = await Promise.allSettled([
          subscriptionService.getAllPlans(),
          subscriptionService.getUserSubscriptions(username ?? ''),
        ])
        if (currentRequestId === requestId.current) {
          const plans = plansResult.status === 'fulfilled'
            ? plansResult.value.filter((plan) => plan.active)
            : knownPassPlans
          const subscriptions = subscriptionsResult.status === 'fulfilled'
            ? subscriptionsResult.value
            : []
          setData({
            ...emptyData,
            plans: plans.length ? plans : knownPassPlans,
            plansLocalOnly: plansResult.status !== 'fulfilled' || plans.length === 0,
            subscriptions,
          })
        }
      }
      if (currentRequestId === requestId.current) setError('')
    } catch (requestError) {
      if (currentRequestId === requestId.current) setError(getErrorMessage(requestError))
    } finally {
      if (currentRequestId === requestId.current) setLoadedSection(section)
    }
  }, [isUnauthorizedRoute, section, username])

  useEffect(() => {
    let active = true
    void Promise.resolve().then(() => {
      if (active) void loadData()
    })
    return () => {
      active = false
      requestId.current += 1
    }
  }, [loadData])

  if (isUnauthorizedRoute) {
    return <Navigate to={isDriver ? '/dashboard/driver' : isUser ? '/dashboard' : '/'} replace />
  }

  const refreshButton = (
    <button type="button" className="btn-secondary px-3 py-2" onClick={() => {
      setLoadedSection(null)
      setError('')
      void loadData()
    }} disabled={loading}>
      <FiRefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
      Refresh
    </button>
  )

  let page: ReactNode
  if (loading) {
    page = <LoadingSkeleton rows={3} />
  } else if (error) {
    page = (
      <div className="card">
        <p className="font-semibold text-red-400">Unable to load this page</p>
        <p className="mt-2 text-sm" style={{ color: 'var(--text-secondary)' }}>{error}</p>
        <button type="button" className="btn-secondary mt-4 px-4 py-2" onClick={() => {
          setLoadedSection(null)
          setError('')
          void loadData()
        }}>Try again</button>
      </div>
    )
  } else {
    switch (section) {
      case 'book':
        page = <BookRidePage />
        break
      case 'rides':
        page = <RidesPage rides={data.rides} onRefresh={loadData} />
        break
      case 'driver':
        page = <DriverDashboardPage onRefresh={loadData} />
        break
      case 'payments':
        page = <PaymentsPage payments={data.payments} rides={data.rides} onRefresh={loadData} />
        break
      case 'subscriptions':
        page = <SubscriptionsPage plans={data.plans} plansLocalOnly={data.plansLocalOnly} subscriptions={data.subscriptions} onRefresh={loadData} />
        break
      case 'profile':
        page = <ProfilePage />
        break
      default:
        page = <OverviewPage rides={data.rides} payments={data.payments} subscriptions={data.subscriptions} />
    }
  }

  const titles: Record<DashboardSection, [string, string]> = {
    overview: ['Your dashboard', 'A quick look at your UrbanGlide activity.'],
    book: ['Book a ride', 'Choose your pickup and destination to request a trip.'],
    rides: ['My rides', 'Review your ride history and request details.'],
    driver: ['Driver Dashboard', 'Manage your driver registration and review available account information.'],
    payments: ['Payments', 'Review payment records and record demo payments for completed rides.'],
    subscriptions: ['Subscriptions', 'Choose a plan and activate your ride discounts.'],
    profile: ['Profile', 'Your account details and sign-in information.'],
  }

  return (
    <DashboardSidebar>
      <div className="mx-auto max-w-6xl">
        <PageHeading title={titles[section][0]} description={titles[section][1]} action={section === 'profile' || section === 'driver' ? undefined : refreshButton} />
        {page}
      </div>
    </DashboardSidebar>
  )
}

function OverviewPage({ rides, payments, subscriptions }: { rides: Ride[]; payments: Payment[]; subscriptions: UserSubscription[] }) {
  const activeSubscriptions = subscriptions.filter((subscription) => subscription.subscriptionStatus === 'ACTIVE').length
  const paidTotal = payments.filter((payment) => payment.status === 'SUCCESS').reduce((total, payment) => total + payment.amount, 0)
  const recentRides = [...rides].slice(-4).reverse()

  return (
    <div className="space-y-7">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Total rides" value={String(rides.length)} detail="Your ride history" icon={<FiMapPin />} />
        <MetricCard label="Active plans" value={String(activeSubscriptions)} detail="Discounts ready to use" icon={<FiStar />} />
        <MetricCard label="Payments" value={String(payments.length)} detail="Transactions on your account" icon={<FiCreditCard />} />
        <MetricCard label="Total paid" value={formatCurrency(paidTotal)} detail="Successful payments" icon={<FiCheck />} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_0.8fr]">
        <section className="card">
          <div className="mb-5 flex items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-semibold">Recent rides</h3>
              <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>Your latest trip activity</p>
            </div>
            <Link to="/dashboard/rides" className="text-sm font-semibold text-cyan-300">View all</Link>
          </div>
          {recentRides.length ? (
            <div className="space-y-3">{recentRides.map((ride) => <RideSummary key={ride.id} ride={ride} />)}</div>
          ) : (
            <EmptyState title="No rides yet" description="Book your first trip to see it here." action={<Link to="/dashboard/book" className="btn-primary">Book a ride <FiArrowRight /></Link>} />
          )}
        </section>

        <section className="card">
          <div className="mb-5 flex items-center gap-3">
            <div className="rounded-xl p-3 text-cyan-300" style={{ background: 'rgba(0,212,255,0.1)' }}><FiMapPin /></div>
            <div>
              <h3 className="text-lg font-semibold">Where to next?</h3>
              <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>A ride is a few details away.</p>
            </div>
          </div>
          <Link to="/dashboard/book" className="btn-primary w-full">Request a ride <FiArrowRight /></Link>
          <Link to="/dashboard/subscriptions" className="btn-secondary mt-3 w-full">Explore ride plans <FiStar /></Link>
        </section>
      </div>
    </div>
  )
}

function BookRidePage() {
  const { user } = useAuth()
  const location = useLocation()
  const [pickup, setPickup] = useState(String(location.state?.pickup ?? ''))
  const [drop, setDrop] = useState(String(location.state?.drop ?? ''))
  const [booking, setBooking] = useState<Ride | null>(null)
  const [cancelReason, setCancelReason] = useState('')
  const [cancelError, setCancelError] = useState('')
  const [cancellingRide, setCancellingRide] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [requestError, setRequestError] = useState('')
  const [selectedVehicleId, setSelectedVehicleId] = useState('bike')
  const [subscriptionPlans, setSubscriptionPlans] = useState<SubscriptionPlan[]>([])
  const [plansOffline, setPlansOffline] = useState(false)
  const [plansReload, setPlansReload] = useState(0)
  const [plansLoading, setPlansLoading] = useState(true)
  const [passOfferOpen, setPassOfferOpen] = useState(true)
  const [passCheckoutOpen, setPassCheckoutOpen] = useState(false)
  const [checkoutPlanId, setCheckoutPlanId] = useState<number | null>(null)
  const [passPaymentMethod, setPassPaymentMethod] = useState<(typeof passPaymentMethods)[number]['value']>('UPI')
  const [pendingPassId, setPendingPassId] = useState<number | null>(null)
  const [purchasedPassCode, setPurchasedPassCode] = useState(() => {
    if (!user?.username) return ''
    try {
      return getLocalDemoPasses(user.username).at(-1)?.passCode ?? ''
    } catch (error) {
      console.error('Could not restore a saved local demo pass.', error)
      return ''
    }
  })
  const [purchasedPassIsLocal, setPurchasedPassIsLocal] = useState(() => Boolean(purchasedPassCode))
  const [passPaymentBusy, setPassPaymentBusy] = useState(false)
  const [passError, setPassError] = useState('')
  const [bookingPassCode, setBookingPassCode] = useState(purchasedPassCode)
  const [bookingPassQuote, setBookingPassQuote] = useState<PassQuote | null>(null)
  const [bookingPassError, setBookingPassError] = useState('')
  const [validatingBookingPass, setValidatingBookingPass] = useState(false)
  const [findingDriver, setFindingDriver] = useState(false)
  const [matchedDriver, setMatchedDriver] = useState<{ name: string; phone: string; eta: string; rating: number } | null>(null)
  const [mapTarget, setMapTarget] = useState<'pickup' | 'destination' | null>(null)
  const [pickupMapLocation, setPickupMapLocation] = useState<LocationResult | null>(null)
  const [destinationMapLocation, setDestinationMapLocation] = useState<LocationResult | null>(null)
  const [routeQuote, setRouteQuote] = useState<{ distanceKm: number; durationMinutes: number; approximate: boolean } | null>(null)

  useEffect(() => {
    let active = true
    const loadPassOptions = async () => {
      setPlansLoading(true)
      setPassError('')
      try {
        const plans = await subscriptionService.getAllPlans()
        if (active) {
          const activePlans = plans.filter((plan) => plan.active)
          setSubscriptionPlans(activePlans.length ? activePlans : knownPassPlans)
          setPlansOffline(activePlans.length === 0)
          if (!activePlans.length) {
            setPassError('The subscription service returned no active plans. Showing the configured pass options; checkout is unavailable until the service is restored.')
          }
        }
      } catch (error) {
        if (active) {
          setSubscriptionPlans(knownPassPlans)
          setPlansOffline(true)
          setPassError(`Subscription service is unavailable. Showing configured pass options; checkout is disabled until the service is restored. ${getErrorMessage(error)}`)
        }
      } finally {
        if (active) setPlansLoading(false)
      }
    }

    void loadPassOptions()
    return () => {
      active = false
    }
  }, [plansReload])

  useEffect(() => {
    if (!pickupMapLocation || !destinationMapLocation) {
      return
    }

    const controller = new AbortController()
    const { latitude: pickupLatitude, longitude: pickupLongitude } = pickupMapLocation
    const { latitude: destinationLatitude, longitude: destinationLongitude } = destinationMapLocation
    const coordinates = `${pickupLongitude},${pickupLatitude};${destinationLongitude},${destinationLatitude}`

    const setApproximateRoute = () => {
      const toRadians = (degrees: number) => degrees * Math.PI / 180
      const latitudeDelta = toRadians(destinationLatitude - pickupLatitude)
      const longitudeDelta = toRadians(destinationLongitude - pickupLongitude)
      const haversine = Math.sin(latitudeDelta / 2) ** 2
        + Math.cos(toRadians(pickupLatitude)) * Math.cos(toRadians(destinationLatitude))
        * Math.sin(longitudeDelta / 2) ** 2
      const straightLineKm = 6371 * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine))
      const distanceKm = Math.max(0.1, straightLineKm * 1.3)
      setRouteQuote({
        distanceKm,
        durationMinutes: Math.max(3, Math.round(distanceKm * 3)),
        approximate: true,
      })
    }

    void fetch(`https://router.project-osrm.org/route/v1/driving/${coordinates}?overview=false`, {
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) throw new Error(`Route lookup failed (${response.status}).`)
        const result = await response.json() as {
          code?: string
          routes?: Array<{ distance?: number; duration?: number }>
        }
        const route = result.routes?.[0]
        if (result.code !== 'Ok' || !route || !Number.isFinite(route.distance) || !Number.isFinite(route.duration)) {
          throw new Error('No drivable route was found.')
        }
        setRouteQuote({
          distanceKm: Math.max(0.1, (route.distance ?? 0) / 1000),
          durationMinutes: Math.max(1, Math.round((route.duration ?? 0) / 60)),
          approximate: false,
        })
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') return
        setApproximateRoute()
      })

    return () => controller.abort()
  }, [pickupMapLocation, destinationMapLocation])

  const routeLoading = Boolean(pickupMapLocation && destinationMapLocation && !routeQuote)
  const distanceKm = routeQuote?.distanceKm ?? 0
  const routeTimeMinutes = routeQuote?.durationMinutes ?? 0

  const vehicleOptions = useMemo(() => {
    return vehicleIds
      .map((id) => {
        const vehicle = vehicleRates[id]
        return {
        id,
        name: vehicle.name,
        baseFare: vehicle.baseFare,
        perKm: vehicle.perKm,
        minimumFare: vehicle.minimumFare,
        etaMinutes: vehicle.eta,
        availability: vehicle.availability,
        fare: Math.max(vehicle.minimumFare, Math.round(vehicle.baseFare + distanceKm * vehicle.perKm)),
        }
      })
      .sort((a, b) => a.fare - b.fare)
  }, [distanceKm])

  const selectedVehicle = vehicleOptions.find((vehicle) => vehicle.id === selectedVehicleId) ?? vehicleOptions[0]
  const appliedBookingPassQuote = bookingPassQuote?.originalFare === selectedVehicle?.fare
    ? bookingPassQuote
    : null

  const applyBookingPass = async () => {
    const passCode = bookingPassCode.trim()
    if (!passCode) {
      setBookingPassError('Enter your pass ID first.')
      setBookingPassQuote(null)
      return
    }
    if (!selectedVehicle) {
      setBookingPassError('Choose a vehicle and route before applying a pass.')
      return
    }

    setValidatingBookingPass(true)
    setBookingPassError('')
    try {
      const quote = await subscriptionService.validatePass(
        user?.username ?? '',
        passCode,
        undefined,
        selectedVehicle.fare,
      )
      setBookingPassQuote(quote)
      toast.success(`${quote.discountPercentage}% pass discount applied to the fare estimate.`)
    } catch (error) {
      try {
        const localPass = findLocalDemoPass(user?.username ?? '', passCode)
        if (!localPass) throw error
        const quote = quoteLocalDemoPass(localPass, {
          id: -1,
          username: user?.username ?? '',
          pickupLocation: pickup,
          dropLocation: drop,
          status: 'REQUESTED',
          otp: '',
          driverId: null,
          originalFare: selectedVehicle.fare,
          discountAmount: 0,
          finalFare: selectedVehicle.fare,
          subscriptionId: null,
        })
        setBookingPassQuote(quote)
        toast.success(`${quote.discountPercentage}% local demo pass discount applied to the fare estimate.`)
      } catch (fallbackError) {
        setBookingPassQuote(null)
        setBookingPassError(getErrorMessage(fallbackError))
      }
    } finally {
      setValidatingBookingPass(false)
    }
  }

  const purchasePass = async () => {
    if (!checkoutPlanId) {
      setPassError('Choose a pass before continuing to payment.')
      return
    }

    const selectedPlan = subscriptionPlans.find((plan) => plan.id === checkoutPlanId)
    if (!selectedPlan) {
      setPassError('The selected pass is no longer available. Choose another pass.')
      return
    }

    setPassPaymentBusy(true)
    setPassError('')
    try {
      if (plansOffline) {
        const localPass = createLocalDemoPass(user?.username ?? '', selectedPlan)
        setPurchasedPassCode(localPass.passCode)
        setBookingPassCode(localPass.passCode)
        setBookingPassQuote(null)
        setPurchasedPassIsLocal(true)
        setPendingPassId(null)
        setCheckoutPlanId(null)
        setPassCheckoutOpen(false)
        toast.success('Local demo pass created. Save the Pass ID shown below.')
        return
      }

      let subscriptionId = pendingPassId
      if (!subscriptionId) {
        const pending = await subscriptionService.purchaseSubscription(user?.username ?? '', checkoutPlanId)
        subscriptionId = pending.id
        setPendingPassId(subscriptionId)
      }
      const activatedPass = await subscriptionService.simulatePayment(subscriptionId, passPaymentMethod)
      const passCode = activatedPass.passCode
        ?? (await subscriptionService.getUserSubscriptions(user?.username ?? ''))
          .find((subscription) => subscription.id === subscriptionId)?.passCode
      if (!passCode) {
        setPassError('Your pass is active, but the running subscription service did not issue a Pass ID. Restart the subscription-service, then open Subscriptions → Your plans to retrieve the migrated ID.')
        return
      }
      setPurchasedPassCode(passCode)
      setBookingPassCode(passCode)
      setBookingPassQuote(null)
      setPurchasedPassIsLocal(false)
      setPendingPassId(null)
      setCheckoutPlanId(null)
      setPassCheckoutOpen(false)
      toast.success('Pass activated. Save your unique pass ID for a completed ride.')
    } catch (error) {
      setPassError(getErrorMessage(error))
    } finally {
      setPassPaymentBusy(false)
    }
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!pickup.trim() || !drop.trim()) {
      setRequestError('Enter both a pickup location and destination.')
      return
    }
    if (bookingPassCode.trim() && !appliedBookingPassQuote) {
      setRequestError('Apply your pass ID again for the selected vehicle fare before booking.')
      return
    }

    setSubmitting(true)
    setRequestError('')

    try {
      const username = user?.username ?? ''
      const passQuote = appliedBookingPassQuote
      const localPass = appliedBookingPassQuote
        ? findLocalDemoPass(username, appliedBookingPassQuote.passCode)
        : undefined
      if (localPass && selectedVehicle && passQuote) {
        const ride = createLocalDemoRide({
          username,
          pickupLocation: pickup.trim(),
          dropLocation: drop.trim(),
          status: 'REQUESTED',
          otp: String(1000 + Math.floor(Math.random() * 9000)),
          driverId: null,
          originalFare: selectedVehicle.fare,
          discountAmount: passQuote.discountAmount,
          finalFare: passQuote.finalFare,
          subscriptionId: null,
          passCode: localPass.passCode,
          distanceKm,
          vehicleType: selectedVehicleId,
          pickupLatitude: pickupMapLocation?.latitude,
          pickupLongitude: pickupMapLocation?.longitude,
          dropLatitude: destinationMapLocation?.latitude,
          dropLongitude: destinationMapLocation?.longitude,
        })
        setBooking(ride)
        toast.success('Local demo ride booked with your pass discount.')
      } else {
        const ride = await rideService.bookRide({
          username,
          pickupLocation: pickup.trim(),
          dropLocation: drop.trim(),
          distanceKm,
          vehicleType: selectedVehicleId,
          pickupLatitude: pickupMapLocation?.latitude,
          pickupLongitude: pickupMapLocation?.longitude,
          dropLatitude: destinationMapLocation?.latitude,
          dropLongitude: destinationMapLocation?.longitude,
          passCode: appliedBookingPassQuote?.passCode,
        })
        setBooking({
          ...ride,
          originalFare: ride.originalFare ?? selectedVehicle?.fare ?? 0,
          finalFare: appliedBookingPassQuote?.finalFare ?? ride.finalFare ?? ride.originalFare ?? selectedVehicle?.fare ?? 0,
          discountAmount: appliedBookingPassQuote?.discountAmount ?? ride.discountAmount ?? 0,
          passCode: appliedBookingPassQuote?.passCode ?? ride.passCode,
          pickupLatitude: ride.pickupLatitude ?? pickupMapLocation?.latitude,
          pickupLongitude: ride.pickupLongitude ?? pickupMapLocation?.longitude,
          dropLatitude: ride.dropLatitude ?? destinationMapLocation?.latitude,
          dropLongitude: ride.dropLongitude ?? destinationMapLocation?.longitude,
        })
        toast.success('Your ride request has been created.')
      }
    } catch (error) {
      if (appliedBookingPassQuote) {
        setRequestError(`The discounted ride could not be confirmed. ${getErrorMessage(error)}`)
        return
      }
      const fallbackRide: Omit<Ride, 'id' | 'localDemo'> = {
        username: user?.username ?? '',
        pickupLocation: pickup.trim(),
        dropLocation: drop.trim(),
        status: 'REQUESTED',
        otp: String(1000 + Math.floor(Math.random() * 9000)),
        driverId: null,
        originalFare: selectedVehicle?.fare ?? 120,
        discountAmount: 0,
        finalFare: selectedVehicle?.fare ?? 120,
        subscriptionId: null,
        pickupLatitude: pickupMapLocation?.latitude,
        pickupLongitude: pickupMapLocation?.longitude,
        dropLatitude: destinationMapLocation?.latitude,
        dropLongitude: destinationMapLocation?.longitude,
      }
      const savedRide = createLocalDemoRide(fallbackRide)
      setBooking(savedRide)
      toast.success('Ride request created locally for this demo flow.')
      setRequestError('')
    } finally {
      setSubmitting(false)
    }

    setFindingDriver(true)
    setMatchedDriver(null)
    setTimeout(() => {
      setFindingDriver(false)
      setMatchedDriver({ name: 'Ravi Kumar', phone: '+91 98765 43210', eta: '2 mins away', rating: 4.8 })
    }, 2200)
  }

  const cancelCurrentRide = async () => {
    if (!booking || cancelReason.trim().length < 5) {
      setCancelError('Enter a cancellation reason of at least 5 characters.')
      return
    }

    setCancellingRide(true)
    setCancelError('')
    try {
      const cancellation: Ride = {
          ...booking,
          status: 'CANCELLED',
          cancellationReason: cancelReason.trim(),
        }
      const cancelledRide = booking.localDemo
        ? saveLocalDemoRide(booking.username, cancellation)
        : await rideService.cancelRide(
          booking.id,
          booking.username,
          cancelReason.trim(),
        )
      setBooking(cancelledRide)
      setFindingDriver(false)
      toast.success('Ride cancelled.')
    } catch (error) {
      setCancelError(getErrorMessage(error))
    } finally {
      setCancellingRide(false)
    }
  }

  const handleMapLocation = (location: LocationResult) => {
    if (mapTarget === 'pickup') {
      setPickup(location.label)
      setPickupMapLocation(location)
    } else {
      setDrop(location.label)
      setDestinationMapLocation(location)
    }
    setRouteQuote(null)
    setBookingPassQuote(null)
    setMapTarget(null)
  }

  const vehicleSelected = selectedVehicle && selectedVehicle.name

  return (
    <div className={booking ? 'mx-auto max-w-3xl' : 'grid gap-6 xl:grid-cols-[1.2fr_0.8fr]'}>
      <form className={booking ? 'hidden' : 'card space-y-5'} onSubmit={(event) => void submit(event)}>
        {!booking && <RideBookingIllustration />}
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-xl font-semibold">Book a ride</h3>
            <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>Plan your trip and choose a vehicle that fits your route.</p>
          </div>
          <span className="badge badge-cyan">
            {routeLoading ? 'Calculating route…' : routeQuote ? `${distanceKm.toFixed(1)} km` : 'Select locations'}
          </span>
        </div>

        <div className="space-y-4">
          <LocationField
            id="pickup-location"
            label="Pickup location"
            value={pickup}
            onChange={(value) => {
              setPickup(value)
              setPickupMapLocation(null)
              setRouteQuote(null)
              setBookingPassQuote(null)
            }}
            onSelect={(selectedLocation) => {
              setPickupMapLocation(selectedLocation)
              setRouteQuote(null)
              setBookingPassQuote(null)
            }}
            placeholder="Search a pickup city or address"
            onSelectMap={() => setMapTarget('pickup')}
          />
          <LocationField
            id="drop-location"
            label="Destination"
            value={drop}
            onChange={(value) => {
              setDrop(value)
              setDestinationMapLocation(null)
              setRouteQuote(null)
              setBookingPassQuote(null)
            }}
            onSelect={(selectedLocation) => {
              setDestinationMapLocation(selectedLocation)
              setRouteQuote(null)
              setBookingPassQuote(null)
            }}
            placeholder="Search a destination city or address"
            onSelectMap={() => setMapTarget('destination')}
          />
        </div>

        {pickup && drop && (!pickupMapLocation || !destinationMapLocation) && (
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            Select a pickup and destination suggestion, or choose each point on the map, to calculate the route-based fare.
          </p>
        )}

        {pickupMapLocation && destinationMapLocation && routeQuote?.approximate && (
          <p role="status" className="text-xs text-amber-300">
            Road routing is temporarily unavailable; fare uses an approximate road distance.
          </p>
        )}

        {pickup && drop && routeQuote && (
          <div className="rounded-2xl border p-4" style={{ borderColor: 'var(--border)', background: 'var(--bg-secondary)' }}>
            <div className="mb-3 flex items-center justify-between gap-4">
              <div>
                <p className="text-xs uppercase tracking-[0.2em]" style={{ color: 'var(--text-muted)' }}>Route preview</p>
                <p className="mt-2 text-lg font-semibold">{pickup} <span className="text-cyan-300">→</span> {drop}</p>
              </div>
              <div className="text-right text-sm" style={{ color: 'var(--text-secondary)' }}>
                <div>{distanceKm.toFixed(1)} km</div>
                <div>{routeTimeMinutes} min</div>
              </div>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              {vehicleOptions.map((vehicle) => (
                <button
                  key={vehicle.id}
                  type="button"
                  onClick={() => {
                    setSelectedVehicleId(vehicle.id)
                    setBookingPassQuote(null)
                  }}
                  className={`rounded-xl border p-4 text-left transition-all ${selectedVehicle?.id === vehicle.id ? 'border-cyan-400/70 bg-cyan-500/5' : ''}`}
                  style={{ borderColor: selectedVehicle?.id === vehicle.id ? 'rgba(0,212,255,0.6)' : 'var(--border)', background: 'var(--bg-card)' }}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-base font-semibold">{vehicle.name}</p>
                      <p className="mt-1 text-xs" style={{ color: 'var(--text-secondary)' }}>{vehicle.availability}</p>
                      <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
                        ₹{vehicle.baseFare} base + ₹{vehicle.perKm}/km · min ₹{vehicle.minimumFare}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-2">
                      <span className="rounded-xl px-2 py-1 text-xs font-semibold" style={{ background: 'rgba(124,58,237,0.12)', color: '#c4b5fd' }}>{vehicle.etaMinutes} min</span>
                      <VehicleIllustration type={vehicle.id} />
                    </div>
                  </div>
                  <div className="mt-4 flex items-end justify-between">
                    <div>
                      <p className="text-xs uppercase tracking-[0.16em]" style={{ color: 'var(--text-muted)' }}>Fare</p>
                      <p className="text-xl font-bold text-cyan-300">{formatCurrency(vehicle.fare)}</p>
                    </div>
                    <div className="text-right text-xs" style={{ color: 'var(--text-secondary)' }}>
                      <div>ETA</div>
                      <div className="font-semibold text-white">{vehicle.etaMinutes} mins</div>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
          Estimated fare = base fare + route distance × rate, with a vehicle-specific minimum. Final Uber/Rapido fares vary by city, traffic, and demand.
        </p>

        {selectedVehicle && routeQuote && (
          <div className="space-y-4 rounded-2xl border p-4" style={{ borderColor: 'var(--border)', background: 'var(--bg-secondary)' }}>
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs uppercase tracking-[0.16em]" style={{ color: 'var(--text-muted)' }}>Selected vehicle</p>
                <p className="mt-1 text-lg font-semibold">{selectedVehicle.name}</p>
              </div>
              <div className="text-right">
                <p className="text-xs uppercase tracking-[0.16em]" style={{ color: 'var(--text-muted)' }}>Estimated fare</p>
                <p className="mt-1 text-2xl font-bold text-cyan-300">
                  {formatCurrency(appliedBookingPassQuote?.finalFare ?? selectedVehicle.fare)}
                </p>
                {appliedBookingPassQuote && (
                  <p className="mt-1 text-xs text-emerald-300">
                    Pass saved {formatCurrency(appliedBookingPassQuote.discountAmount)}
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-3 rounded-xl border p-4" style={{ borderColor: 'var(--border)', background: 'var(--bg-card)' }}>
              <label className="block text-sm font-medium" htmlFor="booking-pass-code">
                Have a Pass ID?
                <input
                  id="booking-pass-code"
                  className="input-field mt-2"
                  value={bookingPassCode}
                  onChange={(event) => {
                    setBookingPassCode(event.target.value)
                    setBookingPassQuote(null)
                    setBookingPassError('')
                    setRequestError('')
                  }}
                  placeholder="Enter your pass ID"
                  autoComplete="off"
                />
              </label>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => void applyBookingPass()}
                  disabled={validatingBookingPass || !routeQuote}
                >
                  {validatingBookingPass ? 'Checking pass…' : 'Apply pass'}
                </button>
                {appliedBookingPassQuote && (
                  <span className="text-sm text-emerald-300">
                    {appliedBookingPassQuote.planName}: {appliedBookingPassQuote.discountPercentage}% off
                  </span>
                )}
              </div>
              {bookingPassError && <p role="alert" className="text-sm text-red-400">{bookingPassError}</p>}
              {bookingPassQuote && !appliedBookingPassQuote && (
                <p role="status" className="text-sm text-amber-300">
                  Fare changed. Apply the pass again to update your discount.
                </p>
              )}
              {appliedBookingPassQuote && (
                <p className="text-sm text-emerald-300">
                  {formatCurrency(appliedBookingPassQuote.originalFare)} − {formatCurrency(appliedBookingPassQuote.discountAmount)} = {formatCurrency(appliedBookingPassQuote.finalFare)}
                </p>
              )}
            </div>

            {purchasedPassCode ? (
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3 text-sm text-emerald-300">
                {purchasedPassIsLocal
                  ? 'Local demo pass created (no payment was processed). Save its Pass ID: '
                  : 'Pass activated. Save your Pass ID '}
                <strong className="select-all">{purchasedPassCode}</strong>.
                {purchasedPassIsLocal
                  ? ' This pass is stored only in this browser and is not redeemable by the backend.'
                  : ' It is now entered above; apply it to see the discount on this fare.'}
              </div>
            ) : passOfferOpen ? (
              <div className="space-y-4 border-t pt-4" style={{ borderColor: 'var(--border)' }}>
                <div>
                  <h3 className="font-semibold">Save on rides with a pass?</h3>
                  <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
                    Buy a pass now, then enter its Pass ID above and apply it to see your discounted fare.
                  </p>
                </div>
                {!passCheckoutOpen ? (
                  <div className="flex flex-wrap gap-3">
                    <button
                      type="button"
                      className="btn-primary"
                      onClick={() => {
                        setCheckoutPlanId(null)
                        setPassCheckoutOpen(true)
                        setPassError('')
                      }}
                    >
                      Buy a pass
                    </button>
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() => setPassOfferOpen(false)}
                    >
                      Maybe later
                    </button>
                  </div>
                ) : (
                  <>
                    {plansLoading ? (
                      <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>Loading available passes…</p>
                    ) : subscriptionPlans.length ? (
                      <>
                      {plansOffline && (
                        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 text-sm text-amber-300">
                          <span>Subscription service is offline. You can create a browser-only demo pass below; it will not process payment or sync with the backend.</span>
                          <button type="button" className="btn-secondary" onClick={() => setPlansReload((count) => count + 1)}>
                            Retry connection
                          </button>
                        </div>
                      )}
                      <div className="grid gap-3 md:grid-cols-3">
                        {subscriptionPlans.map((plan, index) => (
                          <button
                            key={plan.id}
                            type="button"
                            aria-pressed={checkoutPlanId === plan.id}
                            onClick={() => {
                              setCheckoutPlanId(plan.id)
                              setPendingPassId(null)
                              setPassError('')
                            }}
                            className={`rounded-xl border p-4 text-left transition-all ${checkoutPlanId === plan.id ? 'border-violet-400/70 bg-violet-500/5' : ''}`}
                            style={{ borderColor: checkoutPlanId === plan.id ? 'rgba(168,85,247,0.7)' : 'var(--border)', background: 'var(--bg-card)' }}
                          >
                            <PassIllustration name={plan.planName} index={index} />
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-lg font-semibold">{plan.planName}</span>
                              <span className="text-xs font-semibold text-violet-300">{plan.discountPercentage}% off</span>
                            </div>
                            <div className="mt-3 space-y-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
                              <div>{plan.maxRides} rides · {plan.validityDays} days</div>
                              <div className="font-semibold text-white">{formatCurrency(plan.subscriptionFee)}</div>
                            </div>
                          </button>
                        ))}
                      </div>
                      </>
                    ) : (
                      <div className="flex flex-wrap items-center gap-3 text-sm text-amber-300">
                        <p role="status">{passError || 'No active passes are currently available.'}</p>
                        {passError && (
                          <button type="button" className="btn-secondary" onClick={() => setPlansReload((count) => count + 1)}>
                            Retry loading passes
                          </button>
                        )}
                      </div>
                    )}

                    {checkoutPlanId && (
                      <div className="flex flex-wrap items-end gap-3 rounded-xl border p-4" style={{ borderColor: 'var(--border)', background: 'var(--bg-card)' }}>
                        <label className="min-w-48 flex-1 text-sm">
                          <span className="mb-2 block font-medium">Pass payment method</span>
                          <select
                            className="input-field"
                            value={passPaymentMethod}
                            onChange={(event) => setPassPaymentMethod(event.target.value as typeof passPaymentMethod)}
                          >
                            {passPaymentMethods.map((method) => (
                              <option key={method.value} value={method.value}>{method.label}</option>
                            ))}
                          </select>
                        </label>
                        <button
                          type="button"
                          className="btn-primary"
                          disabled={plansLoading || !subscriptionPlans.some((plan) => plan.id === checkoutPlanId) || passPaymentBusy}
                          onClick={() => void purchasePass()}
                        >
                          {passPaymentBusy
                            ? 'Processing…'
                            : plansOffline
                              ? `Create local demo pass · ${formatCurrency(subscriptionPlans.find((plan) => plan.id === checkoutPlanId)?.subscriptionFee ?? 0)}`
                            : pendingPassId
                              ? 'Retry pass payment'
                              : `Pay ${formatCurrency(subscriptionPlans.find((plan) => plan.id === checkoutPlanId)?.subscriptionFee ?? 0)}`}
                        </button>
                        <button
                          type="button"
                          className="btn-secondary"
                          onClick={() => {
                            setCheckoutPlanId(null)
                            setPendingPassId(null)
                            setPassError('')
                          }}
                        >
                          Choose another pass
                        </button>
                      </div>
                    )}
                    {!checkoutPlanId && subscriptionPlans.length > 0 && (
                      <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>Choose a pass to see its payment options.</p>
                    )}
                    {!pendingPassId && (
                        <button
                          type="button"
                          className="btn-secondary"
                          onClick={() => {
                            setCheckoutPlanId(null)
                            setPassCheckoutOpen(false)
                            setPassOfferOpen(false)
                            setPassError('')
                          }}
                        >
                          Maybe later
                        </button>
                    )}
                    <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                      {plansOffline
                        ? 'Offline demo only: no payment is processed, and this pass is saved only in this browser.'
                        : 'Demo checkout: this records the selected method and simulates payment; no real charge is made. Cash is not accepted for passes.'}
                    </p>
                  </>
                )}
                {passError && <p role="alert" className="text-sm text-red-400">{passError}</p>}
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4" style={{ borderColor: 'var(--border)' }}>
                <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>Continuing without a pass.</p>
                <button type="button" className="btn-secondary" onClick={() => {
                  setPassOfferOpen(true)
                  setPassCheckoutOpen(false)
                }}>View passes</button>
              </div>
            )}
          </div>
        )}

        {requestError && <p role="alert" className="text-sm text-red-400">{requestError}</p>}

        <button type="submit" className="btn-primary w-full" disabled={submitting || routeLoading || !pickup || !drop || !routeQuote}>
            {submitting
              ? 'Confirming ride…'
              : `Confirm ${vehicleSelected ?? 'ride'} · ${formatCurrency(appliedBookingPassQuote?.finalFare ?? selectedVehicle?.fare ?? 120)}`}
          </button>
      </form>

      <aside className={booking ? '' : 'space-y-4'}>
        {booking ? (
          <div className="card border-cyan-500/30">
            <div className={`mb-4 flex items-center gap-2 ${booking.status === 'CANCELLED' ? 'text-amber-300' : 'text-emerald-400'}`}>
              <FiCheck /><span className="font-semibold">{booking.status === 'CANCELLED' ? 'Ride cancelled' : 'Your ride is booked'}</span>
            </div>
            {booking.localDemo && (
              <p className="mb-4 rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-sm text-amber-300">
                Local demo ride: saved only in this browser; it is not synchronized with the ride service.
              </p>
            )}
            <RideSummary ride={booking} />
            {booking.status !== 'CANCELLED' && (
              <div className="mt-5 rounded-xl border p-4 text-center" style={{ borderColor: 'var(--border)', background: 'var(--bg-secondary)' }}>
                <p className="text-xs uppercase tracking-[0.2em]" style={{ color: 'var(--text-muted)' }}>Ride verification code</p>
                <p className="mt-1 text-3xl font-bold tracking-[0.3em] text-cyan-300">{booking.otp}</p>
                <p className="mt-2 text-xs" style={{ color: 'var(--text-secondary)' }}>Share this with your driver when you meet.</p>
              </div>
            )}

            {booking.status === 'CANCELLED' ? (
              <p className="mt-4 text-sm" style={{ color: 'var(--text-secondary)' }}>
                Cancellation reason: {booking.cancellationReason ?? cancelReason.trim()}
              </p>
            ) : findingDriver ? (
              <div className="mt-5 rounded-xl border border-cyan-500/30 bg-cyan-500/5 p-4 text-center">
                <div className="mx-auto mb-3 h-10 w-10 animate-spin rounded-full border-2 border-cyan-400 border-t-transparent" />
                <p className="text-lg font-semibold">Finding Driver</p>
                <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>Searching nearby verified drivers · ETA 2 mins</p>
              </div>
            ) : matchedDriver ? (
              <div className="mt-5 rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs uppercase tracking-[0.18em]" style={{ color: 'var(--text-muted)' }}>Driver assigned</p>
                    <p className="mt-2 text-lg font-semibold">{matchedDriver.name}</p>
                  </div>
                  <span className="badge badge-success">On the way</span>
                </div>
                <div className="mt-3 space-y-2 text-sm" style={{ color: 'var(--text-secondary)' }}>
                  <div>Phone: {matchedDriver.phone}</div>
                  <div>ETA: {matchedDriver.eta}</div>
                  <div>Rating: {matchedDriver.rating.toFixed(1)} ★ <span className="text-xs">(demo profile)</span></div>
                  {pickupMapLocation && (
                    <>
                      <div>
                        Estimated distance: {distanceBetweenPointsKm(
                          [pickupMapLocation.latitude, pickupMapLocation.longitude],
                          driverEstimateFor([pickupMapLocation.latitude, pickupMapLocation.longitude]),
                        ).toFixed(1)} km (straight-line)
                      </div>
                      <RideTrackingMap pickup={[pickupMapLocation.latitude, pickupMapLocation.longitude]} />
                    </>
                  )}
                  <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    Demo tracking estimate; live driver GPS and verified ratings are not yet provided by the driver service.
                  </p>
                </div>
              </div>
            ) : (
              <div className="mt-5 rounded-xl border p-4 text-sm" style={{ borderColor: 'var(--border)', background: 'var(--bg-secondary)' }}>
                <div className="flex items-center gap-2"><FiMapPin className="text-cyan-300" /><span>Driver matching is in progress.</span></div>
              </div>
            )}

            {booking.status !== 'CANCELLED' && (booking.status === 'REQUESTED' || booking.status === 'DRIVER_ASSIGNED') && (
              <div className="mt-5 space-y-3 border-t pt-4" style={{ borderColor: 'var(--border)' }}>
                <label className="block text-sm font-medium" htmlFor="current-ride-cancel-reason">
                  Cancel this ride? Tell us why.
                  <textarea
                    id="current-ride-cancel-reason"
                    className="input-field mt-2"
                    rows={3}
                    minLength={5}
                    maxLength={500}
                    value={cancelReason}
                    onChange={(event) => {
                      setCancelReason(event.target.value)
                      setCancelError('')
                    }}
                    placeholder="Enter a reason (at least 5 characters)"
                  />
                </label>
                <button
                  type="button"
                  className="btn-secondary"
                  disabled={cancellingRide || cancelReason.trim().length < 5}
                  onClick={() => void cancelCurrentRide()}
                >
                  {cancellingRide ? 'Cancelling…' : 'Cancel ride'}
                </button>
                {cancelError && <p role="alert" className="text-sm text-red-400">{cancelError}</p>}
              </div>
            )}

            <div className="mt-4 flex flex-wrap gap-3">
              <Link to="/dashboard/rides" className="btn-secondary">
                My rides <FiArrowRight />
              </Link>
              {booking.status === 'CANCELLED' && (
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => {
                    setBooking(null)
                    setCancelReason('')
                    setCancelError('')
                    setMatchedDriver(null)
                  }}
                >
                  Book another ride
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="card">
            <div className="mb-3 flex items-center gap-3">
              <div className="rounded-xl p-3 text-violet-300" style={{ background: 'rgba(124,58,237,0.13)' }}><FiMapPin /></div>
              <h3 className="font-semibold">Ride matching</h3>
            </div>
            <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
              Choose a pickup and destination to preview the route, compare vehicle fares and continue with a secure ride confirmation.
            </p>
          </div>
        )}
      </aside>
      {mapTarget && (
        <MapLocationPicker
          title={mapTarget === 'pickup' ? 'pickup location' : 'destination'}
          initialLocation={mapTarget === 'pickup' ? pickupMapLocation : destinationMapLocation}
          onClose={() => setMapTarget(null)}
          onSelect={handleMapLocation}
        />
      )}
    </div>
  )
}

function RidesPage({ rides, onRefresh }: { rides: Ride[]; onRefresh: () => Promise<void> }) {
  const [busyRideId, setBusyRideId] = useState<number | null>(null)
  const [actionError, setActionError] = useState('')
  const [cancelFormRideId, setCancelFormRideId] = useState<number | null>(null)
  const [cancelReasons, setCancelReasons] = useState<Record<number, string>>({})

  const runAction = async (rideId: number, action: () => Promise<unknown>, message: string): Promise<boolean> => {
    setBusyRideId(rideId)
    setActionError('')
    try {
      await action()
      toast.success(message)
      await onRefresh()
      return true
    } catch (error) {
      setActionError(getErrorMessage(error))
      return false
    } finally {
      setBusyRideId(null)
    }
  }

  const completedRides = rides.filter((ride) => ride.status === 'COMPLETED')

  return (
    <div className="space-y-4">
      <section className="card flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-lg font-semibold">Your ride history</h3>
          <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
            Every booking shows its pickup and destination below.
          </p>
        </div>
        <div className="flex gap-6 text-sm">
          <div>
            <p className="text-2xl font-bold text-cyan-300">{completedRides.length}</p>
            <p style={{ color: 'var(--text-secondary)' }}>Rides taken</p>
          </div>
          <div>
            <p className="text-2xl font-bold">{rides.length}</p>
            <p style={{ color: 'var(--text-secondary)' }}>Total bookings</p>
          </div>
        </div>
      </section>
      {actionError && <p role="alert" className="card text-sm text-red-400">{actionError}</p>}
      {!rides.length ? (
        <div className="card">
          <EmptyState title="No rides to show" description="Your requested and completed rides will appear here." action={<Link to="/dashboard/book" className="btn-primary">Book a ride <FiArrowRight /></Link>} />
        </div>
      ) : rides.slice().reverse().map((ride) => {
        const isBusy = busyRideId === ride.id
        const canCancel = ride.status === 'REQUESTED' || ride.status === 'DRIVER_ASSIGNED'
        const pickup = ride.pickupLatitude != null && ride.pickupLongitude != null
          ? [ride.pickupLatitude, ride.pickupLongitude] as [number, number]
          : null
        return (
          <article key={ride.id} className="card">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>Ride #{ride.id}</p>
                <h3 className="mt-2 text-lg font-semibold">{ride.pickupLocation} <span className="text-cyan-300">→</span> {ride.dropLocation}</h3>
                <p className="mt-2 text-sm" style={{ color: 'var(--text-secondary)' }}>Driver: {ride.driverId ?? 'Not assigned'} · Fare: {formatCurrency(ride.finalFare ?? ride.originalFare ?? 0)}</p>
              </div>
              <StatusBadge status={ride.status} />
            </div>

            {canCancel && (
              <div className="mt-5 flex flex-col gap-3 border-t pt-4 sm:flex-row" style={{ borderColor: 'var(--border)' }}>
                {cancelFormRideId === ride.id ? (
                  <div className="w-full space-y-3">
                    <label className="block text-sm font-medium" htmlFor={`cancel-reason-${ride.id}`}>Why are you cancelling?</label>
                    <textarea
                      id={`cancel-reason-${ride.id}`}
                      className="input-field"
                      rows={3}
                      maxLength={500}
                      minLength={5}
                      required
                      value={cancelReasons[ride.id] ?? ''}
                      onChange={(event) => setCancelReasons((current) => ({ ...current, [ride.id]: event.target.value }))}
                      placeholder="Enter a reason (at least 5 characters)"
                    />
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        className="btn-primary"
                        disabled={isBusy || (cancelReasons[ride.id] ?? '').trim().length < 5}
                        onClick={() => void runAction(
                          ride.id,
                          () => ride.localDemo
                            ? Promise.resolve(saveLocalDemoRide(ride.username, {
                              ...ride,
                              status: 'CANCELLED',
                              cancellationReason: (cancelReasons[ride.id] ?? '').trim(),
                            }))
                            : rideService.cancelRide(ride.id, ride.username, (cancelReasons[ride.id] ?? '').trim()),
                          'Ride cancelled.',
                        ).then((succeeded) => {
                          if (succeeded) setCancelFormRideId(null)
                        })}
                      >
                        {isBusy ? 'Cancelling…' : 'Confirm cancellation'}
                      </button>
                      <button type="button" className="btn-secondary" disabled={isBusy} onClick={() => setCancelFormRideId(null)}>Keep ride</button>
                    </div>
                  </div>
                ) : (
                  <button type="button" className="btn-secondary" disabled={isBusy} onClick={() => setCancelFormRideId(ride.id)}>
                    Cancel ride
                  </button>
                )}
              </div>
            )}

            {(ride.status === 'REQUESTED' || ride.status === 'DRIVER_ASSIGNED') && pickup && (
              <div className="mt-4">
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span className="font-medium">Driver: Ravi Kumar · 4.8 ★ <span className="text-xs" style={{ color: 'var(--text-muted)' }}>(demo)</span></span>
                  <span style={{ color: 'var(--text-secondary)' }}>
                    About {distanceBetweenPointsKm(pickup, driverEstimateFor(pickup)).toFixed(1)} km away
                  </span>
                </div>
                <RideTrackingMap pickup={pickup} />
                <p className="mt-2 text-xs" style={{ color: 'var(--text-muted)' }}>
                  Estimated demo marker, not live GPS. The driver service does not yet publish location or rating data.
                </p>
              </div>
            )}

            {ride.status === 'COMPLETED' && (
              <div className="mt-5 border-t pt-4 text-sm" style={{ borderColor: 'var(--border)', color: 'var(--text-secondary)' }}>
                Completed · <Link to="/dashboard/payments" className="font-semibold text-cyan-300">View or pay fare</Link>
              </div>
            )}
            {ride.status === 'CANCELLED' && ride.cancellationReason && (
              <p className="mt-4 border-t pt-3 text-sm" style={{ borderColor: 'var(--border)', color: 'var(--text-secondary)' }}>
                Cancellation reason: {ride.cancellationReason}
              </p>
            )}
          </article>
        )
      })}
    </div>
  )
}

function DriverDashboardPage({ onRefresh }: { onRefresh: () => Promise<void> }) {
  return (
    <div className="space-y-6">
      <section className="card">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-lg font-semibold">Verification status</h3>
            <p className="mt-2 text-sm" style={{ color: 'var(--text-secondary)' }}>
              Verification status is not available from the current driver API. Registration below can create a basic driver profile only.
            </p>
          </div>
          <span className="badge badge-warning">Not provided by API</span>
        </div>
      </section>

      <DriverRegistrationPortal onRegistered={onRefresh} />

      <section className="card">
        <h3 className="text-lg font-semibold">Assigned rides</h3>
        <p className="mt-2 text-sm" style={{ color: 'var(--text-secondary)' }}>
          The current ride API does not associate a signed-in driver account with a driver profile or provide a driver-specific ride feed. Assigned rides cannot be shown reliably yet.
        </p>
      </section>
    </div>
  )
}

function PaymentsPage({ payments, rides, onRefresh }: { payments: Payment[]; rides: Ride[]; onRefresh: () => Promise<void> }) {
  const { user } = useAuth()
  const [methods, setMethods] = useState<Record<number, string>>({})
  const [passCodes, setPassCodes] = useState<Record<number, string>>({})
  const [passQuotes, setPassQuotes] = useState<Record<number, PassQuote>>({})
  const [validatingRideId, setValidatingRideId] = useState<number | null>(null)
  const [busyRideId, setBusyRideId] = useState<number | null>(null)
  const [actionError, setActionError] = useState('')
  const successfulRideIds = new Set(payments.filter((payment) => payment.status === 'SUCCESS').map((payment) => payment.rideId))
  const payableRides = rides.filter((ride) => ride.status === 'COMPLETED' && !successfulRideIds.has(ride.id))

  const applyPass = async (ride: Ride) => {
    const passCode = (passCodes[ride.id] ?? ride.passCode ?? '').trim()
    if (!passCode) {
      setActionError('Enter your pass ID first.')
      return
    }

    setValidatingRideId(ride.id)
    setActionError('')
    try {
      const quote = await subscriptionService.validatePass(
        user?.username ?? '',
        passCode,
        ride.id,
        ride.originalFare ?? ride.finalFare ?? 0,
      )
      setPassQuotes((current) => ({ ...current, [ride.id]: quote }))
      toast.success(`${quote.discountPercentage}% pass discount applied to the fare preview.`)
    } catch (error) {
      try {
        const localPass = findLocalDemoPass(user?.username ?? '', passCode)
        if (!localPass) throw error
        const quote = quoteLocalDemoPass(localPass, ride)
        setPassQuotes((current) => ({ ...current, [ride.id]: quote }))
        toast.success(`${quote.discountPercentage}% local demo pass discount applied to the fare preview.`)
      } catch (fallbackError) {
        setPassQuotes((current) => {
          const next = { ...current }
          delete next[ride.id]
          return next
        })
        setActionError(getErrorMessage(fallbackError))
      }
    } finally {
      setValidatingRideId(null)
    }
  }

  const pay = async (ride: Ride) => {
    setBusyRideId(ride.id)
    setActionError('')
    try {
      const passCode = (passCodes[ride.id] ?? ride.passCode ?? '').trim()
      const localPass = passCode
        ? findLocalDemoPass(user?.username ?? '', passCode)
        : undefined
      const localQuote = localPass ? quoteLocalDemoPass(localPass, ride) : undefined
      const rideToPay = passCode && !localPass
        ? await rideService.applyPass(ride.id, user?.username ?? '', passCode)
        : ride
      const amountDue = localQuote?.finalFare ?? rideToPay.finalFare ?? rideToPay.originalFare ?? 0
      await paymentService.processPayment({
        rideId: rideToPay.id,
        username: user?.username ?? '',
        amount: amountDue,
        paymentMethod: methods[ride.id] ?? 'UPI',
        status: 'SUCCESS',
      })
      if (localPass && passCode) {
        redeemLocalDemoPass(user?.username ?? '', passCode, ride)
      }
      toast.success('Payment recorded successfully.')
      await onRefresh()
    } catch (error) {
      setActionError(getErrorMessage(error))
    } finally {
      setBusyRideId(null)
    }
  }

  return (
    <div className="space-y-6">
      {actionError && <p role="alert" className="card text-sm text-red-400">{actionError}</p>}
      {payableRides.length > 0 && (
        <section className="card">
          <h3 className="mb-4 text-lg font-semibold">Complete a payment</h3>
          <div className="space-y-3">
            {payableRides.map((ride) => (
              <div key={ride.id} className="rounded-xl border p-4" style={{ borderColor: 'var(--border)' }}>
                <p className="font-medium">Ride #{ride.id} · {ride.pickupLocation} → {ride.dropLocation}</p>
                <div className="mt-3 flex flex-wrap items-end gap-3">
                  <label className="min-w-52 flex-1 text-sm">
                    <span className="mb-2 block font-medium">Pass ID (optional)</span>
                    <input
                      className="input-field"
                      value={passCodes[ride.id] ?? ride.passCode ?? ''}
                      onChange={(event) => {
                        const value = event.target.value
                        setPassCodes((current) => ({ ...current, [ride.id]: value }))
                        setPassQuotes((current) => {
                          const next = { ...current }
                          delete next[ride.id]
                          return next
                        })
                      }}
                      placeholder="e.g. UG-AB12CD34EF56"
                    />
                  </label>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => void applyPass(ride)}
                    disabled={validatingRideId === ride.id || busyRideId === ride.id}
                  >
                    {validatingRideId === ride.id ? 'Checking…' : 'Apply pass'}
                  </button>
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="text-sm">
                    {passQuotes[ride.id] ? (
                      <>
                        <p style={{ color: 'var(--text-secondary)' }}>
                          Fare {formatCurrency(passQuotes[ride.id].originalFare)} − {formatCurrency(passQuotes[ride.id].discountAmount)} ({passQuotes[ride.id].discountPercentage}%)
                        </p>
                        <p className="mt-1 font-semibold text-emerald-300">Due {formatCurrency(passQuotes[ride.id].finalFare)}</p>
                      </>
                    ) : (
                      <p style={{ color: 'var(--text-secondary)' }}>
                        Fare due: {formatCurrency(ride.finalFare ?? ride.originalFare ?? 0)}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <label className="sr-only" htmlFor={`method-${ride.id}`}>Payment method</label>
                    <select id={`method-${ride.id}`} className="input-field w-auto min-w-32" value={methods[ride.id] ?? 'UPI'} onChange={(event) => setMethods((current) => ({ ...current, [ride.id]: event.target.value }))}>
                      <option>UPI</option><option>Card</option><option>Cash</option><option>Wallet</option>
                    </select>
                    <button type="button" className="btn-primary" onClick={() => void pay(ride)} disabled={busyRideId === ride.id}>
                      {busyRideId === ride.id ? 'Recording…' : 'Record demo payment'}
                    </button>
                  </div>
                </div>
                <p className="mt-2 text-xs" style={{ color: 'var(--text-muted)' }}>
                  Applying a pass previews the reduced fare. Its ride is consumed when payment is recorded.
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="card">
        <h3 className="mb-4 text-lg font-semibold">Transaction history</h3>
        {payments.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-sm">
              <thead><tr className="border-b text-xs uppercase tracking-wider" style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}><th className="py-3 pr-4">Payment</th><th className="py-3 pr-4">Ride</th><th className="py-3 pr-4">Method</th><th className="py-3 pr-4">Amount</th><th className="py-3">Status</th></tr></thead>
              <tbody>{payments.slice().reverse().map((payment) => <tr key={payment.id} className="border-b last:border-0" style={{ borderColor: 'var(--border)' }}><td className="py-4 pr-4">#{payment.id}</td><td className="py-4 pr-4">#{payment.rideId}</td><td className="py-4 pr-4">{payment.paymentMethod}</td><td className="py-4 pr-4 font-medium">{formatCurrency(payment.amount)}</td><td className="py-4"><StatusBadge status={payment.status} /></td></tr>)}</tbody>
            </table>
          </div>
        ) : (
          <EmptyState title="No transactions yet" description="Ride payments will be listed here once you pay for a completed trip." icon={<FiCreditCard />} />
        )}
      </section>
    </div>
  )
}

function SubscriptionsPage({ plans, plansLocalOnly, subscriptions, onRefresh }: { plans: SubscriptionPlan[]; plansLocalOnly: boolean; subscriptions: UserSubscription[]; onRefresh: () => Promise<void> }) {
  const { user } = useAuth()
  const [selectedPlanId, setSelectedPlanId] = useState<number | null>(null)
  const [busyPlanId, setBusyPlanId] = useState<number | null>(null)
  const [busySubscriptionId, setBusySubscriptionId] = useState<number | null>(null)
  const [pendingSubscriptionId, setPendingSubscriptionId] = useState<number | null>(null)
  const [purchasedPassCode, setPurchasedPassCode] = useState('')
  const [localPassCodes, setLocalPassCodes] = useState<string[]>(() => {
    if (!user?.username) return []
    try {
      return getLocalDemoPasses(user.username).map((pass) => pass.passCode)
    } catch (error) {
      console.error('Could not restore local demo passes.', error)
      return []
    }
  })
  const [actionError, setActionError] = useState('')
  const [paymentMethod, setPaymentMethod] = useState<(typeof passPaymentMethods)[number]['value']>('UPI')

  const purchase = async () => {
    if (selectedPlanId === null) return
    setBusyPlanId(selectedPlanId)
    setActionError('')
    try {
      if (plansLocalOnly) {
        const selectedPlan = plans.find((plan) => plan.id === selectedPlanId)
        if (!selectedPlan) throw new Error('Choose an available pass.')
        const pass = createLocalDemoPass(user?.username ?? '', selectedPlan)
        setPurchasedPassCode(pass.passCode)
        setLocalPassCodes((current) => [...current, pass.passCode])
        setPendingSubscriptionId(null)
        setSelectedPlanId(null)
        toast.success('Local demo pass created. Save the Pass ID shown below.')
        return
      }

      let subscriptionId = pendingSubscriptionId
      if (subscriptionId === null) {
        const pending = await subscriptionService.purchaseSubscription(user?.username ?? '', selectedPlanId)
        subscriptionId = pending.id
        setPendingSubscriptionId(subscriptionId)
      }
      const activatedPass = await subscriptionService.simulatePayment(subscriptionId, paymentMethod)
      if (!activatedPass.passCode) {
        throw new Error('Payment completed, but the service did not return a pass ID.')
      }
      setPurchasedPassCode(activatedPass.passCode)
      setPendingSubscriptionId(null)
      setSelectedPlanId(null)
      toast.success('Pass activated. Save your unique Pass ID.')
      await onRefresh()
    } catch (error) {
      setActionError(getErrorMessage(error))
    } finally {
      setBusyPlanId(null)
    }
  }

  const activatePending = async (subscriptionId: number) => {
    setBusySubscriptionId(subscriptionId)
    setActionError('')
    try {
      const activatedPass = await subscriptionService.simulatePayment(subscriptionId, paymentMethod)
      if (activatedPass.passCode) setPurchasedPassCode(activatedPass.passCode)
      toast.success('Pass activated. Save your unique Pass ID.')
      await onRefresh()
    } catch (error) {
      setActionError(getErrorMessage(error))
    } finally {
      setBusySubscriptionId(null)
    }
  }

  return (
    <div className="space-y-7">
      {actionError && <p role="alert" className="card text-sm text-red-400">{actionError}</p>}
      <section className="card flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <p className="max-w-xl text-xs" style={{ color: 'var(--text-muted)' }}>
          {plansLocalOnly
            ? 'Subscription service is offline. You can create a browser-only demo pass; no payment is processed and it will not sync to the backend.'
            : 'Select a pass to view payment options. Demo checkout simulates payment; no real charge is made. Passes accept UPI, Card, or Wallet, not cash.'}
        </p>
      </section>
      <div className="grid gap-4 lg:grid-cols-3">
        {plans.map((plan, index) => (
          <article key={plan.id} className="card flex flex-col">
            <PassIllustration name={plan.planName} index={index} />
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-xl font-bold">{plan.planName}</h3><FiStar className="text-violet-300" />
            </div>
            <p className="text-3xl font-bold text-cyan-300">{formatCurrency(plan.subscriptionFee)}<span className="text-sm font-medium text-slate-400"> / plan</span></p>
            <ul className="my-6 flex-1 space-y-3 text-sm" style={{ color: 'var(--text-secondary)' }}>
              <li className="flex items-center gap-2"><FiCheck className="text-emerald-400" /> {plan.discountPercentage}% off eligible rides</li>
              <li className="flex items-center gap-2"><FiCheck className="text-emerald-400" /> {plan.maxRides} rides included</li>
              <li className="flex items-center gap-2"><FiCheck className="text-emerald-400" /> Valid for {plan.validityDays} days</li>
            </ul>
            <button
              type="button"
              className={selectedPlanId === plan.id ? 'btn-primary w-full' : 'btn-secondary w-full'}
              aria-pressed={selectedPlanId === plan.id}
              onClick={() => {
                setSelectedPlanId(plan.id)
                setPendingSubscriptionId(null)
                setActionError('')
              }}
            >
              {selectedPlanId === plan.id ? 'Pass selected' : 'Select this pass'}
            </button>
          </article>
        ))}
        {!plans.length && <div className="card lg:col-span-3"><EmptyState title="Plans are unavailable" description="No active plans were returned by the subscription service." /></div>}
      </div>

      {selectedPlanId !== null && (
        <section className="card flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <label className="min-w-48 text-sm">
            <span className="mb-2 block font-medium">Payment method</span>
            <select className="input-field" value={paymentMethod} onChange={(event) => setPaymentMethod(event.target.value as typeof paymentMethod)}>
              {passPaymentMethods.map((method) => <option key={method.value} value={method.value}>{method.label}</option>)}
            </select>
          </label>
          <button type="button" className="btn-primary" disabled={busyPlanId === selectedPlanId} onClick={() => void purchase()}>
            {busyPlanId === selectedPlanId
              ? 'Processing…'
              : pendingSubscriptionId
                ? 'Retry pass payment'
                : `${plansLocalOnly ? 'Create local demo pass' : 'Pay'} ${formatCurrency(plans.find((plan) => plan.id === selectedPlanId)?.subscriptionFee ?? 0)}`}
          </button>
        </section>
      )}
      {purchasedPassCode && (
        <section role="status" className="card border-emerald-500/30 text-emerald-300">
          {plansLocalOnly
            ? 'Local demo pass created (no payment processed). Save its Pass ID: '
            : 'Pass activated. Save your Pass ID '}
          <strong className="select-all">{purchasedPassCode}</strong>.
          {plansLocalOnly
            ? ' This browser-only pass is not redeemable by the backend.'
            : ' Enter it under Payments after a ride is completed to apply the discount.'}
        </section>
      )}
      {localPassCodes.length > 0 && (
        <section className="card">
          <h3 className="mb-3 text-lg font-semibold">Saved local demo Pass IDs</h3>
          <ul className="space-y-2 text-sm text-emerald-300">
            {localPassCodes.map((passCode) => <li key={passCode} className="select-all">{passCode}</li>)}
          </ul>
        </section>
      )}

      <section className="card">
        <h3 className="mb-4 text-lg font-semibold">Your plans</h3>
        {subscriptions.length ? (
          <div className="space-y-3">
            {subscriptions.slice().reverse().map((subscription) => (
              <div key={subscription.id} className="flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between" style={{ borderColor: 'var(--border)' }}>
                <div>
                  <div className="flex flex-wrap items-center gap-2"><span className="font-semibold">{subscription.plan?.planName ?? 'Subscription'}</span><StatusBadge status={subscription.subscriptionStatus} /><StatusBadge status={subscription.paymentStatus} /></div>
                  <p className="mt-2 text-sm" style={{ color: 'var(--text-secondary)' }}>
                    {subscription.remainingRides} rides remaining · {subscription.discountPercentage}% discount · expires {formatDate(subscription.expiryDate)}
                    {subscription.paymentMethod && ` · paid with ${subscription.paymentMethod}`}
                  </p>
                  {subscription.passCode && (
                    <p className="mt-2 text-sm font-semibold text-emerald-300">
                      Pass ID: <span className="select-all">{subscription.passCode}</span>
                    </p>
                  )}
                </div>
                {subscription.subscriptionStatus === 'PENDING' && subscription.paymentStatus === 'PENDING' && (
                  <button type="button" className="btn-secondary" disabled={busySubscriptionId === subscription.id} onClick={() => void activatePending(subscription.id)}>
                    {busySubscriptionId === subscription.id ? 'Activating…' : 'Complete demo payment'}
                  </button>
                )}
              </div>
            ))}
          </div>
        ) : (
          <EmptyState title="No active plans yet" description="Choose a plan above to add discounted rides to your account." icon={<FiStar />} />
        )}
      </section>
    </div>
  )
}

function ProfilePage() {
  const { user, logout } = useAuth()

  return (
    <section className="card max-w-2xl">
      <div className="mb-6 flex items-center gap-4">
        <div className="flex h-14 w-14 items-center justify-center rounded-full text-xl font-bold text-slate-950" style={{ background: 'linear-gradient(135deg, #00d4ff, #7c3aed)' }}>
          {user?.username?.[0]?.toUpperCase() ?? '?'}
        </div>
        <div><h3 className="text-xl font-semibold">{user?.username}</h3><p className="text-sm" style={{ color: 'var(--text-secondary)' }}>UrbanGlide account</p></div>
      </div>
      <dl className="divide-y" style={{ borderColor: 'var(--border)' }}>
        <div className="flex justify-between gap-4 py-4"><dt style={{ color: 'var(--text-secondary)' }}>Username</dt><dd className="font-medium">{user?.username}</dd></div>
        <div className="flex justify-between gap-4 py-4"><dt style={{ color: 'var(--text-secondary)' }}>Account role</dt><dd className="font-medium">{user?.role}</dd></div>
        <div className="flex justify-between gap-4 py-4"><dt style={{ color: 'var(--text-secondary)' }}>User ID</dt><dd className="font-medium">{user?.id ?? '—'}</dd></div>
      </dl>
      <p className="mt-2 text-xs" style={{ color: 'var(--text-muted)' }}>Your password is never displayed or stored in this profile.</p>
      <button type="button" className="btn-secondary mt-6" onClick={logout}>Sign out</button>
    </section>
  )
}

export default Dashboard
