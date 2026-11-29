import { cn } from '../lib/cn'

type BrandMarkProps = {
  size?: number
  className?: string
}

export function BrandMark({ size = 28, className }: BrandMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 28 28"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={cn('shrink-0', className)}
    >
      <rect width="28" height="28" rx="6" fill="#102F2A" />
      <path
        d="M8.5 20.5V7.5H14.2C16.95 7.5 18.75 9.15 18.75 11.6C18.75 13.55 17.6 14.95 15.65 15.45L19.5 20.5H16.2L12.75 15.8H11.2V20.5H8.5ZM11.2 13.55H14.05C15.4 13.55 16.15 12.8 16.15 11.6C16.15 10.4 15.4 9.7 14.05 9.7H11.2V13.55Z"
        fill="#F5F6F2"
      />
      <path
        d="M17.5 7.5L20.5 7.5L18.5 9.5H16.5L17.5 7.5Z"
        fill="#65BCA6"
      />
    </svg>
  )
}
