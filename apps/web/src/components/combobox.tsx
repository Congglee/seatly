'use client'

import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command'
import type { Option } from '@/constants/options'
import { cn } from '@/lib/utils'
import { CaretUpDownIcon } from '@phosphor-icons/react/dist/csr/CaretUpDown'
import { CheckIcon } from '@phosphor-icons/react/dist/csr/Check'
import { useState, type ComponentProps } from 'react'

interface ComboboxProps extends Omit<
  ComponentProps<typeof Button>,
  'children' | 'onChange' | 'placeholder' | 'role' | 'value'
> {
  onChange?: (value: string) => void
  options?: Option[]
  value?: string | null | undefined
  placeholder?: string
  emptyText?: string
  hasSearchCombobox?: boolean
  searchPlaceholder?: string
}

export default function Combobox({
  onChange,
  options = [],
  value,
  disabled,
  placeholder,
  emptyText,
  hasSearchCombobox,
  searchPlaceholder,
  ...triggerProps
}: ComboboxProps) {
  const [open, setOpen] = useState(false)

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          {...triggerProps}
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-haspopup="listbox"
          className={cn('h-10 w-full justify-between overflow-hidden', !value && 'text-muted-foreground')}
          disabled={disabled}
        >
          {value && options.find((option) => option.value === value)
            ? options.find((option) => option.value === value)?.label
            : placeholder}
          <CaretUpDownIcon className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-(--radix-popover-trigger-width) p-0" align="start">
        <Command>
          {hasSearchCombobox && <CommandInput placeholder={searchPlaceholder} />}
          <CommandList>
            <CommandEmpty>{emptyText}</CommandEmpty>
            <CommandGroup>
              {options.map((option) => (
                <CommandItem
                  value={option.label}
                  key={option.value}
                  onSelect={() => {
                    onChange?.(option.value)
                    setOpen(false)
                  }}
                >
                  <CheckIcon className={cn('mr-2 h-4 w-4', option.value === value ? 'opacity-100' : 'opacity-0')} />
                  {option.label}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
