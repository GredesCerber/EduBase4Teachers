const COLORS = ['bg-[#2647e8] text-white', 'bg-[#c4213c] text-white', 'bg-[#0b7a4c] text-white', 'bg-[#6b3fd4] text-white', 'bg-[#0c6a86] text-white', 'bg-[#f7b6d2] text-ink']

/** Circle with the first letter of a name; the same name always gets the same colour. */
export default function Avatar({ name, className = '' }: { name: string; className?: string }) {
  const sum = Array.from(name).reduce((n, ch) => n + ch.charCodeAt(0), 0)
  return (
    <span aria-hidden="true" className={`inline-flex size-10 shrink-0 items-center justify-center rounded-full font-bold ${COLORS[sum % COLORS.length]} ${className}`}>
      {name.trim().charAt(0).toUpperCase()}
    </span>
  )
}
