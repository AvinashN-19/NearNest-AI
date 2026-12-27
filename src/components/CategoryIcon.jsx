import {
  Compass,
  Trees,
  Landmark,
  Church,
  Building2,
  Droplets,
  Mountain,
  TentTree,
  BedDouble,
  Home,
  Palmtree,
  Utensils,
  Coffee,
  Sandwich,
  Store,
  Croissant,
  MapPin,
} from 'lucide-react'

const ICON_MAP = {
  attraction: Compass,
  park: Trees,
  historic: Landmark,
  worship: Church,
  museum: Building2,
  waterfall: Droplets,
  viewpoint: Mountain,
  adventure: TentTree,
  hotel: BedDouble,
  hostel: BedDouble,
  guest_house: Home,
  resort: Palmtree,
  restaurant: Utensils,
  cafe: Coffee,
  fast_food: Sandwich,
  bakery: Croissant,
  food_court: Store,
}

export default function CategoryIcon({ category, className = 'h-4 w-4', style }) {
  const Icon = ICON_MAP[category] || MapPin
  return <Icon className={className} style={style} />
}
