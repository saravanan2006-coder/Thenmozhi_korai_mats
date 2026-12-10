/**
 * Review submission. Reviews are moderated before they appear and only a
 * verified purchase earns the "verified" badge. No review text is ever
 * generated or seeded: the site must not show reviews that a customer did not
 * write.
 */
import { z } from 'zod'

export const reviewSchema = z.object({
  productId: z.string().trim().min(1).max(120),
  variantId: z.string().trim().max(120).optional(),
  orderId: z.string().trim().max(120).optional(),
  authorName: z.string().trim().min(2).max(60),
  rating: z.number().int().min(1).max(5),
  title: z.string().trim().max(120).optional(),
  body: z.string().trim().min(10).max(4000),
  /** IDs returned by the photo upload endpoint; max 5, matching review_photo.sort_order. */
  mediaIds: z.array(z.string().uuid()).max(5).optional(),
  turnstileToken: z.string().min(1).max(2048),
})

export type ReviewInput = z.infer<typeof reviewSchema>

export const REVIEW_STATUSES = ['pending', 'approved', 'rejected'] as const
export type ReviewStatus = (typeof REVIEW_STATUSES)[number]
