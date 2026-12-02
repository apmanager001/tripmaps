"use client";
import { Users, UserPlus, Map as MapIcon, MapPin, Images, Newspaper, Flag, Inbox, ArrowRight, CheckCircle2 } from "lucide-react";

const nf = new Intl.NumberFormat();

function Stat({ icon: Icon, label, value, hint }) {
  return (
    <div className="surface p-4">
      <div className="flex items-center gap-2 text-xs text-base-content/60 mb-2">
        <Icon size={14} /> {label}
      </div>
      <p className="text-2xl font-bold tracking-tight tabular-nums">{value == null ? "…" : nf.format(value)}</p>
      {hint && <p className="text-xs text-base-content/50 mt-0.5">{hint}</p>}
    </div>
  );
}

export default function AdminOverview({ overview: o, onGo }) {
  const pendingReports = o?.queue?.pendingReports ?? 0;
  const newMessages = o?.queue?.newMessages ?? 0;
  const allClear = o && pendingReports === 0 && newMessages === 0;

  return (
    <div className="space-y-8">
      <section>
        <h3 className="font-semibold mb-3">Needs attention</h3>
        {allClear ? (
          <div className="surface p-4 flex items-center gap-3 text-sm">
            <CheckCircle2 className="text-success" size={20} /> Nothing waiting – no open reports or new messages.
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 gap-3">
            {[
              { n: pendingReports, label: "photo reports to review", icon: Flag, to: "reports", tone: "text-warning bg-warning/15" },
              { n: newMessages, label: "new contact messages", icon: Inbox, to: "messages", tone: "text-info bg-info/15" },
            ].map(({ n, label, icon: Icon, to, tone }) => (
              <button
                key={to}
                onClick={() => onGo(to)}
                className="surface p-4 flex items-center gap-4 text-left hover:border-primary/40 transition-colors group"
              >
                <span className={`w-11 h-11 rounded-xl flex items-center justify-center ${tone}`}>
                  <Icon size={20} />
                </span>
                <span className="flex-1">
                  <span className="block text-2xl font-bold leading-none tabular-nums">{o ? n : "…"}</span>
                  <span className="text-sm text-base-content/70">{label}</span>
                </span>
                <ArrowRight size={16} className="text-base-content/40 group-hover:text-primary group-hover:translate-x-0.5 transition" />
              </button>
            ))}
          </div>
        )}
      </section>

      <section>
        <h3 className="font-semibold mb-3">People</h3>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Stat icon={Users} label="Users" value={o?.users?.total} hint={o ? `${nf.format(o.users.verified)} verified` : null} />
          <Stat icon={UserPlus} label="New users" value={o?.users?.new30d} hint="last 30 days" />
          <Stat icon={Newspaper} label="Newsletter" value={o?.subscribers} hint="subscribers" />
          <Stat icon={Users} label="Admins" value={o?.users?.admins} />
        </div>
      </section>

      <section>
        <h3 className="font-semibold mb-3">Content</h3>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Stat icon={MapIcon} label="Maps" value={o?.content?.maps} hint={o ? `${nf.format(o.content.publicMaps)} public` : null} />
          <Stat icon={MapPin} label="Places" value={o?.content?.places} />
          <Stat icon={Images} label="Photos" value={o?.content?.photos} />
          <Stat icon={Images} label="New photos" value={o?.content?.newPhotos30d} hint="last 30 days" />
        </div>
      </section>
    </div>
  );
}
