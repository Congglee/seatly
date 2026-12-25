import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { getApiErrorMessage } from '@/lib/utils/api-error'
import { formatCurrency } from '@/lib/utils/currency'
import { useOpenCashierShiftMutation } from '@/queries/use-cashier-shifts'
import { MAX_VND_AMOUNT } from '@seatly/shared'
import { CircleNotchIcon } from '@phosphor-icons/react/dist/csr/CircleNotch'
import { MoneyIcon } from '@phosphor-icons/react/dist/csr/Money'
import { WarningCircleIcon } from '@phosphor-icons/react/dist/csr/WarningCircle'
import type { FormEvent } from 'react'
import { useState } from 'react'
import { toast } from 'sonner'

export default function OpenShiftCard() {
  const openShiftMutation = useOpenCashierShiftMutation()
  const [openingInput, setOpeningInput] = useState('')
  const [formError, setFormError] = useState<string | null>(null)

  const parsedOpening = openingInput === '' ? null : Number(openingInput)
  const isOpeningValid =
    parsedOpening !== null &&
    Number.isSafeInteger(parsedOpening) &&
    parsedOpening >= 0 &&
    parsedOpening <= MAX_VND_AMOUNT

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (openShiftMutation.isPending) return

    if (!isOpeningValid || parsedOpening === null) {
      setFormError('Số tiền mặt đầu ca không hợp lệ.')
      return
    }

    setFormError(null)

    try {
      await openShiftMutation.mutateAsync({ openingCashVnd: parsedOpening })
      toast.success('Đã mở ca thu ngân')
      setOpeningInput('')
    } catch (error) {
      const message = getApiErrorMessage(error)
      setFormError(message)
      toast.error(message)
    }
  }

  return (
    <form noValidate onSubmit={(event) => void handleSubmit(event)}>
      <Card className="shadow-sm">
        <CardHeader>
          <div className="flex items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-md border border-primary/30 bg-primary/15 text-primary">
              <MoneyIcon className="size-5" />
            </span>
            <div className="space-y-1">
              <CardTitle className="text-lg">Mở ca thu ngân</CardTitle>
              <CardDescription>
                Mỗi quán chỉ có một ca thu ngân mở tại một thời điểm. Doanh thu trong ca được tổng hợp từ các khoản
                thanh toán đã xác nhận kể từ lúc mở ca.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="grid max-w-xl gap-5">
          <div className="space-y-2">
            <Label htmlFor="cashier-shift-opening-cash">Tiền mặt đầu ca</Label>
            <Input
              id="cashier-shift-opening-cash"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              value={openingInput}
              onChange={(event) => setOpeningInput(event.target.value.replace(/\D/g, '').slice(0, 10))}
              placeholder="Ví dụ: 500000"
              disabled={openShiftMutation.isPending}
              className="h-11 font-semibold tabular-nums"
            />
            <p className="text-xs text-muted-foreground">
              Nhập số tiền mặt đang có trong két khi bắt đầu ca. Nhập 0 nếu két không có tiền mặt.
            </p>
          </div>

          <div className="rounded-lg border border-border/60 bg-muted/20 px-3 py-2 text-xs leading-relaxed text-muted-foreground">
            {isOpeningValid && parsedOpening !== null ? (
              <>
                Tiền mặt đầu ca sẽ ghi nhận:{' '}
                <span className="font-medium text-foreground">{formatCurrency(parsedOpening)}</span>. Tiền mặt dự kiến
                khi chốt ca = tiền mặt đầu ca + tổng tiền mặt thực nhận trong ca.
              </>
            ) : (
              <>Tiền mặt dự kiến khi chốt ca = tiền mặt đầu ca + tổng tiền mặt thực nhận trong ca.</>
            )}
          </div>

          {formError ? (
            <Alert variant="destructive">
              <WarningCircleIcon />
              <AlertDescription>{formError}</AlertDescription>
            </Alert>
          ) : null}
        </CardContent>
        <CardFooter className="justify-end">
          <Button type="submit" className="h-11" disabled={!isOpeningValid || openShiftMutation.isPending}>
            {openShiftMutation.isPending ? (
              <CircleNotchIcon className="size-4 animate-spin" />
            ) : (
              <MoneyIcon className="size-4" />
            )}
            Mở ca thu ngân
          </Button>
        </CardFooter>
      </Card>
    </form>
  )
}
