'use client'

import type { GuestMenuItemType } from '@seatly/shared'
import { useState } from 'react'

export interface GuestCartOption {
  id: string
  name: string
}

export interface GuestCartLine {
  key: string
  menuItemId: string
  name: string
  priceVnd: number
  imageUrl: string | null
  prepMinutes: number
  quantity: number
  note: string
  options: GuestCartOption[]
}

export interface AddGuestCartLineInput {
  dish: GuestMenuItemType
  optionIds: string[]
  note: string
  quantity: number
}

const buildGuestCartLineKey = (dishId: string, optionIds: string[], note: string) => {
  return `${dishId}|${[...optionIds].sort().join(',')}|${note.trim()}`
}

export const useGuestCart = () => {
  const [lines, setLines] = useState<GuestCartLine[]>([])

  const addLine = ({ dish, optionIds, note, quantity }: AddGuestCartLineInput) => {
    const trimmedNote = note.trim()
    const selectedOptionIds = new Set(optionIds)
    const selectedOptions = dish.options
      .filter((option) => selectedOptionIds.has(option.id))
      .map((option) => ({
        id: option.id,
        name: option.name,
      }))
    const key = buildGuestCartLineKey(
      dish.id,
      selectedOptions.map((option) => option.id),
      trimmedNote,
    )

    setLines((current) => {
      const existingLine = current.find((line) => line.key === key)

      if (existingLine) {
        return current.map((line) =>
          line.key === key
            ? {
                ...line,
                quantity: line.quantity + quantity,
              }
            : line,
        )
      }

      return [
        ...current,
        {
          key,
          menuItemId: dish.id,
          name: dish.name,
          priceVnd: dish.priceVnd,
          imageUrl: dish.imageUrl,
          prepMinutes: dish.prepMinutes,
          quantity,
          note: trimmedNote,
          options: selectedOptions,
        },
      ]
    })
  }

  const updateQuantity = (key: string, quantity: number) => {
    setLines((current) => {
      if (quantity <= 0) {
        return current.filter((line) => line.key !== key)
      }

      return current.map((line) =>
        line.key === key
          ? {
              ...line,
              quantity,
            }
          : line,
      )
    })
  }

  const removeLine = (key: string) => {
    setLines((current) => current.filter((line) => line.key !== key))
  }

  const clearCart = () => {
    setLines([])
  }

  const totalItems = lines.reduce((total, line) => total + line.quantity, 0)
  const totalPrice = lines.reduce((total, line) => total + line.priceVnd * line.quantity, 0)

  return {
    lines,
    totalItems,
    totalPrice,
    addLine,
    updateQuantity,
    removeLine,
    clearCart,
  }
}
