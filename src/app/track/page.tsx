import { LiveMapLoader } from "@/components/live-map-loader";

export const metadata = { title: "Live bus tracking · ECO Bus" };

type SearchParams = Promise<{ tripId?: string }>;

export default async function TrackPage({ searchParams }: { searchParams: SearchParams }) {
  const { tripId } = await searchParams;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-slate-900">Live bus tracking</h1>
        <p className="mt-1 text-slate-600">
          Positions come from the GPS device on each bus and refresh every few seconds.
        </p>
      </div>

      <LiveMapLoader tripId={tripId} />
    </div>
  );
}
