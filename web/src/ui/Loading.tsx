/** Stands in for every tab until the first full load, so nobody mistakes missing data for lost property. */
export function Loading() {
  return (
    <div className="stack">
      <h1 role="status">Opening the market</h1>
      {[96, 220, 120].map((height) => <div key={height} className="win placeholder" style={{ minHeight: height }} aria-hidden="true" />)}
    </div>
  )
}
