import { cn } from '@/lib/utils'

interface LogoProps {
  wrapperClassName?: string
  logoClassName?: string
  sideBarOpen?: boolean
  textClassName?: string
}

export default function Logo({ wrapperClassName, logoClassName, sideBarOpen, textClassName }: LogoProps) {
  return (
    <div className={cn('flex items-center gap-3', wrapperClassName)}>
      <svg
        viewBox="0 0 256 256"
        role="img"
        aria-label="Seatly"
        className={cn('size-8 shrink-0 text-primary', logoClassName)}
      >
        <rect x="16" y="16" width="224" height="224" rx="56" fill="currentColor" />
        <g transform="translate(25.6 25.6) scale(0.8)">
          <path
            d="M176 64C176 40 152 32 128 32C96 32 72 48 72 76C72 104 96 116 128 128C160 140 184 152 184 180C184 208 160 224 128 224C104 224 80 216 80 192"
            fill="none"
            stroke="#1F1D1A"
            strokeWidth="40"
            strokeLinecap="round"
          />
        </g>
      </svg>
      <h3
        className={cn(
          'text-2xl font-semibold leading-tight tracking-tight text-foreground whitespace-nowrap transition-[transform,opacity,display] ease-in-out duration-300',
          textClassName,
          sideBarOpen === false ? '-translate-x-96 opacity-0 hidden' : 'translate-x-0 opacity-100',
        )}
      >
        Seatly
      </h3>
    </div>
  )
}
