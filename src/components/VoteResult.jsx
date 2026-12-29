import './VoteResult.css'

// Circle with circumference 100, so stroke dash lengths read as percentages.
const RADIUS = 100 / (2 * Math.PI)
const GAP = 0.6

/** Outcome of the municipal assembly vote, in the red ticket: verdict, donut chart and per-party tally. */
function VoteResult({ result }) {
  const total = result.tally.reduce((sum, row) => sum + row.value, 0)

  const percent = (value) => (value / total) * 100
  const segments = result.tally.map((row, index) => ({
    id: row.id,
    share: percent(row.value),
    // Each segment starts where the ones before it end.
    start: percent(result.tally.slice(0, index).reduce((sum, previous) => sum + previous.value, 0)),
  }))

  return (
    <div className="event vote-result">
      <p className="vote-result-label">{result.label}</p>
      <p className="vote-verdict">{result.verdict}</p>

      <div className="vote-chart">
        <div className="vote-donut" aria-hidden="true">
          <svg viewBox="0 0 42 42">
            {segments.map((segment) => (
              <circle
                key={segment.id}
                className={`vote-${segment.id}`}
                cx="21"
                cy="21"
                r={RADIUS}
                strokeDasharray={`${segment.share - GAP} ${100 - segment.share + GAP}`}
                // Start at 12 o'clock and go clockwise.
                strokeDashoffset={25 - segment.start}
              />
            ))}
          </svg>
          <p><b>{total}</b><span>{result.totalLabel}</span></p>
        </div>

        <ul className="vote-tally" aria-label={`${result.breakdownLabel}: ${total} ${result.totalLabel}`}>
          {result.tally.map((row) => (
            <li key={row.id}>
              <span className={`vote-swatch vote-${row.id}`} aria-hidden="true" />
              <b>{row.value}</b>
              <span className="vote-tally-label">{row.label}</span>
              <span className="vote-tally-parties">{row.parties}</span>
            </li>
          ))}
        </ul>
      </div>

      <p className="event-call vote-thanks">{result.thanks}</p>
    </div>
  )
}

export default VoteResult
