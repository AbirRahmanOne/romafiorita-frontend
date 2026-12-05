import { useEffect, useState, type ReactNode } from 'react';
import { Pill, Skeleton, EmptyState } from '@rf/ui';
import {
  useAreaMutation,
  useAreas,
  useMe,
  useSettings,
  usePatchSettings,
  useStaff,
  useStaffMutation,
} from '@/lib/hooks';
import { canSeeMoney, useRole } from '@/lib/role';
import {
  ROLES,
  type DeliveryArea,
  type Role,
  type Settings as SettingsType,
  type ShiftSetting,
} from '@/lib/api';

const euros = (cents: number) => cents / 100;
const cents = (eur: number) => Math.round(eur * 100);

export function Settings() {
  const role = useRole();
  const { data } = useSettings();
  const patch = usePatchSettings();
  const [form, setForm] = useState<SettingsType | null>(null);

  useEffect(() => {
    if (data && !form) setForm(structuredClone(data));
  }, [data, form]);

  if (!canSeeMoney(role)) return <EmptyState title="You don't have access to settings." />;
  if (!form) return <Skeleton className="h-96" />;

  const set = (patchV: Partial<SettingsType>) =>
    setForm((f) => ({ ...(f as SettingsType), ...patchV }));
  const setShift = (code: 'MORNING' | 'EVENING', v: Partial<ShiftSetting>) =>
    set({
      delivery: {
        ...form.delivery,
        shifts: { ...form.delivery.shifts, [code]: { ...form.delivery.shifts[code], ...v } },
      },
    });
  const setMidnight = (v: Partial<SettingsType['delivery']['midnight']>) =>
    set({ delivery: { ...form.delivery, midnight: { ...form.delivery.midnight, ...v } } });

  return (
    <div className="flex max-w-3xl flex-col gap-5">
      <AreasSection />

      <Section title="Standard delivery shifts">
        <p className="mb-3 text-xs text-muted">
          Customers pick a date and a shift (Europe/Rome). Price can be 0. Capacity = deliveries per
          shift per day.
        </p>
        {(['MORNING', 'EVENING'] as const).map((code) => {
          const s = form.delivery.shifts[code];
          return (
            <fieldset key={code} className="mb-4 grid gap-3 sm:grid-cols-4">
              <legend className="mb-1 text-sm font-semibold">
                {code === 'MORNING' ? 'Morning' : 'Evening'}
              </legend>
              <TimeField
                label="Start"
                value={s.start}
                onChange={(start) => setShift(code, { start })}
              />
              <TimeField label="End" value={s.end} onChange={(end) => setShift(code, { end })} />
              <NumberField
                label="Price (€)"
                step={0.5}
                value={euros(s.fee_cents)}
                onChange={(v) => setShift(code, { fee_cents: cents(v) })}
              />
              <NumberField
                label="Capacity"
                value={s.capacity}
                onChange={(capacity) => setShift(code, { capacity })}
              />
            </fieldset>
          );
        })}
      </Section>

      <Section title="Midnight surprise (exactly 00:00)">
        <p className="mb-3 text-xs text-muted">
          Delivered at 00:00 at the start of the chosen date — the night before it. Booked by the
          cut-off the day before.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <NumberField
            label="Midnight fee (€)"
            step={0.5}
            value={euros(form.delivery.midnight.fee_cents)}
            onChange={(v) => setMidnight({ fee_cents: cents(v) })}
          />
          <NumberField
            label="Max deliveries per night"
            value={form.delivery.midnight.capacity}
            onChange={(capacity) => setMidnight({ capacity })}
          />
        </div>
      </Section>

      <Section title="Cut-off">
        <NumberField
          label="Same-day cut-off (hour, Europe/Rome)"
          value={form.cutoffs.rome_hour}
          onChange={(rome_hour) => set({ cutoffs: { rome_hour } })}
        />
        <p className="mt-2 text-xs text-muted">
          A shift closes at the earlier of this hour and its start time. Midnight closes at this
          hour the day before.
        </p>
      </Section>

      <Section title="Blocked dates">
        <p className="mb-2 text-xs text-muted">
          No standard or midnight deliveries on these dates.
        </p>
        <ChipList
          items={form.blocked_dates}
          inputType="date"
          placeholder="YYYY-MM-DD"
          onChange={(blocked_dates) => set({ blocked_dates: [...new Set(blocked_dates)].sort() })}
        />
      </Section>

      <Section title="Notification recipients">
        <ChipList
          items={form.notification_recipients}
          placeholder="name@romafiorita.com"
          onChange={(notification_recipients) => set({ notification_recipients })}
        />
      </Section>

      {role === 'OWNER' ? <StaffSection /> : null}

      <div className="flex items-center justify-end gap-3">
        {patch.isError ? (
          <p role="alert" className="text-sm text-red-700">
            Not saved: {(patch.error as Error).message}
          </p>
        ) : null}
        <button
          type="button"
          className="btn btn-primary"
          disabled={patch.isPending}
          onClick={() =>
            patch.mutate({
              cutoffs: form.cutoffs,
              blocked_dates: form.blocked_dates,
              delivery: form.delivery,
              notification_recipients: form.notification_recipients,
            })
          }
        >
          {patch.isSuccess ? 'Saved ✓' : 'Save settings'}
        </button>
      </div>
    </div>
  );
}

/** Settings → Delivery areas: add / edit / deactivate / delete. Saved per row (own endpoint). */
function AreasSection() {
  const { data: areas, isLoading } = useAreas();
  const mutate = useAreaMutation();

  return (
    <Section title="Delivery areas">
      <p className="mb-3 text-xs text-muted">
        Shown on the storefront and in the checkout dropdown, in this order. Leave postcodes empty
        until the client supplies them — once filled, the recipient&apos;s CAP must be one of them.
      </p>
      {isLoading ? <Skeleton className="h-40" /> : null}
      <ul className="flex flex-col">
        {(areas ?? []).map((a) => (
          <AreaRow
            key={`${a.id}-${a.slug}-${a.sort_order}`}
            area={a}
            busy={mutate.isPending}
            onSave={(patch) => mutate.mutate({ kind: 'update', id: a.id, patch })}
            onDelete={() => {
              if (window.confirm(`Delete "${a.name_en}"? Past orders keep the area name.`)) {
                mutate.mutate({ kind: 'delete', id: a.id });
              }
            }}
          />
        ))}
      </ul>
      <NewArea
        nextSort={Math.max(0, ...(areas ?? []).map((a) => a.sort_order)) + 10}
        busy={mutate.isPending}
        onCreate={(body) => mutate.mutate({ kind: 'create', body })}
      />
      {mutate.isError ? (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {(mutate.error as Error).message}
        </p>
      ) : null}
    </Section>
  );
}

const toCaps = (text: string) =>
  text
    .split(/[\s,]+/)
    .map((c) => c.trim())
    .filter(Boolean);

function AreaRow({
  area,
  busy,
  onSave,
  onDelete,
}: {
  area: DeliveryArea;
  busy: boolean;
  onSave: (patch: Partial<Omit<DeliveryArea, 'id'>>) => void;
  onDelete: () => void;
}) {
  const [draft, setDraft] = useState({ ...area, caps: area.postcodes.join(', ') });
  const dirty =
    draft.name_it !== area.name_it ||
    draft.name_en !== area.name_en ||
    draft.slug !== area.slug ||
    draft.sort_order !== area.sort_order ||
    draft.active !== area.active ||
    draft.caps !== area.postcodes.join(', ');

  return (
    <li className="grid gap-2 border-b border-[#eef0f4] py-3 sm:grid-cols-[1fr_1fr_1fr_80px]">
      <TextField
        label="Name (IT)"
        value={draft.name_it}
        onChange={(name_it) => setDraft({ ...draft, name_it })}
      />
      <TextField
        label="Name (EN)"
        value={draft.name_en}
        onChange={(name_en) => setDraft({ ...draft, name_en })}
      />
      <TextField
        label="Slug"
        value={draft.slug}
        onChange={(slug) => setDraft({ ...draft, slug })}
      />
      <NumberField
        label="Order"
        value={draft.sort_order}
        onChange={(sort_order) => setDraft({ ...draft, sort_order })}
      />
      <div className="sm:col-span-3">
        <TextField
          label="Postcodes (CAP, comma-separated — optional)"
          value={draft.caps}
          placeholder="e.g. 00144, 00143"
          onChange={(caps) => setDraft({ ...draft, caps })}
        />
      </div>
      <label className="flex min-h-11 items-center gap-2 self-end text-sm">
        <input
          type="checkbox"
          checked={draft.active}
          onChange={(e) => setDraft({ ...draft, active: e.target.checked })}
        />
        Active
      </label>
      <div className="flex gap-2 sm:col-span-4 sm:justify-end">
        {!area.active ? <Pill status="neutral">Hidden from customers</Pill> : null}
        <button
          type="button"
          className="btn btn-primary"
          disabled={!dirty || busy}
          onClick={() =>
            onSave({
              name_it: draft.name_it,
              name_en: draft.name_en,
              slug: draft.slug,
              sort_order: draft.sort_order,
              active: draft.active,
              postcodes: toCaps(draft.caps),
            })
          }
        >
          Save
        </button>
        <button type="button" className="btn btn-secondary" disabled={busy} onClick={onDelete}>
          Delete
        </button>
      </div>
    </li>
  );
}

const slugify = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

function NewArea({
  nextSort,
  busy,
  onCreate,
}: {
  nextSort: number;
  busy: boolean;
  onCreate: (body: Omit<DeliveryArea, 'id'>) => void;
}) {
  const [nameIt, setNameIt] = useState('');
  const [nameEn, setNameEn] = useState('');
  return (
    <form
      className="mt-4 grid gap-2 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
      onSubmit={(e) => {
        e.preventDefault();
        const name_en = nameEn.trim() || nameIt.trim();
        onCreate({
          name_it: nameIt.trim(),
          name_en,
          slug: slugify(name_en),
          active: true,
          sort_order: nextSort,
          postcodes: [],
        });
        setNameIt('');
        setNameEn('');
      }}
    >
      <TextField label="New area (IT)" value={nameIt} onChange={setNameIt} />
      <TextField label="New area (EN, optional)" value={nameEn} onChange={setNameEn} />
      <button type="submit" className="btn btn-primary" disabled={!nameIt.trim() || busy}>
        Add area
      </button>
    </form>
  );
}

const ROLE_HELP: Record<Role, string> = {
  OWNER: 'Everything, including staff accounts',
  MANAGER: 'Orders, catalogue, payments, settings',
  FLORIST: 'Orders and catalogue, no money or settings',
  RIDER: 'Orders and deliveries, no money or settings',
};
const EMPTY_STAFF = { name: '', email: '', role: 'FLORIST' as Role, password: '' };

/** OWNER only: who can sign in to this dashboard, and with which role. */
function StaffSection() {
  const { data: me } = useMe();
  const { data: staff, isLoading } = useStaff(true);
  const mutate = useStaffMutation();
  const [draft, setDraft] = useState(EMPTY_STAFF);
  const valid = draft.name.trim() && /.+@.+\..+/.test(draft.email) && draft.password.length >= 8;

  return (
    <Section title="Staff &amp; roles">
      <p className="mb-3 text-xs text-muted">
        Only people listed here (and active) can sign in to this dashboard. Florist and Rider never
        see payments or settings.
      </p>
      {isLoading ? <Skeleton className="h-24" /> : null}
      <ul className="flex flex-col">
        {(staff ?? []).map((s) => (
          <li
            key={s.id}
            className="flex flex-wrap items-center gap-3 border-b border-[#eef0f4] py-2 text-sm"
          >
            <div className="min-w-0 flex-1">
              <div className="font-medium">
                {s.name}
                {s.id === me?.id ? <span className="text-muted"> (you)</span> : null}
              </div>
              <div className="truncate text-xs text-muted">{s.email}</div>
            </div>
            <label className="sr-only" htmlFor={`role-${s.id}`}>
              Role for {s.name}
            </label>
            <select
              id={`role-${s.id}`}
              value={s.role}
              disabled={mutate.isPending}
              onChange={(e) =>
                mutate.mutate({ kind: 'update', id: s.id, patch: { role: e.target.value as Role } })
              }
              className="h-11 rounded-lg border border-card px-2 text-sm"
            >
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {r.toLowerCase()}
                </option>
              ))}
            </select>
            <Pill status={s.is_active ? 'approved' : 'neutral'}>
              {s.is_active ? 'Active' : 'Disabled'}
            </Pill>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={mutate.isPending}
              onClick={() => {
                const verb = s.is_active ? 'Disable' : 'Re-enable';
                if (window.confirm(`${verb} ${s.name}'s access to the dashboard?`)) {
                  mutate.mutate({ kind: 'update', id: s.id, patch: { is_active: !s.is_active } });
                }
              }}
            >
              {s.is_active ? 'Disable' : 'Enable'}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={mutate.isPending}
              onClick={() => {
                const password = window.prompt(`New password for ${s.name} (min 8 characters):`);
                if (password && password.length >= 8) {
                  mutate.mutate({ kind: 'update', id: s.id, patch: { password } });
                } else if (password) {
                  window.alert('Password must be at least 8 characters.');
                }
              }}
            >
              Reset password
            </button>
          </li>
        ))}
      </ul>

      <form
        className="mt-4 grid gap-2 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!valid) return;
          mutate.mutate(
            { kind: 'create', body: { ...draft, email: draft.email.trim().toLowerCase() } },
            { onSuccess: () => setDraft(EMPTY_STAFF) },
          );
        }}
      >
        <h3 className="text-sm font-semibold sm:col-span-2">Add a staff member</h3>
        <TextField
          label="Full name"
          value={draft.name}
          onChange={(name) => setDraft({ ...draft, name })}
        />
        <TextField
          label="Email (their sign-in)"
          value={draft.email}
          placeholder="name@romafiorita.com"
          onChange={(email) => setDraft({ ...draft, email })}
        />
        <label className="flex flex-col gap-1 text-sm font-medium">
          Role
          <select
            value={draft.role}
            onChange={(e) => setDraft({ ...draft, role: e.target.value as Role })}
            className="h-11 rounded-lg border border-card px-2 text-sm"
          >
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {r.toLowerCase()} · {ROLE_HELP[r]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Temporary password (min 8)
          <input
            type="password"
            autoComplete="new-password"
            value={draft.password}
            onChange={(e) => setDraft({ ...draft, password: e.target.value })}
            className="h-11 rounded-lg border border-card px-3 text-sm"
          />
        </label>
        <div className="sm:col-span-2 sm:text-right">
          <button type="submit" className="btn btn-primary" disabled={!valid || mutate.isPending}>
            Add staff member
          </button>
        </div>
      </form>
      {mutate.isError ? (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {(mutate.error as Error).message}
        </p>
      ) : null}
    </Section>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="card p-5">
      <h2 className="mb-3 font-semibold" dangerouslySetInnerHTML={{ __html: title }} />
      {children}
    </section>
  );
}

function NumberField({
  label,
  value,
  onChange,
  step,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  step?: number;
}) {
  return (
    <label className="flex flex-col gap-1 text-sm font-medium">
      {label}
      <input
        type="number"
        min={0}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-11 rounded-lg border border-card px-3 tabular-nums"
      />
    </label>
  );
}

function TimeField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="flex flex-col gap-1 text-sm font-medium">
      {label}
      <input
        type="time"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-11 rounded-lg border border-card px-3 tabular-nums"
      />
    </label>
  );
}

function TextField({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <label className="flex flex-col gap-1 text-sm font-medium">
      {label}
      <input
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="h-11 rounded-lg border border-card px-3 text-sm"
      />
    </label>
  );
}

function ChipList({
  items,
  placeholder,
  onChange,
  inputType = 'text',
}: {
  items: string[];
  placeholder: string;
  onChange: (items: string[]) => void;
  inputType?: 'text' | 'date';
}) {
  const [value, setValue] = useState('');
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        {items.map((it) => (
          <span key={it} className="flex items-center gap-2 rounded-full bg-bg px-3 py-1 text-sm">
            {it}
            <button
              type="button"
              aria-label={`Remove ${it}`}
              onClick={() => onChange(items.filter((x) => x !== it))}
            >
              ✕
            </button>
          </span>
        ))}
      </div>
      <div className="flex gap-2">
        <input
          type={inputType}
          value={value}
          placeholder={placeholder}
          aria-label={placeholder}
          onChange={(e) => setValue(e.target.value)}
          className="h-11 flex-1 rounded-lg border border-card px-3 text-sm"
        />
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => {
            if (value.trim()) {
              onChange([...items, value.trim()]);
              setValue('');
            }
          }}
        >
          Add
        </button>
      </div>
    </div>
  );
}
