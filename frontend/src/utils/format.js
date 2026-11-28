/** Presentation-only helpers. No business values are computed here. */

export const streakLabel = (n) => `${n} Day Streak`;
export const streakHint = (n) => (n > 0 ? 'Keep it going!' : 'Start today!');

/** Big number on a reward card: "+10" for points, "₹5" for gift-card value. */
export const rewardValue = (reward) => (reward.currency === 'INR' ? `₹${reward.amount}` : `+${reward.amount}`);

export const formatDate = (iso) =>
  new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
