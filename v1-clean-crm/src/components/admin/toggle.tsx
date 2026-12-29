import { setAdminFlag } from "@/app/actions/admin-extra";
import { cn } from "@/lib/utils";

type ToggleProps = {
  on?: boolean;
  label?: string;
  table: string;
  id: string | number;
  field: string;
};

export function Toggle({ on = false, label, table, id, field }: ToggleProps) {
  return (
    <form action={setAdminFlag} className="flex justify-center">
      <input type="hidden" name="table" value={table} />
      <input type="hidden" name="id" value={String(id)} />
      <input type="hidden" name="field" value={field} />
      <input type="hidden" name="value" value={on ? "false" : "true"} />
      <button
        type="submit"
        className={cn("switch", on && "on")}
        aria-label={label ?? `${field} toggle`}
        aria-pressed={on}
        title={label ?? field}
      />
    </form>
  );
}
