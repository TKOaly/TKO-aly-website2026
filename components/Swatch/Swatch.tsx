/** Small colour square for an event status; hollow draws only the border. */
export default function Swatch({
  color,
  hollow = false,
  size = 12,
}: {
  color: string
  hollow?: boolean
  size?: number
}) {
  return (
    <span
      aria-hidden
      style={{
        display: "inline-block",
        flexShrink: 0,
        boxSizing: "border-box",
        width: size,
        height: size,
        ...(hollow
          ? { border: `2px solid ${color}` }
          : { backgroundColor: color }),
      }}
    />
  )
}
