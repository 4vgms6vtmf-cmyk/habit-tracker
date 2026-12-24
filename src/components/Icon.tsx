const PATHS: Record<string, string[]> = {
  gym: ['M4 9v6M20 9v6M7 6.5v11M17 6.5v11M7 12h10'],
  adhkar: ['M12 3.5l1.9 5.1 5.1 1.9-5.1 1.9L12 17.5l-1.9-5.1L5 10.5l5.1-1.9z'],
  quran: [
    'M12 6.6C10 5.1 7 4.7 4 5.1v13c3-.4 6 0 8 1.5 2-1.5 5-1.9 8-1.5v-13c-3-.4-6 0-8 1.5z',
    'M12 6.6v13',
  ],
  book: ['M6 4.5h10a2.5 2.5 0 0 1 2.5 2.5v13H8.5A2.5 2.5 0 0 1 6 17.5z', 'M6 17.5A2.5 2.5 0 0 1 8.5 15h10'],
  page: ['M7 3.5h6l4 4v13H7z', 'M13 3.5v4h4'],
  study: ['M4 20.5l4.2-1 9.3-9.3-3.2-3.2-9.3 9.3z', 'M13.6 7.7l3.2 3.2'],
  play: ['M7.5 8h9A4.5 4.5 0 0 1 21 12.5v0A4.5 4.5 0 0 1 16.5 17h-9A4.5 4.5 0 0 1 3 12.5v0A4.5 4.5 0 0 1 7.5 8z', 'M8 11v3M6.5 12.5h3', 'M15.5 11.6h.01M17.5 13.4h.01'],
}

export default function Icon({ name, className = 'h-4 w-4' }: { name: keyof typeof PATHS; className?: string }) {
  const paths = PATHS[name] ?? []
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths.map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  )
}
