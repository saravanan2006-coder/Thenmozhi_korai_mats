import type { ReactElement, ReactNode, SVGProps } from 'react'

/**
 * A tiny, dependency-free icon set.
 *
 * All icons are decorative, so they render `aria-hidden` by default; the text
 * next to each one carries the meaning. Stroke-based, 1.6px, 24px grid, so they
 * sit consistently next to body copy. `currentColor` means they inherit the
 * surrounding text colour and therefore keep contrast for free.
 */
type IconProps = SVGProps<SVGSVGElement>

function Svg({ children, ...props }: IconProps & { children: ReactNode }): ReactElement {
  return (
    <svg
      width={20}
      height={20}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      {children}
    </svg>
  )
}

export function ArrowRight(props: IconProps): ReactElement {
  return (
    <Svg {...props}>
      <path d="M5 12h14" />
      <path d="m13 6 6 6-6 6" />
    </Svg>
  )
}

export function Truck(props: IconProps): ReactElement {
  return (
    <Svg {...props}>
      <path d="M3 7h10.5v9H3z" />
      <path d="M13.5 10.5H17l3.5 3.5V16h-7z" />
      <circle cx="7" cy="18" r="1.6" />
      <circle cx="17.5" cy="18" r="1.6" />
    </Svg>
  )
}

export function Ruler(props: IconProps): ReactElement {
  return (
    <Svg {...props}>
      <path d="m3 16 5-5 4 4-5 5a2.1 2.1 0 0 1-3 0l-1-1a2.1 2.1 0 0 1 0-3Z" />
      <path d="m9 10 3-3 4 4-3 3" />
      <path d="m14 5 6-2-2 6-3-1z" />
      <path d="m7 12 1.5 1.5M9.5 9.5 11 11" />
    </Svg>
  )
}

export function Expand(props: IconProps): ReactElement {
  return (
    <Svg {...props}>
      <path d="M4 9V4h5" />
      <path d="M20 15v5h-5" />
      <path d="M9 4 4 9" />
      <path d="m20 20-5-5" />
      <path d="M4 20v-5h5" />
      <path d="M20 4v5h-5" />
      <path d="m4 20 5-5" />
    </Svg>
  )
}

export function ShieldCheck(props: IconProps): ReactElement {
  return (
    <Svg {...props}>
      <path d="M12 3l7 3v5c0 4.4-3 8-7 10-4-2-7-5.6-7-10V6z" />
      <path d="m9 12 2 2 4-4" />
    </Svg>
  )
}

export function MapPin(props: IconProps): ReactElement {
  return (
    <Svg {...props}>
      <path d="M12 21s6-5.2 6-10a6 6 0 1 0-12 0c0 4.8 6 10 6 10Z" />
      <circle cx="12" cy="11" r="2.2" />
    </Svg>
  )
}

export function Phone(props: IconProps): ReactElement {
  return (
    <Svg {...props}>
      <path d="M6.5 3h3l1.5 4-2 1.5a11 11 0 0 0 6.5 6.5L17 13l4 1.5v3A2.5 2.5 0 0 1 18.5 20C10.5 20 4 13.5 4 5.5A2.5 2.5 0 0 1 6.5 3Z" />
    </Svg>
  )
}

export function Mail(props: IconProps): ReactElement {
  return (
    <Svg {...props}>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m4 7 8 6 8-6" />
    </Svg>
  )
}

export function Clock(props: IconProps): ReactElement {
  return (
    <Svg {...props}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 1.8" />
    </Svg>
  )
}

export function Chat(props: IconProps): ReactElement {
  return (
    <Svg {...props}>
      <path d="M20.5 11.5a8 8 0 0 1-11.8 7.1L4 20l1.4-4.7A8 8 0 1 1 20.5 11.5Z" />
      <path d="M9 10h6M9 13h4" />
    </Svg>
  )
}

export function Bag(props: IconProps): ReactElement {
  return (
    <Svg {...props}>
      <path d="M5 8h14l-1 12H6z" />
      <path d="M9 8V6.5a3 3 0 0 1 6 0V8" />
    </Svg>
  )
}

export function Leaf(props: IconProps): ReactElement {
  return (
    <Svg {...props}>
      <path d="M4.5 19.5C4 12 9 5 20 4c-.6 11-6.5 16-14.5 15.5Z" />
      <path d="M4.5 19.5C7.5 15 11 11.5 16 8.5" />
    </Svg>
  )
}

export function Check(props: IconProps): ReactElement {
  return (
    <Svg {...props}>
      <path d="m5 12.5 4.5 4.5L19 7" />
    </Svg>
  )
}
