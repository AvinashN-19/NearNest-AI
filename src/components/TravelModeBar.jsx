import { Car, Footprints, Bike, TrainFront, Compass } from 'lucide-react'
import { GOOGLE_TRAVEL_MODES } from '../utils/constants'
import { useApp } from '../context/AppContext'

const MODE_ICONS = {
  driving: Car,
  walking: Footprints,
  'two-wheeler': Compass,
  transit: TrainFront,
  bicycling: Bike,
}

export default function TravelModeBar({ compact = false }) {
  const { travelMode, setTravelMode } = useApp()

  return (
    <div
      className="flex flex-wrap items-center gap-1.5"
      role="radiogroup"
      aria-label="Travel mode for Google Maps directions"
    >
      {GOOGLE_TRAVEL_MODES.map((mode) => {
        const Icon = MODE_ICONS[mode.id] || Car
        const active = travelMode === mode.id
        return (
          <button
            key={mode.id}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => setTravelMode(mode.id)}
            className={`inline-flex items-center gap-1.5 rounded-full border transition font-medium ${
              compact ? 'px-2.5 py-1 text-[11px]' : 'px-3 py-1.5 text-xs'
            } ${
              active
                ? 'border-[#10251F] bg-[#10251F] text-[#F6F3EB] shadow-sm'
                : 'border-[#DBD0B7] bg-[#F6F3EB] text-[#35403B] hover:border-[#C69B60] hover:bg-[#E9DFC9]/70'
            }`}
          >
            <Icon className={compact ? 'h-3 w-3' : 'h-3.5 w-3.5'} />
            <span>{compact ? mode.shortLabel : mode.label}</span>
          </button>
        )
      })}
    </div>
  )
}
