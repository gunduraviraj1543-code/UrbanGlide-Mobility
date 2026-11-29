import { useEffect, useMemo, useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import L from 'leaflet'
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet'
import { FiCrosshair, FiMapPin, FiSearch, FiX } from 'react-icons/fi'

export interface LocationResult {
  label: string
  latitude: number
  longitude: number
}

interface LocationFieldProps {
  id: string
  label: string
  value: string
  placeholder: string
  onChange: (value: string) => void
  onSelect: (location: LocationResult) => void
  onSelectMap: () => void
}

interface MapLocationPickerProps {
  title: string
  initialLocation: LocationResult | null
  onClose: () => void
  onSelect: (location: LocationResult) => void
}

interface PhotonFeature {
  geometry?: { coordinates?: [number, number] }
  properties?: {
    name?: string
    street?: string
    housenumber?: string
    district?: string
    city_district?: string
    locality?: string
    suburb?: string
    neighbourhood?: string
    city?: string
    county?: string
    state?: string
    country?: string
    postcode?: string
  }
}

interface PhotonResponse {
  features?: PhotonFeature[]
}

interface KnownLocation extends LocationResult {
  aliases: string[]
  searchQueries?: string[]
}

const knownLocations: KnownLocation[] = [
  { label: 'Vijayawada, Andhra Pradesh, India', latitude: 16.5062, longitude: 80.6480, aliases: ['vijayawada', 'vij'] },
  { label: 'Vijayanagaram (Vizianagaram), Andhra Pradesh, India', latitude: 18.1067, longitude: 83.3956, aliases: ['vijayanagaram', 'vizianagaram', 'vij'] },
  { label: 'Vijayapura, Karnataka, India', latitude: 16.8302, longitude: 75.7100, aliases: ['vijayapura', 'bijapur', 'vij'] },
  { label: 'Vijay Nagar, Indore, Madhya Pradesh, India', latitude: 22.7533, longitude: 75.8937, aliases: ['vijay nagar', 'vij'] },
  { label: 'Visakhapatnam, Andhra Pradesh, India', latitude: 17.6868, longitude: 83.2185, aliases: ['visakhapatnam', 'vizag'] },
  { label: 'Hyderabad, Telangana, India', latitude: 17.3850, longitude: 78.4867, aliases: ['hyderabad'] },
  { label: 'Bengaluru, Karnataka, India', latitude: 12.9716, longitude: 77.5946, aliases: ['bengaluru', 'bangalore'] },
  { label: 'MG Road, Bengaluru, Karnataka, India', latitude: 12.9756, longitude: 77.6066, aliases: ['mg road'] },
  { label: 'Indiranagar, Bengaluru, Karnataka, India', latitude: 12.9784, longitude: 77.6408, aliases: ['indiranagar'] },
  { label: 'Koramangala, Bengaluru, Karnataka, India', latitude: 12.9352, longitude: 77.6245, aliases: ['koramangala'] },
  { label: 'Whitefield, Bengaluru, Karnataka, India', latitude: 12.9698, longitude: 77.7500, aliases: ['whitefield'] },
  { label: 'Vijayanagar, Bengaluru, Karnataka, India', latitude: 12.9719, longitude: 77.5347, aliases: ['vijayanagar', 'vij'] },
  {
    label: 'Koneru Lakshmaiah Education Foundation (KL University), Vaddeswaram, Andhra Pradesh, India',
    latitude: 16.4422073,
    longitude: 80.6253234,
    aliases: ['kl university', 'klu', 'koneru lakshmaiah education foundation'],
    searchQueries: ['KL University Vijayawada', 'Road to KL University'],
  },
]

const mapPinIcon = L.divIcon({
  className: 'urbanglide-map-pin',
  html: '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="50" viewBox="0 0 40 50" aria-hidden="true"><path d="M20 48S3 29 3 18a17 17 0 1 1 34 0c0 11-17 30-17 30Z" fill="#06b6d4" stroke="#fff" stroke-width="3"/><circle cx="20" cy="18" r="6" fill="#fff"/></svg>',
  iconSize: [40, 50],
  iconAnchor: [20, 48],
})

function locationLabel(properties: PhotonFeature['properties']): string {
  if (!properties) return ''
  const street = [properties.housenumber, properties.street].filter(Boolean).join(' ')
  return [
    properties.name,
    street && street !== properties.name ? street : '',
    properties.neighbourhood,
    properties.suburb,
    properties.locality,
    properties.city_district,
    properties.district,
    properties.city,
    properties.county,
    properties.state,
    properties.country,
  ]
    .filter((part, index, parts): part is string => Boolean(part) && parts.indexOf(part) === index)
    .join(', ')
}

function queryWords(value: string): string[] {
  return value.toLocaleLowerCase().split(/[\s,./-]+/).filter(Boolean)
}

function matchesQuery(candidate: string, query: string): boolean {
  const normalizedCandidate = candidate.toLocaleLowerCase()
  const normalizedQuery = query.toLocaleLowerCase().trim()
  if (normalizedCandidate.includes(normalizedQuery)) return true

  const candidateWords = queryWords(candidate)
  return queryWords(query).every((word) => candidateWords.some((candidateWord) => candidateWord.startsWith(word)))
}

const genericSearchWords = new Set(['the', 'and', 'of', 'university', 'college', 'school', 'hospital', 'road', 'street', 'india'])

function locationRelevance(location: LocationResult, query: string): number {
  const words = queryWords(query)
  const significantWords = words.filter((word) => !genericSearchWords.has(word))
  const terms = significantWords.length ? significantWords : words
  const labelWords = queryWords(location.label)
  return terms.filter((word) => labelWords.some((labelWord) => labelWord.startsWith(word))).length
}

function locationsFromPhoton(data: PhotonResponse): LocationResult[] {
  return (data.features ?? []).flatMap((feature) => {
    const coordinates = feature.geometry?.coordinates
    const label = locationLabel(feature.properties)
    const country = feature.properties?.country?.toLocaleLowerCase()
    const latitude = coordinates?.[1]
    const longitude = coordinates?.[0]
    if (
      !coordinates ||
      !label ||
      typeof latitude !== 'number' ||
      typeof longitude !== 'number' ||
      !Number.isFinite(longitude) ||
      !Number.isFinite(latitude)
    ) return []
    const insideIndia = latitude !== undefined && longitude !== undefined
      && latitude >= 6 && latitude <= 38 && longitude >= 68 && longitude <= 98
    if ((country && !country.includes('india')) || (!country && !insideIndia)) return []
    return [{ label, latitude, longitude }]
  })
}

async function searchPhoton(query: string, signal: AbortSignal): Promise<LocationResult[]> {
  const searchParams = new URLSearchParams({
    q: query,
    limit: '20',
    lang: 'en',
  })
  const response = await fetch(`https://photon.komoot.io/api/?${searchParams.toString()}`, { signal })
  if (!response.ok) throw new Error(`Location search failed (${response.status}).`)
  return locationsFromPhoton(await response.json() as PhotonResponse)
}

function LocationOption({ location, onClick }: { location: LocationResult; onClick: () => void }) {
  return (
    <button
      type="button"
      role="option"
      aria-selected="false"
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
      className="flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-cyan-400/10"
    >
      <FiMapPin className="mt-0.5 shrink-0 text-cyan-300" />
      <span className="min-w-0">
        <span className="block text-sm font-medium">{location.label.split(',')[0]}</span>
        <span className="mt-0.5 block text-xs" style={{ color: 'var(--text-secondary)' }}>
          {location.label.split(',').slice(1).join(',').trim()}
        </span>
      </span>
    </button>
  )
}

export function LocationField({ id, label, value, placeholder, onChange, onSelect, onSelectMap }: LocationFieldProps) {
  const [focused, setFocused] = useState(false)
  const [remoteLocations, setRemoteLocations] = useState<LocationResult[]>([])
  const [searching, setSearching] = useState(false)
  const [searchError, setSearchError] = useState('')
  const wrapperRef = useRef<HTMLDivElement>(null)

  const query = value.trim().toLocaleLowerCase()
  const localLocations = useMemo(() => {
    if (query.length < 2) return []
    return knownLocations
      .filter((location) => [location.label, ...location.aliases]
        .some((candidate) => matchesQuery(candidate, query)))
      .slice(0, 5)
  }, [query])

  useEffect(() => {
    if (query.length < 2) return

    const controller = new AbortController()
    const timeout = window.setTimeout(async () => {
      try {
        const expansions = knownLocations
          .filter((location) => location.searchQueries && location.aliases.some((alias) => matchesQuery(alias, value.trim())))
          .flatMap((location) => location.searchQueries ?? [])
        const searches = await Promise.all(
          [...new Set([value.trim(), ...expansions])]
            .map((searchTerm) => searchPhoton(searchTerm, controller.signal)),
        )
        let locations = searches.flat()
          .filter((location) => locationRelevance(location, value.trim()) > 0)
        if (!locations.length) {
          const fallbackTerms = [...new Set(queryWords(value)
            .filter((word) => word.length >= 3 && !genericSearchWords.has(word)))]
          const fallbackSearches = await Promise.all(
            fallbackTerms.map((term) => searchPhoton(term, controller.signal)),
          )
          locations = fallbackSearches.flat()
            .filter((location) => locationRelevance(location, value.trim()) > 0)
        }
        locations = locations.filter((location) => !localLocations.some((local) => {
            const latitudeDifference = local.latitude - location.latitude
            const longitudeDifference = local.longitude - location.longitude
            return (latitudeDifference ** 2 + longitudeDifference ** 2) < 0.000002
          }))
        const uniqueLocations = new Map<string, LocationResult>()
        for (const location of locations) uniqueLocations.set(location.label.toLocaleLowerCase(), location)
        setRemoteLocations([...uniqueLocations.values()].sort((first, second) => {
          const relevanceDifference = locationRelevance(second, value.trim()) - locationRelevance(first, value.trim())
          if (relevanceDifference) return relevanceDifference
          const firstExact = first.label.toLocaleLowerCase().includes(value.trim().toLocaleLowerCase())
          const secondExact = second.label.toLocaleLowerCase().includes(value.trim().toLocaleLowerCase())
          return Number(secondExact) - Number(firstExact)
        }))
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return
        setSearchError('Online suggestions are unavailable. Try a place name or select the point on the map.')
      } finally {
        if (!controller.signal.aborted) setSearching(false)
      }
    }, 650)

    return () => {
      window.clearTimeout(timeout)
      controller.abort()
    }
  }, [localLocations, query, value])

  useEffect(() => {
    const dismiss = (event: MouseEvent) => {
      if (!wrapperRef.current?.contains(event.target as Node)) setFocused(false)
    }
    document.addEventListener('mousedown', dismiss)
    return () => document.removeEventListener('mousedown', dismiss)
  }, [])

  const remoteOnlyLocations = remoteLocations.filter((remote) =>
    !localLocations.some((local) => local.label.toLocaleLowerCase() === remote.label.toLocaleLowerCase()))
  const options = [...localLocations, ...remoteOnlyLocations].slice(0, 12)
  const showSuggestions = focused && query.length >= 2

  return (
    <div ref={wrapperRef} className="relative">
      <label htmlFor={id} className="mb-2 block text-sm font-medium">{label}</label>
      <div className="relative">
        <FiSearch className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          id={id}
          className="input-field pl-10 pr-12"
          value={value}
          onChange={(event: ChangeEvent<HTMLInputElement>) => {
            const nextValue = event.target.value
            setSearching(nextValue.trim().length >= 2)
            setRemoteLocations([])
            setSearchError('')
            onChange(nextValue)
          }}
          onFocus={() => setFocused(true)}
          placeholder={placeholder}
          required
          maxLength={160}
          autoComplete="off"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={showSuggestions}
          aria-controls={`${id}-suggestions`}
        />
        <button
          type="button"
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-2 text-cyan-300 transition-colors hover:bg-cyan-400/10"
          onClick={onSelectMap}
          aria-label={`Select ${label.toLowerCase()} on map`}
          title="Select on map"
        >
          <FiMapPin />
        </button>
      </div>
      <button type="button" className="mt-2 text-xs font-medium text-cyan-300 hover:text-cyan-200" onClick={onSelectMap}>
        Select {label.toLowerCase()} on map
      </button>
      {showSuggestions && (
        <div
          id={`${id}-suggestions`}
          role="listbox"
          className="absolute z-[1000] mt-2 max-h-72 w-full overflow-y-auto rounded-xl border shadow-2xl"
          style={{ borderColor: 'var(--border)', background: 'var(--bg-card)' }}
        >
          {options.map((location) => (
            <LocationOption key={location.label} location={location} onClick={() => {
              onChange(location.label)
              onSelect(location)
              setSearching(false)
              setRemoteLocations([])
              setSearchError('')
              setFocused(false)
            }} />
          ))}
          {searching && (
            <p className="px-4 py-3 text-xs" style={{ color: 'var(--text-secondary)' }}>Searching places…</p>
          )}
          {!searching && !options.length && !searchError && (
            <p className="px-4 py-3 text-xs" style={{ color: 'var(--text-secondary)' }}>No matches yet. Keep typing or choose a point on the map.</p>
          )}
          {searchError && (
            <p role="status" className="px-4 py-3 text-xs text-amber-300">{searchError}</p>
          )}
          <p className="border-t px-4 py-2 text-[10px]" style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}>
            © OpenStreetMap contributors · Search by Photon
          </p>
        </div>
      )}
    </div>
  )
}

function MapClickMarker({ position, onChange }: { position: [number, number]; onChange: (position: [number, number]) => void }) {
  const markerRef = useRef<L.Marker | null>(null)
  useMapEvents({
    click(event) {
      onChange([event.latlng.lat, event.latlng.lng])
    },
  })

  return (
    <Marker
      position={position}
      icon={mapPinIcon}
      draggable
      ref={markerRef}
      eventHandlers={{
        dragend: () => {
          const marker = markerRef.current
          if (marker) onChange([marker.getLatLng().lat, marker.getLatLng().lng])
        },
      }}
    />
  )
}

function CurrentLocationControl({
  onLocate,
  onError,
}: {
  onLocate: (position: [number, number]) => void
  onError: (message: string) => void
}) {
  const map = useMap()
  const [locating, setLocating] = useState(false)

  const locate = () => {
    if (!navigator.geolocation) {
      onError('Your browser does not support current location.')
      return
    }

    setLocating(true)
    onError('')
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const nextPosition: [number, number] = [coords.latitude, coords.longitude]
        onLocate(nextPosition)
        map.flyTo(nextPosition, 17, { duration: 0.7 })
        setLocating(false)
      },
      (locationError) => {
        onError(locationError.code === locationError.PERMISSION_DENIED
          ? 'Allow location access in your browser to use your current location.'
          : 'Could not get your current location. Check your device location settings and try again.')
        setLocating(false)
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    )
  }

  return (
    <div className="absolute right-3 top-3 z-[1000]">
      <button
        type="button"
        className="flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium shadow-lg"
        style={{ borderColor: 'var(--border)', background: 'var(--bg-card)', color: 'var(--text-primary)' }}
        onClick={(event) => {
          event.stopPropagation()
          locate()
        }}
        aria-label="Use my current location"
        disabled={locating}
      >
        <FiCrosshair className="text-cyan-300" />
        {locating ? 'Locating…' : 'Use my location'}
      </button>
    </div>
  )
}

export function MapLocationPicker({ title, initialLocation, onClose, onSelect }: MapLocationPickerProps) {
  const [position, setPosition] = useState<[number, number]>(
    initialLocation
      ? [initialLocation.latitude, initialLocation.longitude]
      : [17.385, 78.4867],
  )
  const [resolving, setResolving] = useState(false)
  const [error, setError] = useState('')
  const [pendingCoordinates, setPendingCoordinates] = useState<LocationResult | null>(null)

  const resolvePosition = async () => {
    setResolving(true)
    setError('')
    setPendingCoordinates(null)
    const [latitude, longitude] = position
    try {
      const params = new URLSearchParams({ lat: String(latitude), lon: String(longitude), lang: 'en' })
      const response = await fetch(`https://photon.komoot.io/reverse?${params.toString()}`)
      if (!response.ok) throw new Error(`Address lookup failed (${response.status}).`)
      const result = await response.json() as PhotonResponse
      const feature = result.features?.[0]
      const label = locationLabel(feature?.properties)
      if (!label) throw new Error('No street address was found for this map point.')
      onSelect({ label, latitude, longitude })
    } catch (lookupError) {
      const coordinateLocation = {
        label: `Pinned location (${latitude.toFixed(5)}, ${longitude.toFixed(5)})`,
        latitude,
        longitude,
      }
      setPendingCoordinates(coordinateLocation)
      setError(lookupError instanceof Error
        ? `${lookupError.message} You can still use the exact pin coordinates.`
        : 'Address lookup failed. You can still use the exact pin coordinates.')
    } finally {
      setResolving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-[2000] flex items-center justify-center bg-slate-950/80 p-3 backdrop-blur-sm sm:p-6" role="dialog" aria-modal="true" aria-labelledby="map-picker-title">
      <section className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border shadow-2xl" style={{ borderColor: 'var(--border)', background: 'var(--bg-card)' }}>
        <header className="flex items-center justify-between gap-4 border-b p-4 sm:p-5" style={{ borderColor: 'var(--border)' }}>
          <div>
            <h2 id="map-picker-title" className="text-lg font-semibold">Select {title} on map</h2>
            <p className="mt-1 text-xs" style={{ color: 'var(--text-secondary)' }}>Click the map or drag the pin to the exact place.</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-2 hover:bg-white/5" aria-label="Close map">
            <FiX />
          </button>
        </header>
        <div className="relative min-h-[300px] flex-1 sm:min-h-[420px]">
          <MapContainer center={position} zoom={initialLocation ? 16 : 15} scrollWheelZoom className="h-full min-h-[300px] w-full sm:min-h-[420px]">
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <MapClickMarker position={position} onChange={setPosition} />
            <CurrentLocationControl
              onLocate={(nextPosition) => {
                setPosition(nextPosition)
                setError('')
              }}
              onError={setError}
            />
          </MapContainer>
          <div className="pointer-events-none absolute bottom-3 left-3 z-[500] rounded-lg border px-3 py-2 text-xs shadow-lg" style={{ borderColor: 'var(--border)', background: 'rgba(5,11,24,0.9)', color: 'var(--text-secondary)' }}>
            <FiMapPin className="mr-1 inline text-cyan-300" /> {position[0].toFixed(5)}, {position[1].toFixed(5)}
          </div>
        </div>
        <footer className="space-y-3 border-t p-4 sm:p-5" style={{ borderColor: 'var(--border)' }}>
          {error && <p role="alert" className="text-sm text-amber-300">{error}</p>}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <a className="text-xs text-cyan-300 hover:underline" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
              Map data © OpenStreetMap contributors
            </a>
            <div className="flex gap-2">
              <button type="button" className="btn-secondary px-4 py-2" onClick={onClose}>Cancel</button>
              {pendingCoordinates ? (
                <button type="button" className="btn-primary px-4 py-2" onClick={() => onSelect(pendingCoordinates)}>Use pinned coordinates</button>
              ) : (
                <button type="button" className="btn-primary px-4 py-2" disabled={resolving} onClick={() => void resolvePosition()}>
                  {resolving ? 'Finding address…' : 'Confirm location'}
                </button>
              )}
            </div>
          </div>
        </footer>
      </section>
    </div>
  )
}
