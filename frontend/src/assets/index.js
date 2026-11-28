import coin from './rewards/coin.webp';
import giftBox from './rewards/gift-box.webp';
import amazonCard from './rewards/amazon-card.webp';
import crown from './rewards/crown.webp';
import heroGift from './rewards/hero-gift.webp';
import heroCrown from './rewards/hero-crown.webp';
import heroMobile from './rewards/hero-mobile.webp';
import flame from './rewards/flame.webp';
import whyStayActive from './rewards/why-stay-active.webp';
import whyBiggerStreak from './rewards/why-bigger-streak.webp';
import whyExclusive from './rewards/why-exclusive.webp';
import whyTrust from './rewards/why-trust.webp';

/**
 * Reward images keyed by the `assetType` the BACKEND sends (StreakReward.assetType).
 * An image file is not a business value, so bundling it in the frontend is allowed;
 * which reward uses which image is still decided by the backend.
 */
export const rewardAssets = {
  coin,
  'gift-box': giftBox,
  'amazon-card': amazonCard,
  crown,
};

export const heroAssets = { heroGift, heroCrown, heroMobile };

export const whyAssets = {
  stayActive: whyStayActive,
  biggerStreak: whyBiggerStreak,
  exclusive: whyExclusive,
  trust: whyTrust,
};

export { flame };
