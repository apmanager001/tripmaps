/**
 * Which user fields may leave the server.
 *
 * SAFE_USER_SELECT – never includes secrets (password, reset/verification tokens,
 *   payment and OAuth ids). Use it for every query whose result is sent to a client.
 * toPublicUser – additionally strips the owner's private details (email, settings,
 *   subscription) unless the viewer is that user.
 */
const SAFE_USER_SELECT =
  "-password -resetPasswordToken -resetPasswordExpires -emailVerificationToken -emailVerificationExpires -stripeCustomerId -subscriptionId -oauthId";

const PRIVATE_FIELDS = [
  "email",
  "emailPrivate",
  "emailVerified",
  "alertSettings",
  "subscriptionStatus",
  "currentPeriodEnd",
  "lastPaymentDate",
  "oauthProvider",
  "updated_at",
];

function toPublicUser(user, viewerId) {
  if (!user) return user;
  const obj = user.toObject ? user.toObject() : { ...user };
  const isSelf = viewerId && obj._id && obj._id.toString() === viewerId.toString();
  if (!isSelf) for (const f of PRIVATE_FIELDS) delete obj[f];
  return obj;
}

module.exports = { SAFE_USER_SELECT, toPublicUser };
