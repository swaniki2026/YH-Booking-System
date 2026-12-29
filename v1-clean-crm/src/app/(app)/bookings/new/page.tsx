import { BookingForm } from "@/components/bookings/booking-form";
import { getColours, getDocumentRules, getFinanciers, getVehicleModels } from "@/lib/master-data";

export default async function NewBookingPage() {
  const [models, colours, financiers, rules] = await Promise.all([
    getVehicleModels(), getColours(), getFinanciers(), getDocumentRules(),
  ]);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="m-0 text-lg font-bold text-heading">New booking</h1>
        <p className="m-0 text-[11px] text-muted">All fields configurable · draft saved on submit</p>
      </div>
      <BookingForm models={models} colours={colours} financiers={financiers}
        limits={Object.fromEntries(rules.map((r) => [String(r.category), Number(r.size_limit_kb)]))} />
    </div>
  );
}
