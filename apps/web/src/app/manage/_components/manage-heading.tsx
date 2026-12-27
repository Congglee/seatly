interface ManageHeadingProps {
  heading?: string
  description?: string
  compactMobile?: boolean
}

export default function ManageHeading({
  heading = 'Tổng quan',
  description = 'Quản lý và giám sát hệ thống',
  compactMobile = false,
}: ManageHeadingProps) {
  return (
    <div className={compactMobile ? 'sm:space-y-1 sm:border-b sm:py-4' : 'space-y-1 border-b py-4'}>
      <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{heading}</h1>
      <p className={`text-sm leading-relaxed text-muted-foreground ${compactMobile ? 'hidden sm:block' : ''}`}>
        {description}
      </p>
    </div>
  )
}
