import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { ChevronRight, LogOut } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { streakApi } from '../../services/streakApi';
import { useStreak } from '../../hooks/useStreak';
import { useClaim } from '../../hooks/useClaim';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { flame } from '../../assets';
import { streakLabel } from '../../utils/format';
import StreakLoader from '../../components/StreakLoader';
import StreakSkeleton from '../../components/StreakSkeleton';
import ErrorState from '../../components/ErrorState';
import ResetBanner from '../../components/ResetBanner';
import StreakHeader from '../../components/StreakHeader';
import HeroBanner from '../../components/HeroBanner';
import StreakStats from '../../components/StreakStats';
import UltimateReward from '../../components/UltimateReward';
import RewardGrid from '../../components/RewardGrid';
import WhyStreak from '../../components/WhyStreak';
import TrustFooter from '../../components/TrustFooter';
import DevTimeTravel from '../../components/DevTimeTravel';
import styles from './DailyStreak.module.css';

// Modals are loaded on demand (framer-motion stays out of the first-paint bundle).
const ClaimModal = lazy(() => import('../../components/ClaimModal'));
const HistoryModal = lazy(() => import('../../components/HistoryModal'));

const MIN_LOADER_MS = 800; // show the branded loader long enough to register

/** Page shell: Bootstrap `container` supplies the responsive max-widths and side gutters. */
function Shell({ children }) {
  return (
    <main className={`${styles.page} py-3 py-md-4`}>
      <div className="container">{children}</div>
    </main>
  );
}

export default function DailyStreakPage() {
  const { user, logout } = useAuth();
  const { data, receivedAt, error, refetch, retry } = useStreak();
  const claim = useClaim(refetch);
  const isMobile = useMediaQuery('(max-width: 767.98px)');
  const [loaderDone, setLoaderDone] = useState(false);
  const [calendarOpen, setCalendarOpen] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setLoaderDone(true), MIN_LOADER_MS);
    return () => clearTimeout(t);
  }, []);

  /**
   * Timer reached zero (spec section 48). Never assume "timer = 0 -> claim allowed":
   * ask the backend with GET /daily-streak/status, and only when it confirms the day is no
   * longer locked, load the full state so the UI can change to "Claim Reward". If the server
   * still says LOCKED (e.g. our estimate was a moment early) nothing changes and the countdown
   * asks again a few seconds later.
   */
  const onCountdownFinish = useCallback(async () => {
    try {
      const status = await streakApi.getStatus();
      if (status.canClaim || status.wasReset || status.todayStatus !== 'LOCKED') await refetch();
    } catch {
      await refetch(); // could not reach the status endpoint: fall back to the full state
    }
  }, [refetch]);

  // 1) branded loader  2) skeleton while the API responds  3) the real page
  if (!loaderDone) return <StreakLoader />;

  if (!data) {
    return (
      <Shell>
        <div className={styles.frame}>{error ? <ErrorState message={error} onRetry={retry} /> : <StreakSkeleton />}</div>
      </Shell>
    );
  }

  const { streak, stats, ultimateReward, rewards, wallet, serverTime } = data;
  const clock = { serverTime, receivedAt };
  const dividerText = streak.canClaim ? "Claim today's reward to keep your streak!" : 'Come back tomorrow for more rewards!';

  return (
    <Shell>
      <div className={`${styles.frame} d-flex flex-column gap-3`}>
        <StreakHeader currentStreak={streak.currentStreak} balance={wallet.VES} onOpenCalendar={() => setCalendarOpen(true)} />

        {error && (
          <div className={`${styles.inlineError} d-flex align-items-center flex-wrap gap-2`} role="alert">
            <span>{error}</span>
            <button type="button" className="btn btn-sm" onClick={retry}>Retry</button>
          </div>
        )}

        {streak.wasReset && <ResetBanner missedDay={streak.missedDay} />}

        {isMobile ? (
          <>
            <HeroBanner variant="mobile" />
            <section className={`${styles.panel} d-flex flex-column gap-2 p-2`} aria-label="Your streak">
              <div className="d-flex align-items-center justify-content-between gap-2">
                <span className={styles.pill}>
                  <img src={flame} alt="" /> {streakLabel(streak.currentStreak)}
                </span>
                <button type="button" className={styles.calLink} onClick={() => setCalendarOpen(true)}>
                  Streak Calendar <ChevronRight size={16} strokeWidth={2.4} />
                </button>
              </div>
              <StreakStats stats={stats} />
              <UltimateReward reward={ultimateReward} compact />
            </section>
          </>
        ) : (
          // Bootstrap grid: full width on tablet; 7/12 + 5/12 from the lg breakpoint (992px).
          <div className="row g-3 g-lg-4">
            <div className="col-12 col-lg-7 d-flex">
              <HeroBanner variant="desktop">
                <StreakStats stats={stats} />
              </HeroBanner>
            </div>
            <div className="col-12 col-lg-5 d-flex">
              <UltimateReward reward={ultimateReward} />
            </div>
          </div>
        )}

        <div className={`${styles.divider} d-flex align-items-center justify-content-center gap-2 text-center`}>
          <span aria-hidden="true">✦</span>
          <p className="m-0">{dividerText}</p>
          <span aria-hidden="true">✦</span>
        </div>

        <RewardGrid cards={rewards} clock={clock} busy={claim.isBusy} onClaim={claim.start} onCountdownFinish={onCountdownFinish} />

        <WhyStreak mobile={isMobile} />
        <TrustFooter />
      </div>

      <div className={`${styles.session} d-flex align-items-center justify-content-between flex-wrap gap-2 mt-3`}>
        <span>Signed in as {user?.email}</span>
        <button type="button" className="d-inline-flex align-items-center gap-2" onClick={logout}>
          <LogOut size={14} /> Log out
        </button>
      </div>

      {import.meta.env.DEV && <DevTimeTravel onChange={refetch} />}

      <Suspense fallback={null}>
        <ClaimModal claim={claim} />
        {calendarOpen && <HistoryModal onClose={() => setCalendarOpen(false)} />}
      </Suspense>
    </Shell>
  );
}
