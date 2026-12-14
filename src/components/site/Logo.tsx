import Image from "next/image"

// The TSMS logo (mark + "tsms" wordmark), made from "src/app/TSMS logo.png".
// "onDark" has a white wordmark, "onLight" a navy one.
const SOURCES = {
  onDark: "/brand/tsms-logo-compact-on-dark.png",
  onLight: "/brand/tsms-logo-compact-on-light.png",
} as const

export default function Logo({
  variant = "onDark",
  className = "h-10 w-auto",
  priority,
}: {
  variant?: keyof typeof SOURCES
  className?: string
  priority?: boolean
}) {
  return <Image src={SOURCES[variant]} alt="TSMS" width={480} height={157} priority={priority} className={className} />
}
