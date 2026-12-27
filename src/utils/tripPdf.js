/**
 * Zero-dependency plain-text summary, safe share link (never leaks live GPS),
 * and printable PDF itinerary export via browser Print dialog.
 */
export function buildTripSummaryText(trip, dayIndex = null) {
  if (!trip) return ''
  const lines = [
    `${trip.title} — Planned with NearNest AI`,
    `Destination: ${trip.destination?.name || ''}${trip.destination?.subtitle ? ` (${trip.destination.subtitle})` : ''}`,
    `Start Date: ${trip.startDate} | Duration: ${trip.daysCount} ${trip.daysCount === 1 ? 'day' : 'days'}`,
    '',
  ]

  const days =
    dayIndex != null && trip.dayPlans?.[dayIndex]
      ? [trip.dayPlans[dayIndex]]
      : trip.dayPlans || []

  days.forEach((day) => {
    lines.push(`DAY ${day.dayNumber}: ${day.title} (${day.date})`)
    if (day.weather) {
      lines.push(`Weather: ${day.weather.label}, ${day.weather.tempMin}°–${day.weather.tempMax}°C`)
    }
    (day.schedule || []).forEach((item) => {
      if (item.isBreak) {
        lines.push(`  • ${item.arrivalTime}–${item.departureTime}: ${item.name}`)
      } else {
        const statusMark = item.status === 'completed' ? ' [Done]' : item.status === 'skipped' ? ' [Skipped]' : ''
        lines.push(`  ${item.order}. ${item.arrivalTime}–${item.departureTime}: ${item.name}${statusMark}`)
        if (item.address) lines.push(`     Address: ${item.address}`)
        if (item.travelFromPrevMin > 0) {
          lines.push(`     Travel: ~${item.travelFromPrevMin} min (${item.distanceFromPrevKm} km)`)
        }
      }
    })
    lines.push('')
  })

  lines.push('Created with NearNest AI · Discover Nearby. Explore Everywhere.')
  return lines.join('\n')
}

export function buildSafeSharePayload(trip) {
  if (!trip) return ''
  const safe = {
    t: trip.title,
    d: trip.destination?.name,
    s: trip.startDate,
    n: trip.daysCount,
    p: (trip.dayPlans || []).map((day) => ({
      dn: day.dayNumber,
      dt: day.date,
      ti: day.title,
      st: (day.stops || []).map((s) => ({
        n: s.name,
        a: s.arrivalTime,
        d: s.departureTime,
        c: s.category,
        ad: s.address || '',
      })),
    })),
  }
  try {
    return btoa(unescape(encodeURIComponent(JSON.stringify(safe))))
  } catch {
    return ''
  }
}

export function openPrintableTripPdf(trip) {
  if (!trip || typeof window === 'undefined') return false
  const esc = (v) =>
    String(v ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')

  const daysHtml = (trip.dayPlans || [])
    .map(
      (day) => `
      <section class="day">
        <h2>Day ${day.dayNumber}: ${esc(day.title)} <span>${esc(day.date)}</span></h2>
        ${
          day.weather
            ? `<p class="meta">Weather forecast: ${esc(day.weather.label)}, ${day.weather.tempMin}°C – ${day.weather.tempMax}°C</p>`
            : ''
        }
        <table>
          <thead><tr><th>Time</th><th>Place / Break</th><th>Duration</th><th>Notes</th></tr></thead>
          <tbody>
            ${(day.schedule || [])
              .map(
                (item) => `
                <tr class="${item.isBreak ? 'break' : ''}">
                  <td>${esc(item.arrivalTime)} – ${esc(item.departureTime)}</td>
                  <td><strong>${item.isBreak ? '' : `${item.order}. `}${esc(item.name)}</strong>${
                  item.address ? `<br><small>${esc(item.address)}</small>` : ''
                }</td>
                  <td>${item.durationMin} min</td>
                  <td>${
                    item.isBreak
                      ? esc(item.subtitle)
                      : esc(item.hoursNote || '')
                  }</td>
                </tr>`
              )
              .join('')}
          </tbody>
        </table>
      </section>`
    )
    .join('')

  const html = `<!doctype html>
  <html>
    <head>
      <title>${esc(trip.title)} — NearNest AI</title>
      <style>
        body { font-family: Inter, system-ui, sans-serif; color: #242A27; padding: 32px; max-width: 820px; margin: auto; }
        h1 { font-family: Georgia, serif; color: #10251F; margin: 0 0 6px; font-size: 28px; }
        .sub { color: #58655E; font-size: 13px; margin-bottom: 24px; border-bottom: 2px solid #C69B60; padding-bottom: 12px; }
        .day { margin-bottom: 26px; page-break-inside: avoid; }
        h2 { font-family: Georgia, serif; color: #10251F; font-size: 19px; margin: 0 0 8px; }
        h2 span { font-family: Inter, sans-serif; font-size: 12px; color: #7A847E; font-weight: normal; margin-left: 8px; }
        .meta { font-size: 12px; color: #1E4034; margin: 0 0 8px; }
        table { width: 100%; border-collapse: collapse; font-size: 12px; }
        th { text-align: left; background: #10251F; color: #F6F3EB; padding: 8px; }
        td { border-bottom: 1px solid #E4DAC4; padding: 8px; vertical-align: top; }
        tr.break td { background: #F6F3EB; color: #58655E; }
        small { color: #64706A; }
        .foot { margin-top: 28px; font-size: 11px; color: #6E7A74; text-align: center; }
        @media print { body { padding: 12px; } }
      </style>
    </head>
    <body>
      <h1>${esc(trip.title)}</h1>
      <p class="sub">${esc(trip.destination?.name || '')} · ${trip.daysCount} ${
        trip.daysCount === 1 ? 'Day' : 'Days'
      } · Starting ${esc(trip.startDate)} · Planned with NearNest AI</p>
      ${daysHtml}
      <p class="foot">NearNest AI — Discover Nearby. Explore Everywhere. Verify opening hours and live conditions before travelling.</p>
      <script>window.onload = () => window.print();</script>
    </body>
  </html>`

  const win = window.open('', '_blank', 'width=900,height=700')
  if (!win) return false
  win.document.open()
  win.document.write(html)
  win.document.close()
  return true
}
