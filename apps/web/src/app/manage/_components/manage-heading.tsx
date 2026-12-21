interface ManageHeadingProps {
  heading?: string
  description?: string
}

export default function ManageHeading({
  heading = 'Tổng quan',
  description = 'Quản lý và giám sát hệ thống',
}: ManageHeadingProps) {
  return (
    <div className="space-y-1 border-b py-4">
      <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{heading}</h1>
      <p className="text-sm leading-relaxed text-muted-foreground">{description}</p>
    </div>
  )
}
