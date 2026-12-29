import { getNotificationSettings, saveNotificationSettings, sendTestNotification } from "@/app/actions/admin-extra";

export const dynamic = "force-dynamic";

const EVENTS = [
  "Task assigned", "Submitted to Accounts", "Returned / clarification requested",
  "Accounts clearance approved", "Data Entry documents completed", "RTO / tax task created",
  "Tax receipt pending / uploaded", "PDI eligible / failed / ready", "HSRP request / plate received",
  "Booking Ready for Delivery", "SLA reminder / breach / escalation",
];

const RECIPIENTS = ["Assigned user", "Owner group", "Management", "Accounts", "CEO / Admin"];

function slug(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
}

export default async function AdminNotificationsPage() {
  const settings = await getNotificationSettings();
  const saved = new Map(settings.events.map((event) => [event.event, event]));

  return (
    <div className="space-y-3">
      <div>
        <h1 className="m-0 text-xl font-bold text-heading">Notifications</h1>
        <p className="mb-0 mt-1 text-xs text-muted">In-app notifications only · delivered live to the webapp and the header bell with an unread counter</p>
      </div>

      <section className="card">
        <div className="flex flex-wrap justify-between gap-3">
          <div>
            <div className="eyebrow">Channel</div>
            <h2 className="mt-1 text-base font-bold text-heading">In-app notifications</h2>
            <div className="mt-1 text-[11px] text-muted">New task assignments and stage updates appear immediately in the app and on the bell in the top header.</div>
          </div>
          <form action={sendTestNotification}>
            <button className="btn primary sm" type="submit">Send test notification</button>
          </form>
        </div>
      </section>

      <form action={saveNotificationSettings} className="adminStack">
        <section className="card">
          <div className="mb-3 flex justify-between">
            <h2 className="m-0 text-base font-bold text-heading">Event rules</h2>
            <span className="text-[11px] text-muted">Toggle per event · recipients configurable</span>
          </div>
          <div className="tablewrap">
            <table>
              <thead><tr><th>Event</th><th>In-app</th><th>Recipients</th></tr></thead>
              <tbody>
                {EVENTS.map((event) => {
                  const key = slug(event);
                  const stored = saved.get(key);
                  return (
                    <tr key={event} className="row-done">
                      <td>
                        <b>{event}</b>
                        <input type="hidden" name="event_name" value={key} />
                      </td>
                      <td><input type="checkbox" name={`event_enabled_${key}`} defaultChecked={stored ? stored.enabled : true} aria-label={`Enable ${event}`} /></td>
                      <td>
                        <select name={`recipient_${key}`} className="slaInput !w-[150px]" defaultValue={stored?.recipient ?? "Assigned user"}>
                          {[...new Set([stored?.recipient ?? "Assigned user", ...RECIPIENTS])].map((recipient) => <option key={recipient}>{recipient}</option>)}
                        </select>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section className="card">
          <div className="eyebrow">Quiet hours &amp; recipients</div>
          <hr className="my-3 border-line-soft" />
          <div className="grid gap-3 md:grid-cols-3">
            <div className="field"><label>Quiet hours start</label><input type="time" name="quiet_start" className="input" defaultValue={settings.quietStart} /></div>
            <div className="field"><label>Quiet hours end</label><input type="time" name="quiet_end" className="input" defaultValue={settings.quietEnd} /></div>
            <div className="field"><label>Escalation recipients</label><input name="recipients" className="input" defaultValue={settings.recipients} placeholder="Management" /></div>
          </div>
          <div className="amberbox mt-4">Notifications never include customer documents or full personal details. Sensitive stage actions require an online, authenticated user. There is no daily cap on alerts.</div>
        </section>

        <section className="card"><button className="btn primary" type="submit">Save notification settings</button></section>
      </form>
    </div>
  );
}
