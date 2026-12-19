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

interface GuestCartState {
  lines: GuestCartLine[]
  optionDrafts: Record<string, string[]>
}

const MAX_LINE_QUANTITY = 99
const MAX_LINE_NOTE_LENGTH = 200

const mapSelectedOptions = (dish: GuestMenuItemType, optionIds: string[]) => {
  const selectedOptionIds = new Set(optionIds)

  return dish.options
    .filter((option) => selectedOptionIds.has(option.id))
    .map((option) => ({ id: option.id, name: option.name }))
}

const withoutOptionDraft = (optionDrafts: Record<string, string[]>, dishId: string) => {
  const nextDrafts = { ...optionDrafts }
  delete nextDrafts[dishId]
  return nextDrafts
}

export const useGuestCart = () => {
  const [state, setState] = useState<GuestCartState>({ lines: [], optionDrafts: {} })
  const { lines, optionDrafts } = state

  const changeDishQuantity = (dish: GuestMenuItemType, delta: number) => {
    setState((current) => {
      const existingLine = current.lines.find((line) => line.menuItemId === dish.id)

      if (!existingLine) {
        if (delta <= 0) return current

        const newLine: GuestCartLine = {
          key: dish.id,
          menuItemId: dish.id,
          name: dish.name,
          priceVnd: dish.priceVnd,
          imageUrl: dish.imageUrl,
          prepMinutes: dish.prepMinutes,
          quantity: Math.min(MAX_LINE_QUANTITY, delta),
          note: '',
          options: mapSelectedOptions(dish, current.optionDrafts[dish.id] ?? []),
        }

        return {
          lines: [...current.lines, newLine],
          optionDrafts: withoutOptionDraft(current.optionDrafts, dish.id),
        }
      }

      const nextQuantity = Math.min(MAX_LINE_QUANTITY, existingLine.quantity + delta)

      if (nextQuantity <= 0) {
        return {
          lines: current.lines.filter((line) => line.menuItemId !== dish.id),
          optionDrafts: withoutOptionDraft(current.optionDrafts, dish.id),
        }
      }

      return {
        ...current,
        lines: current.lines.map((line) => (line.menuItemId === dish.id ? { ...line, quantity: nextQuantity } : line)),
      }
    })
  }

  const setDishOptionIds = (dish: GuestMenuItemType, optionIds: string[]) => {
    setState((current) => {
      const existingLine = current.lines.find((line) => line.menuItemId === dish.id)

      if (existingLine) {
        return {
          ...current,
          lines: current.lines.map((line) =>
            line.menuItemId === dish.id ? { ...line, options: mapSelectedOptions(dish, optionIds) } : line,
          ),
        }
      }

      return {
        ...current,
        optionDrafts: {
          ...current.optionDrafts,
          [dish.id]: optionIds,
        },
      }
    })
  }

  const setLineNote = (key: string, note: string) => {
    const nextNote = note.slice(0, MAX_LINE_NOTE_LENGTH)

    setState((current) => ({
      ...current,
      lines: current.lines.map((line) => (line.key === key ? { ...line, note: nextNote } : line)),
    }))
  }

  const updateQuantity = (key: string, quantity: number) => {
    setState((current) => {
      if (quantity <= 0) {
        const line = current.lines.find((item) => item.key === key)
        if (!line) return current

        return {
          lines: current.lines.filter((item) => item.key !== key),
          optionDrafts: withoutOptionDraft(current.optionDrafts, line.menuItemId),
        }
      }

      const nextQuantity = Math.min(MAX_LINE_QUANTITY, quantity)

      return {
        ...current,
        lines: current.lines.map((line) => (line.key === key ? { ...line, quantity: nextQuantity } : line)),
      }
    })
  }

  const removeLine = (key: string) => {
    setState((current) => {
      const line = current.lines.find((item) => item.key === key)
      if (!line) return current

      return {
        lines: current.lines.filter((item) => item.key !== key),
        optionDrafts: withoutOptionDraft(current.optionDrafts, line.menuItemId),
      }
    })
  }

  const clearCart = () => {
    setState({ lines: [], optionDrafts: {} })
  }

  const getDishQuantity = (dishId: string) => {
    return lines.find((line) => line.menuItemId === dishId)?.quantity ?? 0
  }

  const getDishOptionIds = (dishId: string) => {
    const line = lines.find((item) => item.menuItemId === dishId)
    if (line) return line.options.map((option) => option.id)
    return optionDrafts[dishId] ?? []
  }

  const totalItems = lines.reduce((total, line) => total + line.quantity, 0)
  const totalPrice = lines.reduce((total, line) => total + line.priceVnd * line.quantity, 0)

  return {
    lines,
    totalItems,
    totalPrice,
    changeDishQuantity,
    setDishOptionIds,
    setLineNote,
    updateQuantity,
    removeLine,
    clearCart,
    getDishQuantity,
    getDishOptionIds,
  }
}
