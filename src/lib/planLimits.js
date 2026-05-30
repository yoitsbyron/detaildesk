export const FREE_LIMITS = {
  clients:   5,
  bookings:  10,
  estimates: 5,
}

export const PRO_FEATURES = {
  conditionReports: true,
  jobPhotos:        true,
  shareableEstimates: true,
  publicBookingLink:  true,
  emailInvoices:      true,
}

export function isProFeatureGated(plan, feature) {
  return plan !== 'pro' && feature in PRO_FEATURES
}

export function isCountLimitReached(plan, resource, currentCount) {
  if (plan === 'pro') return false
  return currentCount >= FREE_LIMITS[resource]
}
