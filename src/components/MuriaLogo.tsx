interface MuriaLogoProps {
  size?: 'sm' | 'md' | 'lg'
  subtitle?: string
}

export function MuriaLogo({ size = 'sm', subtitle = 'Portal Pendidikan' }: MuriaLogoProps) {
  if (size === 'lg') {
    return (
      <div className="flex flex-col items-center">
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl border border-[var(--color-line)] bg-[var(--color-brand)] text-[var(--color-brand-ink)] shadow-xs">
          <svg className="h-7 w-7" viewBox="0 0 64 64" fill="none" aria-hidden="true">
            <path d="M10 47L26.5 19L35.5 34L42.5 23.5L54 47H10Z" fill="currentColor" />
            <path
              d="M26.5 19L31.5 27.5L27 29.5L23.5 26.5L26.5 19Z"
              fill="currentColor"
              fillOpacity="0.32"
            />
          </svg>
        </div>
        <span className="text-lg font-bold tracking-tight text-[var(--color-ink)]">
          EduMuria
        </span>
        <span className="mt-0.5 text-[11px] font-medium tracking-wide text-[var(--color-ink-subtle)]">
          {subtitle}
        </span>
      </div>
    )
  }

  const boxSize = size === 'md' ? 'h-9 w-9' : 'h-8 w-8'
  const svgSize = size === 'md' ? 'h-5 w-5' : 'h-4 w-4'

  return (
    <div className="flex items-center gap-2.5">
      <div
        className={`flex ${boxSize} shrink-0 items-center justify-center rounded-lg bg-[var(--color-brand)] text-[var(--color-brand-ink)]`}
      >
        <svg className={svgSize} viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <path d="M10 47L26.5 19L35.5 34L42.5 23.5L54 47H10Z" fill="currentColor" />
        </svg>
      </div>
      <div className="leading-tight">
        <div className="text-sm font-bold tracking-tight text-[var(--color-ink)]">
          EduMuria
        </div>
        <div className="text-[10px] font-medium text-[var(--color-ink-subtle)]">
          {subtitle}
        </div>
      </div>
    </div>
  )
}
