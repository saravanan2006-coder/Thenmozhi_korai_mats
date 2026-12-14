/**
 * Copy used in more than one place.
 *
 * English is the first locale. Tamil-ready structure: every string the chrome
 * needs is here, so adding `ta` is a translation pass, not a refactor. Longer
 * page copy lives next to the page that uses it.
 *
 * Hard rules (docs/claims-policy.md): no manufacturing description, no tax
 * wording, no superlatives, no invented reviews or urgency.
 */

export const NAV_LINKS = [
  { href: '/shop', label: 'Shop mats' },
  { href: '/custom-size', label: 'Custom size' },
  { href: '/size-guide', label: 'Size guide' },
  { href: '/#how-it-works', label: 'How ordering works' },
] as const

export const FOOTER_LINKS = [
  { href: '/shop', label: 'All mats' },
  { href: '/custom-size', label: 'Custom size' },
  { href: '/size-guide', label: 'Size guide' },
  { href: '/#how-it-works', label: 'How ordering works' },
] as const

/**
 * Confirmed shop details from the owner. These are facts, not claims, so they
 * can appear exactly as given. The WhatsApp number and phone number are the
 * same line; email is the shop inbox Sabarinathan monitors.
 */
export const CONTACT = {
  phoneDisplay: '+91 84895 78265',
  phoneHref: 'tel:+918489578265',
  whatsappHref: 'https://wa.me/918489578265',
  email: 'thenmozhikoraiwefts21@gmail.com',
  emailHref: 'mailto:thenmozhikoraiwefts21@gmail.com',
  city: 'Villupuram, Tamil Nadu',
  hours: 'Open 9am – 7pm',
} as const

export const SITE_COPY = {
  skipToContent: 'Skip to content',
  developmentBadge: 'Development build',
  photoComingSoon: 'Photo coming soon',
  deliveryNote: 'Delivery charges depend on your pincode and are shown before you pay.',
  paymentNote: 'Pay by UPI from any UPI app.',
  careNote: 'Wipe with a damp cloth, dry in the shade, and roll the mat to store it.',
  pricesNote: 'All prices are in Indian rupees.',
  measurementsNote: 'Sizes are listed in both feet and centimetres.',
  customSizeNote:
    'If a standard size does not fit, enter your own measurements. The price is calculated from the same per-square-foot rate the shop uses, and shown before you order.',
  noResults: 'No mats match these filters.',
  clearFilters: 'Clear filters',
} as const
