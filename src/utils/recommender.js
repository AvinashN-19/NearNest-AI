import {
  BUDGET_OPTIONS,
  INTEREST_OPTIONS,
  TIME_OPTIONS,
  ALL_CATEGORY_META,
} from './constants'

/**
 * Transparent rule-based recommendation scorer (not AI-generated).
 * Ranks real OpenStreetMap places against user preferences.
 */
export function getSmartRecommendations(places, preferences) {
  if (!Array.isArray(places) || places.length === 0) return []

  const {
    interests = [],
    budget = 'budget',
    availableTime = 'half_day',
    maxDistanceKm = 5,
  } = preferences || {}

  const timeConfig = TIME_OPTIONS.find((t) => t.id === availableTime) || TIME_OPTIONS[1]
  const budgetConfig = BUDGET_OPTIONS.find((b) => b.id === budget) || BUDGET_OPTIONS[1]

  const preferredCategories = new Set()
  interests.forEach((interestId) => {
    const found = INTEREST_OPTIONS.find((o) => o.id === interestId)
    if (found) found.categories.forEach((c) => preferredCategories.add(c))
  })

  const scored = places
    .filter((place) => {
      if (place.distanceKm == null) return true
      return place.distanceKm <= maxDistanceKm
    })
    .map((place) => {
      let score = 0
      const reasons = []
      const tags = place.tags || {}
      const catMeta = ALL_CATEGORY_META[place.category]

      // 1. Interest match (up to 45 pts)
      if (preferredCategories.size > 0 && preferredCategories.has(place.category)) {
        score += 45
        const matchedInterest = INTEREST_OPTIONS.find(
          (i) => interests.includes(i.id) && i.categories.includes(place.category)
        )
        if (matchedInterest) {
          reasons.push(`Matches ${matchedInterest.label}`)
        }
      } else if (preferredCategories.size === 0) {
        score += 20
      }

      // 2. Proximity score based on preferred distance & time window (up to 30 pts)
      if (place.distanceKm != null) {
        const refRadius = Math.min(maxDistanceKm, timeConfig.idealRadiusKm)
        const ratio = place.distanceKm / Math.max(maxDistanceKm, 1)
        const proximityPoints = Math.max(0, Math.round((1 - ratio) * 28))
        score += proximityPoints
        if (place.distanceKm <= 1.2) {
          reasons.push(`Very close (${place.distanceKm.toFixed(1)} km)`)
        } else if (place.distanceKm <= refRadius) {
          reasons.push(`Fits ${timeConfig.label} radius`)
        }
      }

      // 3. Budget rule match (up to 15 pts)
      const explicitFree = tags.fee === 'no'
      const explicitPaid = tags.fee === 'yes'
      const isLikelyFreeCategory = Boolean(catMeta?.likelyFree)
      const isBudgetStay = place.category === 'hostel' || place.category === 'guest_house'
      const isBudgetFood = place.category === 'fast_food' || place.category === 'food_court' || place.category === 'cafe'
      const isUpscaleStay = place.category === 'resort' || (tags.stars && Number(tags.stars) >= 4)

      if (budgetConfig.id === 'free') {
        if (explicitFree) {
          score += 18
          reasons.push('Marked free access on OSM')
        } else if (isLikelyFreeCategory && !explicitPaid) {
          score += 13
          reasons.push('Typically open-access public place')
        } else if (explicitPaid || isUpscaleStay) {
          score -= 12
        } else if (place.category === 'hotel' || place.category === 'restaurant') {
          score -= 6
        }
      } else if (budgetConfig.id === 'budget') {
        if (explicitFree) {
          score += 15
          reasons.push('Marked free on OSM')
        } else if (isLikelyFreeCategory || isBudgetStay || isBudgetFood) {
          score += 11
          reasons.push('Suits a budget-friendly trip')
        } else if (isUpscaleStay) {
          score -= 8
        }
      } else if (budgetConfig.id === 'moderate') {
        if (place.category === 'museum' || place.category === 'restaurant' || place.category === 'hotel' || place.category === 'attraction') {
          score += 10
        } else {
          score += 7
        }
      } else {
        score += 8
      }

      // 4. Data richness bonus — prefer places with richer verifiable OSM info (up to 12 pts)
      let infoBonus = 0
      if (place.openingHours) {
        infoBonus += 4
        reasons.push('Hours listed')
      }
      if (place.website) infoBonus += 3
      if (place.address) infoBonus += 3
      if (place.imageUrl || tags.wikidata || tags.wikipedia) infoBonus += 4
      score += Math.min(infoBonus, 12)

      // Clamp match percent cleanly to 0–99
      const matchScore = Math.max(15, Math.min(99, Math.round(score)))

      return {
        ...place,
        matchScore,
        matchReasons: reasons.slice(0, 3),
      }
    })

  // Sort by score desc, then distance asc
  scored.sort((a, b) => {
    if (b.matchScore !== a.matchScore) return b.matchScore - a.matchScore
    return (a.distanceKm ?? 999) - (b.distanceKm ?? 999)
  })

  // Diversify slightly so one category doesn't completely dominate if multiple interests selected
  const result = []
  const categoryCount = {}
  const maxPerCategory = Math.max(2, Math.ceil(timeConfig.maxStops / Math.max(2, interests.length)))

  for (const item of scored) {
    if (result.length >= timeConfig.maxStops) break
    const count = categoryCount[item.category] || 0
    if (count < maxPerCategory || interests.length <= 1) {
      result.push(item)
      categoryCount[item.category] = count + 1
    }
  }

  // Fill remaining slots if diversification left room
  if (result.length < timeConfig.maxStops) {
    const usedIds = new Set(result.map((r) => r.id))
    for (const item of scored) {
      if (result.length >= timeConfig.maxStops) break
      if (!usedIds.has(item.id)) {
        result.push(item)
        usedIds.add(item.id)
      }
    }
  }

  return result
}
