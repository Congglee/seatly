import { CircleNotchIcon } from '@phosphor-icons/react/dist/csr/CircleNotch'
import { Button } from '@/components/ui/button'
import type { ComponentProps } from 'react'

export interface SubmitButtonProps extends ComponentProps<typeof Button> {
  isLoading?: boolean
}

export default function SubmitButton({ children, isLoading = false, disabled, ...props }: SubmitButtonProps) {
  return (
    <Button
      type="submit"
      disabled={disabled || isLoading}
      aria-busy={isLoading}
      aria-disabled={disabled || isLoading}
      {...props}
    >
      {isLoading ? (
        <>
          <CircleNotchIcon className="size-4 animate-spin" aria-hidden />
          {children}
        </>
      ) : (
        children
      )}
    </Button>
  )
}
