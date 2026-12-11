'use client'

import { forwardRef, type KeyboardEvent } from 'react'
import TextInput, { type TextInputProps } from './text'

export interface SearchInputProps extends Omit<TextInputProps, 'leftIcon' | 'rightSlot' | 'type'> {
  /** Gọi khi bấm Enter, nhận giá trị đang nhập */
  onSearch?: (value: string) => void
}

const SearchInput = forwardRef<HTMLInputElement, SearchInputProps>(function SearchInput(
  { onSearch, onKeyDown, placeholder = 'Tìm kiếm...', ...rest },
  ref,
) {
  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    onKeyDown?.(e)
    if (e.key === 'Enter' && onSearch) onSearch(e.currentTarget.value)
  }
  return (
    <TextInput
      ref={ref}
      type="text"
      role="searchbox"
      enterKeyHint="search"
      leftIcon="search"
      placeholder={placeholder}
      onKeyDown={handleKeyDown}
      {...rest}
    />
  )
})

export default SearchInput
