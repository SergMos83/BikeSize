import FrameFeedbackButton from './FrameFeedbackButton';
import StarsDonationCard from './StarsDonationCard';

/** Bottom-of-page support area: Stars donations plus the author contact action. */
export function SupportFooter() {
  return (
    <footer className="space-y-2 pt-2">
      <StarsDonationCard />
      <FrameFeedbackButton />
    </footer>
  );
}

export default SupportFooter;
