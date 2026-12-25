import SettingsSection from '@/app/manage/settings/_components/settings-section'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { getApiErrorMessage } from '@/lib/utils/api-error'
import { usePaymentAccountQuery, useUpdatePaymentAccountMutation } from '@/queries/use-vietqr'
import { ArrowsClockwiseIcon } from '@phosphor-icons/react/dist/csr/ArrowsClockwise'
import { CircleNotchIcon } from '@phosphor-icons/react/dist/csr/CircleNotch'
import { FloppyDiskIcon } from '@phosphor-icons/react/dist/csr/FloppyDisk'
import { QrCodeIcon } from '@phosphor-icons/react/dist/csr/QrCode'
import { WarningCircleIcon } from '@phosphor-icons/react/dist/csr/WarningCircle'
import { useEffect, useState, type FormEvent } from 'react'
import { toast } from 'sonner'

export default function PaymentAccountSection() {
  const accountQuery = usePaymentAccountQuery()
  const updateMutation = useUpdatePaymentAccountMutation()
  const account = accountQuery.data?.account
  const [bankBin, setBankBin] = useState('')
  const [accountNumber, setAccountNumber] = useState('')
  const [accountHolderName, setAccountHolderName] = useState('')
  const [isEnabled, setIsEnabled] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const accountBankBin = account?.bankBin
  const accountNumberValue = account?.accountNumber
  const accountHolderNameValue = account?.accountHolderName
  const accountEnabled = account?.isEnabled

  useEffect(() => {
    if (accountBankBin === undefined) return

    setBankBin(accountBankBin)
    setAccountNumber(accountNumberValue ?? '')
    setAccountHolderName(accountHolderNameValue ?? '')
    setIsEnabled(Boolean(accountEnabled))
  }, [accountBankBin, accountNumberValue, accountHolderNameValue, accountEnabled])

  const handleReset = () => {
    setBankBin(accountBankBin ?? '')
    setAccountNumber(accountNumberValue ?? '')
    setAccountHolderName(accountHolderNameValue ?? '')
    setIsEnabled(Boolean(accountEnabled))
    setFormError(null)
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (updateMutation.isPending) return

    const nextBankBin = bankBin.trim()
    const nextAccountNumber = accountNumber.trim()
    const nextAccountHolderName = accountHolderName.trim()

    if (!/^\d{6}$/.test(nextBankBin)) {
      setFormError('Mã BIN ngân hàng phải gồm đúng 6 chữ số.')
      return
    }

    if (!/^\d{6,19}$/.test(nextAccountNumber)) {
      setFormError('Số tài khoản phải gồm 6–19 chữ số.')
      return
    }

    if (!nextAccountHolderName) {
      setFormError('Vui lòng nhập tên chủ tài khoản.')
      return
    }

    setFormError(null)

    try {
      await updateMutation.mutateAsync({
        bankBin: nextBankBin,
        accountNumber: nextAccountNumber,
        accountHolderName: nextAccountHolderName,
        isEnabled,
      })
      toast.success('Đã lưu cấu hình nhận tiền VietQR')
    } catch (error) {
      const message = getApiErrorMessage(error)
      setFormError(message)
      toast.error(message)
    }
  }

  return (
    <form noValidate onSubmit={(event) => void handleSubmit(event)}>
      <SettingsSection
        title="Tài khoản nhận tiền VietQR"
        description="Cấu hình ngân hàng nhận chuyển khoản để sinh mã QR đúng số tiền và nội dung tham chiếu phiên."
        icon={QrCodeIcon}
        footer={
          accountQuery.isLoading || accountQuery.isError ? undefined : (
            <>
              <Button
                type="button"
                variant="ghost"
                className="w-full sm:w-auto"
                disabled={updateMutation.isPending}
                onClick={handleReset}
              >
                Đặt lại
              </Button>
              <Button type="submit" className="w-full sm:w-auto" disabled={updateMutation.isPending}>
                {updateMutation.isPending ? <CircleNotchIcon className="size-4 animate-spin" /> : <FloppyDiskIcon className="size-4" />}
                Lưu cấu hình
              </Button>
            </>
          )
        }
      >
        {accountQuery.isLoading ? (
          <div className="grid max-w-xl gap-5">
            <div className="space-y-2">
              <Skeleton className="h-4 w-36" />
              <Skeleton className="h-10 w-full" />
            </div>
            <div className="space-y-2">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-10 w-full" />
            </div>
            <div className="space-y-2">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-10 w-full" />
            </div>
            <Skeleton className="h-16 w-full" />
          </div>
        ) : accountQuery.isError ? (
          <Alert variant="destructive">
            <WarningCircleIcon />
            <AlertTitle>Không thể tải cấu hình nhận tiền</AlertTitle>
            <AlertDescription>{getApiErrorMessage(accountQuery.error)}</AlertDescription>
            <div className="col-start-2 mt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-11 gap-1.5 rounded-lg px-3 text-xs"
                onClick={() => void accountQuery.refetch()}
              >
                <ArrowsClockwiseIcon className="size-3.5" />
                Thử lại
              </Button>
            </div>
          </Alert>
        ) : (
          <div className="grid max-w-xl gap-5">
            {!account ? (
              <p className="rounded-lg border border-dashed border-border bg-muted/20 px-3 py-2 text-xs text-muted-foreground">
                Quán chưa cấu hình tài khoản nhận tiền. Điền thông tin bên dưới và bật VietQR để sử dụng thanh toán
                chuyển khoản.
              </p>
            ) : null}

            <div className="space-y-2">
              <Label htmlFor="settings-bank-bin">Mã BIN ngân hàng</Label>
              <Input
                id="settings-bank-bin"
                value={bankBin}
                onChange={(event) => setBankBin(event.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="Ví dụ: 970436"
                inputMode="numeric"
                autoComplete="off"
                maxLength={6}
                disabled={updateMutation.isPending}
              />
              <p className="text-xs text-muted-foreground">Mã BIN gồm 6 chữ số của ngân hàng nhận tiền.</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="settings-bank-account-number">Số tài khoản</Label>
              <Input
                id="settings-bank-account-number"
                value={accountNumber}
                onChange={(event) => setAccountNumber(event.target.value.replace(/\D/g, '').slice(0, 19))}
                placeholder="Ví dụ: 0123456789"
                inputMode="numeric"
                autoComplete="off"
                maxLength={19}
                disabled={updateMutation.isPending}
              />
              <p className="text-xs text-muted-foreground">Số tài khoản gồm 6–19 chữ số, không chứa khoảng trắng.</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="settings-bank-account-holder">Tên chủ tài khoản</Label>
              <Input
                id="settings-bank-account-holder"
                value={accountHolderName}
                onChange={(event) => setAccountHolderName(event.target.value)}
                placeholder="Ví dụ: NGUYEN VAN A"
                autoComplete="off"
                maxLength={120}
                disabled={updateMutation.isPending}
              />
              <p className="text-xs text-muted-foreground">Tên in trên thẻ hoặc tài khoản ngân hàng của quán.</p>
            </div>

            <div className="flex items-center justify-between gap-4 rounded-lg border border-border/60 bg-muted/20 p-4">
              <div className="space-y-0.5">
                <Label htmlFor="settings-vietqr-enabled" className="text-sm font-medium">
                  Bật nhận thanh toán VietQR
                </Label>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Khi tắt, nhân viên không thể tạo mã QR mới cho phiên đang mở.
                </p>
              </div>
              <Switch
                id="settings-vietqr-enabled"
                checked={isEnabled}
                onCheckedChange={setIsEnabled}
                disabled={updateMutation.isPending}
              />
            </div>

            {formError ? (
              <p className="text-xs font-medium text-destructive" role="alert">
                {formError}
              </p>
            ) : null}
          </div>
        )}
      </SettingsSection>
    </form>
  )
}
