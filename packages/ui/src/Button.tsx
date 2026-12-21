import type { ButtonHTMLAttributes } from 'react'

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'ghost' | 'quiet'
}

export function Button({ variant = 'ghost', className = '', ...rest }: Props) {
  return <button className={`btn btn-${variant} ${className}`.trim()} {...rest} />
}
