import { GAME_PLAN_BATCHES } from '../game/roadmap';

interface GamePlanModalProps {
  onClose: () => void;
}

const STATUS_LABELS: Record<string, string> = {
  completed: 'Completed',
  in_progress: 'Active Build',
  planned: 'Upcoming',
};

export function GamePlanModal({ onClose }: GamePlanModalProps) {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 sm:p-6 bg-[#241c16]/50"
      role="dialog"
      aria-modal="true"
      aria-labelledby="game-plan-heading"
    >
      <div className="ink-card w-full max-w-2xl max-h-[86vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b-2 border-[#2b2119]/20">
          <div>
            <h2
              id="game-plan-heading"
              className="font-display text-2xl font-bold text-[#241c16] leading-tight"
            >
              Inkbound Arena Game Plan
            </h2>
            <p className="text-xs sm:text-sm text-[#615346] mt-0.5">
              Static Vite + React build · Ready for direct Netlify deployment
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Game Plan"
            className="ink-button-secondary px-4 py-2 text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            Close
          </button>
        </div>

        <div className="overflow-y-auto px-6 py-5 space-y-5">
          {GAME_PLAN_BATCHES.map((batch) => {
            const isActive = batch.status === 'in_progress';
            return (
              <section
                key={batch.batchNumber}
                className={`p-4 rounded-md border ${
                  isActive
                    ? 'bg-[#f4e8d1] border-[#a83c2b]'
                    : 'bg-[#f8f2e4] border-[#2b2119]/20'
                }`}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2 mb-1.5">
                  <h3 className="font-display text-lg font-bold text-[#241c16]">
                    Batch {batch.batchNumber}: {batch.title}
                  </h3>
                  <span
                    className={`text-xs font-semibold ${
                      isActive ? 'text-[#a83c2b]' : 'text-[#615346]'
                    }`}
                  >
                    {STATUS_LABELS[batch.status]}
                  </span>
                </div>

                <p className="text-sm text-[#4f4237] leading-relaxed mb-3">
                  {batch.summary}
                </p>

                <ul className="space-y-1 text-xs sm:text-sm text-[#3a2f26] list-disc pl-5">
                  {batch.deliverables.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}
