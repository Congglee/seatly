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
      <h2 className="text-2xl font-medium tracking-tight lg:text-3xl">{heading}</h2>
      <p className="text-xs leading-relaxed text-muted-foreground lg:text-sm">{description}</p>
    </div>
  )
}
