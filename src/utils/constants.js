export const STORAGE_KEYS = {
  LOCATION: 'nearnest_location_v1',
  FAVOURITES: 'nearnest_favourites_v1',
  VISITED: 'nearnest_visited_v1',
  TRIP: 'nearnest_trip_v1',
  TRIP_META: 'nearnest_trip_meta_v1',
  PREFERENCES: 'nearnest_preferences_v1',
  TRAVEL_MODE: 'nearnest_travel_mode_v1',
  EMERGENCY_CONTACTS: 'nearnest_emergency_contacts_v1',
  EMERGENCY_CACHE: 'nearnest_emergency_cache_v1',
  EMERGENCY_LAST_GPS: 'nearnest_emergency_last_gps_v1',
  CACHE_PREFIX: 'nearnest_cache_v1_',
}

export const GOOGLE_TRAVEL_MODES = [
  { id: 'driving', label: 'Driving', shortLabel: 'Drive' },
  { id: 'walking', label: 'Walking', shortLabel: 'Walk' },
  { id: 'two-wheeler', label: 'Two-wheeler', shortLabel: '2-Wheeler' },
  { id: 'transit', label: 'Transit', shortLabel: 'Transit' },
  { id: 'bicycling', label: 'Bicycling', shortLabel: 'Bike' },
]

export const PLACE_CATEGORIES = [
  {
    id: 'attraction',
    label: 'Tourist Attractions',
    shortLabel: 'Attractions',
    color: '#4eb886',
    accentBg: 'rgba(78, 184, 134, 0.14)',
    description: 'Landmarks, iconic sites & must-see spots',
    overpassFilters: ['tourism=attraction'],
    likelyFree: false,
    interestGroups: ['culture', 'landmarks'],
  },
  {
    id: 'park',
    label: 'Parks & Gardens',
    shortLabel: 'Parks',
    color: '#5ec47c',
    accentBg: 'rgba(94, 196, 124, 0.14)',
    description: 'Green sanctuaries, botanical gardens & reserves',
    overpassFilters: ['leisure=park', 'leisure=garden', 'leisure=nature_reserve'],
    likelyFree: true,
    interestGroups: ['nature'],
  },
  {
    id: 'historic',
    label: 'Historical Places',
    shortLabel: 'Historical',
    color: '#d4a36a',
    accentBg: 'rgba(212, 163, 106, 0.14)',
    description: 'Forts, monuments, ruins & heritage sites',
    overpassFilters: ['historic=monument', 'historic=memorial', 'historic=castle', 'historic=ruins', 'historic=fort', 'historic=archaeological_site'],
    likelyFree: true,
    interestGroups: ['history', 'culture'],
  },
  {
    id: 'worship',
    label: 'Temples & Churches',
    shortLabel: 'Sacred Sites',
    color: '#c9b38c',
    accentBg: 'rgba(201, 179, 140, 0.14)',
    description: 'Temples, churches, mosques & sanctuaries',
    overpassFilters: ['amenity=place_of_worship'],
    likelyFree: true,
    interestGroups: ['spirituality', 'history'],
  },
  {
    id: 'museum',
    label: 'Museums',
    shortLabel: 'Museums',
    color: '#8ab4a0',
    accentBg: 'rgba(138, 180, 160, 0.14)',
    description: 'Art galleries, history & science museums',
    overpassFilters: ['tourism=museum', 'tourism=gallery'],
    likelyFree: false,
    interestGroups: ['culture', 'history'],
  },
  {
    id: 'waterfall',
    label: 'Waterfalls',
    shortLabel: 'Waterfalls',
    color: '#56b5c4',
    accentBg: 'rgba(86, 181, 196, 0.14)',
    description: 'Cascades, natural falls & scenic water spots',
    overpassFilters: ['waterway=waterfall'],
    likelyFree: true,
    interestGroups: ['nature', 'views', 'adventure'],
  },
  {
    id: 'viewpoint',
    label: 'Viewpoints',
    shortLabel: 'Viewpoints',
    color: '#86d1a4',
    accentBg: 'rgba(134, 209, 164, 0.14)',
    description: 'Panoramic overlooks, hilltops & sunset decks',
    overpassFilters: ['tourism=viewpoint'],
    likelyFree: true,
    interestGroups: ['views', 'nature'],
  },
  {
    id: 'adventure',
    label: 'Adventure Activities',
    shortLabel: 'Adventure',
    color: '#e08d5f',
    accentBg: 'rgba(224, 141, 95, 0.14)',
    description: 'Climbing, water parks, trails & active fun',
    overpassFilters: [
      'tourism=theme_park',
      'leisure=water_park',
      'leisure=sports_centre',
      'sport=climbing',
      'sport=hiking',
      'sport=kayaking',
      'sport=paragliding',
      'sport=surfing',
    ],
    likelyFree: false,
    interestGroups: ['adventure', 'nature'],
  },
]

export const HOTEL_CATEGORIES = [
  { id: 'hotel', label: 'Hotels', shortLabel: 'Hotel', color: '#78b89a', accentBg: 'rgba(120, 184, 154, 0.14)', osmValue: 'hotel' },
  { id: 'hostel', label: 'Hostels', shortLabel: 'Hostel', color: '#a5c47f', accentBg: 'rgba(165, 196, 127, 0.14)', osmValue: 'hostel' },
  { id: 'guest_house', label: 'Guest Houses', shortLabel: 'Guest House', color: '#c8b288', accentBg: 'rgba(200, 178, 136, 0.14)', osmValue: 'guest_house' },
  { id: 'resort', label: 'Resorts', shortLabel: 'Resort', color: '#58b39a', accentBg: 'rgba(88, 179, 154, 0.14)', osmValue: 'resort' },
]

export const FOOD_CATEGORIES = [
  { id: 'restaurant', label: 'Restaurants', shortLabel: 'Restaurant', color: '#d49a6a', accentBg: 'rgba(212, 154, 106, 0.14)', osmValue: 'restaurant' },
  { id: 'cafe', label: 'Cafés', shortLabel: 'Café', color: '#b8a07e', accentBg: 'rgba(184, 160, 126, 0.14)', osmValue: 'cafe' },
  { id: 'fast_food', label: 'Fast Food', shortLabel: 'Fast Food', color: '#d97f5c', accentBg: 'rgba(217, 127, 92, 0.14)', osmValue: 'fast_food' },
  { id: 'bakery', label: 'Bakeries', shortLabel: 'Bakery', color: '#c69b60', accentBg: 'rgba(198, 155, 96, 0.14)', osmValue: 'bakery' },
  { id: 'food_court', label: 'Food Courts', shortLabel: 'Food Court', color: '#9ab37c', accentBg: 'rgba(154, 179, 124, 0.14)', osmValue: 'food_court' },
]

export const EMERGENCY_CATEGORIES = [
  { id: 'police', label: 'Police Stations', shortLabel: 'Police', color: '#1D4ED8', accentBg: 'rgba(29, 78, 216, 0.14)' },
  { id: 'hospital', label: 'Hospitals', shortLabel: 'Hospital', color: '#DC2626', accentBg: 'rgba(220, 38, 38, 0.14)' },
  { id: 'clinic', label: 'Clinics & Medical', shortLabel: 'Clinic', color: '#B91C1C', accentBg: 'rgba(185, 28, 28, 0.14)' },
]

export const ALL_CATEGORY_META = [
  ...PLACE_CATEGORIES,
  ...HOTEL_CATEGORIES,
  ...FOOD_CATEGORIES,
  ...EMERGENCY_CATEGORIES,
].reduce((acc, item) => {
  acc[item.id] = item
  return acc
}, {})

export const POPULAR_DESTINATIONS = [
  {
    id: 'kyoto',
    name: 'Kyoto',
    country: 'Japan',
    region: 'Heritage & Temples',
    lat: 35.0116,
    lon: 135.7681,
    tagline: 'Ancient wooden shrines, mossy bamboo paths, and tranquil tea houses.',
    imageKey: 'kyoto',
  },
  {
    id: 'banff',
    name: 'Banff',
    country: 'Canada',
    region: 'Alpine & Lakes',
    lat: 51.1784,
    lon: -115.5708,
    tagline: 'Glacial emerald waters framed by rugged Rocky Mountain peaks.',
    imageKey: 'banff',
  },
  {
    id: 'lisbon',
    name: 'Lisbon',
    country: 'Portugal',
    region: 'Coastal & Views',
    lat: 38.7223,
    lon: -9.1393,
    tagline: 'Sunlit hillside miradouros, historic tram lanes, and warm river light.',
    imageKey: 'lisbon',
  },
  {
    id: 'munnar',
    name: 'Munnar',
    country: 'India',
    region: 'Hills & Nature',
    lat: 10.0889,
    lon: 77.0595,
    tagline: 'Misty tea terraces, cool mountain ridges, and scenic waterfalls.',
    imageKey: 'munnar',
  },
]

export const INTEREST_OPTIONS = [
  { id: 'nature', label: 'Nature & Parks', categories: ['park', 'waterfall', 'viewpoint'] },
  { id: 'adventure', label: 'Adventure', categories: ['adventure', 'waterfall', 'viewpoint'] },
  { id: 'history', label: 'History & Heritage', categories: ['historic', 'museum', 'worship'] },
  { id: 'culture', label: 'Culture & Landmarks', categories: ['attraction', 'museum', 'historic'] },
  { id: 'spirituality', label: 'Temples & Sacred Sites', categories: ['worship'] },
  { id: 'views', label: 'Scenic Viewpoints', categories: ['viewpoint', 'waterfall', 'park'] },
  { id: 'food', label: 'Food & Cafés', categories: ['restaurant', 'cafe', 'bakery', 'food_court', 'fast_food'] },
  { id: 'stays', label: 'Stays Nearby', categories: ['hotel', 'hostel', 'guest_house', 'resort'] },
]

export const BUDGET_OPTIONS = [
  { id: 'free', label: 'Free Only / Minimal', desc: 'Prioritise parks, viewpoints, monuments & open-access sites' },
  { id: 'budget', label: 'Budget-Friendly', desc: 'Favor low-cost spots, hostels, cafés & public attractions' },
  { id: 'moderate', label: 'Moderate', desc: 'Balanced mix of museums, restaurants, hotels & sights' },
  { id: 'flexible', label: 'Flexible', desc: 'No cost penalty — rank purely by interest & distance' },
]

export const TIME_OPTIONS = [
  { id: 'quick', label: '2–3 Hours', maxStops: 4, idealRadiusKm: 3, desc: 'Compact nearby loop' },
  { id: 'half_day', label: '4–6 Hours', maxStops: 7, idealRadiusKm: 6, desc: 'Half-day exploration' },
  { id: 'full_day', label: 'Full Day (8+ hrs)', maxStops: 12, idealRadiusKm: 12, desc: 'Broader discovery itinerary' },
]

export const DISTANCE_OPTIONS = [1, 3, 5, 10, 20]

export const DEFAULT_PREFERENCES = {
  interests: ['nature', 'culture', 'views'],
  budget: 'budget',
  availableTime: 'half_day',
  maxDistanceKm: 5,
}
