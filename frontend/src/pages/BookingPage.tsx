import { PageHeader } from '../components/PageHeader';
import { BookingSection, type StayQuery } from '../components/BookingSection';

interface BookingPageProps {
  onNavigateHome: () => void;
  selectedRoomId: string;
  onSelectRoomId: (roomId: string) => void;
  prefilledNote: string;
  stayQuery?: StayQuery | null;
}

export function BookingPage({
  onNavigateHome,
  selectedRoomId,
  onSelectRoomId,
  prefilledNote,
  stayQuery,
}: BookingPageProps) {
  return (
    <div>
      <PageHeader
        eyebrow="Reservations"
        title={
          <>
            Book Your <span className="italic text-olive">Stay</span>
          </>
        }
        titleLabel="Book Your Stay"
        description="Breakfast, free WiFi, and free on-site parking are available, and airport transfers can be arranged on request."
        onNavigateHome={onNavigateHome}
        currentPageLabel="Book Your Stay"
      />

      <BookingSection
        showHeader={false}
        selectedRoomId={selectedRoomId}
        onSelectRoomId={onSelectRoomId}
        prefilledNote={prefilledNote}
        stayQuery={stayQuery}
      />
    </div>
  );
}
