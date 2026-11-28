import RewardCard from './RewardCard';
import styles from './RewardGrid.module.css';

/**
 * Renders the cards in the order/state the backend returns them, on the Bootstrap grid:
 *   < 376px  : col-6          2 per row (Day 7 col-12)
 *   376-767px: see RewardGrid.module.css (design: 4 cards then 3 with a wider Day 7)
 *   >= 768px : col-md-3       4 per row (Day 7 col-md-6)
 *   >= 992px : col-lg         7 equal columns
 */
export default function RewardGrid({ cards, clock, busy, onClaim, onCountdownFinish }) {
  return (
    <div className={`row g-2 g-md-3 g-lg-2 ${styles.grid}`} role="list">
      {cards.map((card) => {
        const ultimate = card.reward.assetType === 'crown';
        const col = ultimate ? 'col-12 col-md-6 col-lg' : 'col-6 col-md-3 col-lg';
        return (
          <div key={card.day} className={`${col} d-flex ${styles.cell} ${ultimate ? styles.last : ''}`} role="listitem">
            <RewardCard card={card} clock={clock} busy={busy} onClaim={onClaim} onCountdownFinish={onCountdownFinish} />
          </div>
        );
      })}
    </div>
  );
}
