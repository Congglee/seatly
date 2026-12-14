import Combobox from '@/components/combobox'
import QRCodeTable from '@/components/qrcode-table'
import SubmitButton from '@/components/submit-button'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Switch } from '@/components/ui/switch'
import { tableStatusOptions } from '@/constants/options'
import { MockTableStatus } from '@/constants/type'
import { getTableLink } from '@/lib/utils/table-link'
import type { MockTableStatusType, MockTableType, MockUpdateTableBodyType } from '@/schemas/table.schema'
import { Check, Copy, ExternalLink, QrCode } from 'lucide-react'
import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'

interface EditTableProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  table: MockTableType | null
  onUpdate: (table: MockTableType) => void
}

export default function EditTable({ open, onOpenChange, table, onUpdate }: EditTableProps) {
  const form = useForm<MockUpdateTableBodyType>({
    defaultValues: {
      capacity: 2,
      status: MockTableStatus.Hidden,
      changeToken: false,
    },
  })

  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!open || !table) return

    form.reset({
      capacity: table.capacity,
      status: table.status,
      changeToken: false,
    })
  }, [open, table, form])

  const handleCopyUrl = useCallback(() => {
    if (!table) return

    if (!navigator.clipboard) {
      toast.error('Trình duyệt không hỗ trợ sao chép URL')
      return
    }

    const url = getTableLink({ token: table.token, tableNumber: table.number })

    navigator.clipboard
      .writeText(url)
      .then(() => {
        setCopied(true)
        toast.success('Đã sao chép URL')
        setTimeout(() => setCopied(false), 2000)
      })
      .catch(() => toast.error('Không thể sao chép URL'))
  }, [table])

  const handleResetEditTableForm = () => {
    form.reset()
    setCopied(false)
    onOpenChange(false)
  }

  const onSubmit = form.handleSubmit((values) => {
    if (!table) return

    onUpdate({
      ...table,
      capacity: values.capacity,
      status: values.status ?? table.status,
      token: values.changeToken ? `table-${table.number}-token-${Date.now()}` : table.token,
      updatedAt: new Date().toISOString(),
    })

    toast.success('Cập nhật bàn thành công')

    form.reset()
    onOpenChange(false)
  })

  return (
    <Sheet
      open={open}
      onOpenChange={(value) => {
        if (!value) {
          handleResetEditTableForm()
        } else {
          onOpenChange(value)
        }
      }}
    >
      <SheetContent className="space-y-4 w-full sm:max-w-lg overflow-y-auto scroll">
        <SheetHeader>
          <SheetTitle>Chỉnh sửa bàn</SheetTitle>
          <SheetDescription>Cập nhật thông tin chi tiết của bàn.</SheetDescription>
        </SheetHeader>
        <Form {...form}>
          <form onSubmit={onSubmit} className="space-y-4 pt-4" noValidate>
            <FormItem>
              <Label htmlFor="number">Số bàn</Label>
              <Input id="number" type="number" value={table?.number ?? 0} readOnly />
            </FormItem>
            <FormField
              name="capacity"
              control={form.control}
              rules={{ validate: (value) => value > 0 || 'Sức chứa phải lớn hơn 0' }}
              render={({ field }) => (
                <FormItem>
                  <FormLabel htmlFor="capacity">Sức chứa</FormLabel>
                  <FormControl>
                    <Input
                      id="capacity"
                      name={field.name}
                      ref={field.ref}
                      onBlur={field.onBlur}
                      type="number"
                      min={1}
                      placeholder="Nhập sức chứa"
                      value={field.value}
                      onChange={(event) => field.onChange(Number(event.target.value))}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              name="status"
              control={form.control}
              render={({ field }) => (
                <FormItem>
                  <FormLabel htmlFor="status">Trạng thái</FormLabel>
                  <FormControl>
                    <Combobox
                      value={field.value}
                      options={tableStatusOptions}
                      onChange={(value) => field.onChange(value as MockTableStatusType)}
                      placeholder="Chọn trạng thái"
                      emptyText="Không tìm thấy trạng thái"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              name="changeToken"
              control={form.control}
              render={({ field }) => (
                <FormItem className="flex items-center justify-between rounded-md border px-3 py-3 !space-y-0">
                  <div className="space-y-0.5">
                    <FormLabel htmlFor="changeToken" className="leading-none">
                      Đổi mã QR
                    </FormLabel>
                    <p className="text-xs text-muted-foreground leading-snug">Tạo mã QR mới cho bàn này</p>
                  </div>
                  <FormControl>
                    <Switch id="changeToken" checked={field.value} onCheckedChange={field.onChange} />
                  </FormControl>
                </FormItem>
              )}
            />
            <Separator />
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <QrCode className="h-4 w-4 text-muted-foreground" />
                <Label className="text-sm font-medium">Mã QR</Label>
              </div>
              {table ? (
                <div className="rounded-xl border border-border/60 bg-muted/30 p-5 space-y-4">
                  <div className="flex justify-center">
                    <QRCodeTable token={table.token} tableNumber={table.number} width={220} />
                  </div>
                  <Separator />
                  <div className="space-y-1.5">
                    <span className="text-xs font-medium text-muted-foreground tracking-wider">
                      URL gọi món của bàn
                    </span>
                    <div className="flex items-center gap-1.5 rounded-lg border border-border/60 bg-background px-3 py-2.5">
                      <code className="flex-1 text-xs break-all font-mono text-foreground/80 leading-relaxed select-all">
                        {getTableLink({ token: table.token, tableNumber: table.number })}
                      </code>
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={handleCopyUrl}
                          className="inline-flex items-center justify-center rounded-md p-1.5 text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground active:scale-95"
                          aria-label="Sao chép URL"
                        >
                          {copied ? (
                            <Check className="h-3.5 w-3.5 text-emerald-500" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                        </button>
                        <Link
                          href={getTableLink({ token: table.token, tableNumber: table.number })}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center justify-center rounded-md p-1.5 text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground active:scale-95"
                          aria-label="Mở URL trong tab mới"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                    </div>
                  </div>
                </div>
              ) : null}
            </div>
            <SubmitButton className="!mt-6 w-full">Lưu thay đổi</SubmitButton>
          </form>
        </Form>
      </SheetContent>
    </Sheet>
  )
}
