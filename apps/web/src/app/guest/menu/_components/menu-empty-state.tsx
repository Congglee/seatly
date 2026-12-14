import { UtensilsCrossed } from 'lucide-react'

export default function MenuEmptyState() {
  return (
    <div className="flex flex-col items-center justify-center gap-4 px-4 py-16 text-center">
      <div className="flex size-16 items-center justify-center rounded-2xl border border-border/60 bg-muted/60">
        <UtensilsCrossed className="size-7 text-muted-foreground/60" strokeWidth={1.5} />
      </div>
      <div className="max-w-[260px] space-y-1.5">
        <h3 className="text-base font-semibold text-foreground">Chưa có món khả dụng</h3>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Thực đơn đang được cập nhật. Vui lòng quay lại sau ít phút hoặc nhờ nhân viên hỗ trợ.
        </p>
      </div>
    </div>
  )
}
