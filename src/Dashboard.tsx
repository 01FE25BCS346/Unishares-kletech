import { useEffect, useMemo, useState } from 'react';
import {
  GraduationCap,
  LogOut,
  Plus,
  Search,
  X,
  Loader2,
  BookOpen,
  Monitor,
  FlaskConical,
  PenLine,
  Trash2,
  Handshake,
  Gift,
  IndianRupee,
  Tag,
  User as UserIcon,
  Hash,
  Phone,
  MapPin,
  Sparkles,
  Info,
} from 'lucide-react';
import { createItem, deleteItem, listItems, requestItem } from '@/db';
import { validateItem, type FormErrors } from '@/validation';
import type { Category, ExchangeType, Item, ItemCondition, User } from '@/types';

interface Props {
  user: User;
  onLogout: () => void;
}

const CATEGORIES: Category[] = ['Books', 'Electronics', 'Lab gear', 'Notes'];
const EXCHANGE_TYPES: ExchangeType[] = ['donate', 'lend', 'sell'];
const CONDITIONS: ItemCondition[] = ['New', 'Like new', 'Good', 'Fair'];

const categoryIcon = (c: Category) =>
  c === 'Books' ? BookOpen : c === 'Electronics' ? Monitor : c === 'Lab gear' ? FlaskConical : PenLine;

const categoryClasses: Record<Category, string> = {
  Books: 'bg-sky-50 text-sky-700 ring-sky-600/20',
  Electronics: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  'Lab gear': 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  Notes: 'bg-rose-50 text-rose-700 ring-rose-600/20',
};

const exchangeMeta: Record<ExchangeType, { icon: typeof Gift; label: string; classes: string }> = {
  donate: { icon: Gift, label: 'Donate', classes: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20' },
  lend: { icon: Handshake, label: 'Lend', classes: 'bg-sky-50 text-sky-700 ring-sky-600/20' },
  sell: { icon: IndianRupee, label: 'Sell', classes: 'bg-amber-50 text-amber-700 ring-amber-600/20' },
};

const inputClass =
  'w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20';

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="mt-1.5 text-xs font-medium text-red-600">{message}</p>;
}

export default function Dashboard({ user, onLogout }: Props) {
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'All' | Category>('All');
  const [showForm, setShowForm] = useState(false);
  const [actionError, setActionError] = useState('');
  const [requesting, setRequesting] = useState<Item | null>(null);
  const [viewing, setViewing] = useState<Item | null>(null);

  const [form, setForm] = useState({
    title: '',
    category: '' as string,
    exchangeType: '' as string,
    mobile: '',
    description: '',
    condition: 'Good' as ItemCondition,
    pickupLocation: '',
  });
  const [errors, setErrors] = useState<FormErrors>({});
  const [posting, setPosting] = useState(false);

  async function refresh() {
    try {
      const rows = await listItems(search, category);
      setItems(rows);
      setLoadError('');
    } catch {
      setLoadError('Could not load items. Please refresh the page.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setLoading(true);
    const t = setTimeout(refresh, 150);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, category]);

  const stats = useMemo(
    () => ({
      total: items.length,
      available: items.filter((i) => i.status === 'Available').length,
      requested: items.filter((i) => i.status === 'Requested').length,
    }),
    [items]
  );

  function setField(key: keyof typeof form, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  }

  async function handlePost(e: React.FormEvent) {
    e.preventDefault();
    const nextErrors = validateItem(form);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setPosting(true);
    try {
      await createItem({
        ownerId: user.id,
        ownerName: user.name,
        ownerUsn: user.usn,
        title: form.title.trim(),
        category: form.category as Category,
        exchangeType: form.exchangeType as ExchangeType,
        mobile: form.mobile.replace(/\D/g, ''),
        description: form.description.trim(),
        condition: form.condition,
        pickupLocation: form.pickupLocation.trim(),
      });
      setForm({
        title: '',
        category: '',
        exchangeType: '',
        mobile: '',
        description: '',
        condition: 'Good',
        pickupLocation: '',
      });
      setShowForm(false);
      await refresh();
    } catch {
      setErrors({ title: 'Could not post the item. Please try again.' });
    } finally {
      setPosting(false);
    }
  }

  async function handleRequest(item: Item, name: string, usn: string) {
    setActionError('');
    try {
      await requestItem(item.id, name, usn);
      await refresh();
      setViewing((v) => (v && v.id === item.id ? { ...v, status: 'Requested', requester_name: name, requester_usn: usn.toUpperCase() } : v));
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not request this item');
    } finally {
      setRequesting(null);
    }
  }

  async function handleDelete(item: Item) {
    if (!window.confirm(`Delete "${item.title}"? This cannot be undone.`)) return;
    setActionError('');
    try {
      await deleteItem(item.id, user);
      await refresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not delete this item');
    }
  }

  const canDelete = (item: Item) => item.owner_id === user.id || user.role === 'admin';
  const canRequest = (item: Item) => item.status === 'Available' && item.owner_id !== user.id;

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600">
              <GraduationCap className="h-5 w-5 text-white" />
            </div>
            <div>
              <p className="text-base font-bold leading-tight tracking-tight text-slate-900">UniShares</p>
              <p className="text-xs text-slate-500">Academic resource exchange</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-semibold leading-tight text-slate-900">{user.name}</p>
              <p className="text-xs capitalize text-indigo-600">
                {user.role} · {user.usn}
              </p>
            </div>
            <button
              onClick={onLogout}
              className="flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-600 transition hover:border-slate-400 hover:text-slate-900"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="grid grid-cols-3 gap-3 sm:gap-4">
          {[
            { label: 'Total listings', value: stats.total },
            { label: 'Available', value: stats.available },
            { label: 'Requested', value: stats.requested },
          ].map((s) => (
            <div
              key={s.label}
              className="rounded-xl border border-slate-200 bg-white px-4 py-3.5 shadow-sm"
            >
              <p className="text-xs font-medium text-slate-500">{s.label}</p>
              <p className="mt-0.5 text-2xl font-bold tracking-tight text-slate-900">{s.value}</p>
            </div>
          ))}
        </div>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by keyword…"
              className={`${inputClass} pl-10`}
            />
          </div>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as 'All' | Category)}
            className={`${inputClass} sm:w-48`}
          >
            <option value="All">All categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <button
            onClick={() => setShowForm(true)}
            className="flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:ring-offset-2"
          >
            <Plus className="h-4 w-4" />
            Post resource
          </button>
        </div>

        {actionError && (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
            {actionError}
          </div>
        )}

        {loadError && (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
            {loadError}
          </div>
        )}

        {loading ? (
          <div className="flex justify-center py-20">
            <Loader2 className="h-7 w-7 animate-spin text-indigo-600" />
          </div>
        ) : items.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-white/60 px-6 py-16 text-center">
            <BookOpen className="mx-auto h-10 w-10 text-slate-300" />
            <p className="mt-4 font-semibold text-slate-900">No items found</p>
            <p className="mt-1 text-sm text-slate-500">
              Try a different keyword or category, or post the first resource.
            </p>
          </div>
        ) : (
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => {
              const CatIcon = categoryIcon(item.category);
              const ex = exchangeMeta[item.exchange_type];
              const ExIcon = ex.icon;
              return (
                <article
                  key={item.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => setViewing(item)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setViewing(item);
                    }
                  }}
                  className="flex cursor-pointer flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-indigo-300 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${categoryClasses[item.category]}`}
                    >
                      <CatIcon className="h-3.5 w-3.5" />
                      {item.category}
                    </span>
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${
                        item.status === 'Available'
                          ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/20'
                          : 'bg-indigo-50 text-indigo-700 ring-indigo-600/20'
                      }`}
                    >
                      {item.status}
                    </span>
                  </div>

                  <h3 className="mt-3 text-base font-semibold leading-snug text-slate-900">
                    {item.title}
                  </h3>
                  {item.description && (
                    <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-slate-500">
                      {item.description}
                    </p>
                  )}

                  <div className="mt-3 space-y-1.5 text-sm text-slate-600">
                    <p className="flex items-center gap-2">
                      <ExIcon className="h-4 w-4 text-slate-400" />
                      <span className="font-medium capitalize">{item.exchange_type}</span>
                      <span className="text-slate-400">·</span>
                      <span>{item.mobile}</span>
                    </p>
                    <p className="flex items-center gap-2">
                      <UserIcon className="h-4 w-4 text-slate-400" />
                      {item.owner_name}
                    </p>
                    <p className="flex items-center gap-2">
                      <Hash className="h-4 w-4 text-slate-400" />
                      USN {item.owner_usn}
                    </p>
                  </div>

                  {item.status === 'Requested' && item.requester_name && (
                    <div className="mt-3 rounded-lg bg-indigo-50/70 px-3 py-2 text-xs leading-relaxed text-indigo-900">
                      Requested by <span className="font-semibold">{item.requester_name}</span> (USN{' '}
                      {item.requester_usn})
                    </div>
                  )}

                  <div className="mt-auto flex gap-2 pt-4" onClick={(e) => e.stopPropagation()}>
                    {canRequest(item) && (
                      <button
                        onClick={() => setRequesting(item)}
                        className="flex-1 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700"
                      >
                        Request item
                      </button>
                    )}
                    {canDelete(item) && (
                      <button
                        onClick={() => handleDelete(item)}
                        className="flex items-center justify-center gap-1.5 rounded-lg border border-red-200 px-3 py-2 text-sm font-medium text-red-600 transition hover:bg-red-50"
                        aria-label="Delete item"
                      >
                        <Trash2 className="h-4 w-4" />
                        Delete
                      </button>
                    )}
                    {item.status === 'Available' && item.owner_id === user.id && (
                      <span className="flex flex-1 items-center justify-center rounded-lg bg-slate-100 px-3 py-2 text-sm font-medium text-slate-400">
                        Your listing
                      </span>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {showForm && (
        <div className="fixed inset-0 z-30 flex items-end justify-center bg-slate-900/50 p-0 backdrop-blur-sm sm:items-center sm:p-4">
          <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-white p-6 shadow-2xl sm:rounded-2xl">
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-lg font-bold tracking-tight text-slate-900">Post a resource</h2>
              <button
                onClick={() => setShowForm(false)}
                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handlePost} className="space-y-4" noValidate>
              <div>
                <label htmlFor="title" className="mb-1.5 block text-sm font-medium text-slate-700">
                  Title
                </label>
                <input
                  id="title"
                  type="text"
                  value={form.title}
                  onChange={(e) => setField('title', e.target.value)}
                  placeholder="e.g. signals and systems textbook"
                  className={inputClass}
                />
                <FieldError message={errors.title} />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="category" className="mb-1.5 block text-sm font-medium text-slate-700">
                    Category
                  </label>
                  <div className="relative">
                    <Tag className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <select
                      id="category"
                      value={form.category}
                      onChange={(e) => setField('category', e.target.value)}
                      className={`${inputClass} pl-10 ${form.category ? '' : 'text-slate-400'}`}
                    >
                      <option value="">Select…</option>
                      {CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <FieldError message={errors.category} />
                </div>

                <div>
                  <label htmlFor="exchange" className="mb-1.5 block text-sm font-medium text-slate-700">
                    Exchange type
                  </label>
                  <div className="relative">
                    <Handshake className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <select
                      id="exchange"
                      value={form.exchangeType}
                      onChange={(e) => setField('exchangeType', e.target.value)}
                      className={`${inputClass} pl-10 ${form.exchangeType ? '' : 'text-slate-400'}`}
                    >
                      <option value="">Select…</option>
                      {EXCHANGE_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t.charAt(0).toUpperCase() + t.slice(1)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <FieldError message={errors.exchangeType} />
                </div>
              </div>

              <div>
                <label htmlFor="mobile" className="mb-1.5 block text-sm font-medium text-slate-700">
                  Mobile number
                </label>
                <input
                  id="mobile"
                  type="tel"
                  inputMode="numeric"
                  value={form.mobile}
                  onChange={(e) => setField('mobile', e.target.value)}
                  placeholder="10-digit number starting with 6-9"
                  className={inputClass}
                />
                <FieldError message={errors.mobile} />
              </div>

              <div>
                <label htmlFor="description" className="mb-1.5 block text-sm font-medium text-slate-700">
                  Description <span className="font-normal text-slate-400">(optional)</span>
                </label>
                <textarea
                  id="description"
                  rows={3}
                  value={form.description}
                  onChange={(e) => setField('description', e.target.value)}
                  placeholder="Edition, contents, anything the reader should know…"
                  className={`${inputClass} resize-none`}
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="condition" className="mb-1.5 block text-sm font-medium text-slate-700">
                    Condition
                  </label>
                  <div className="relative">
                    <Sparkles className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <select
                      id="condition"
                      value={form.condition}
                      onChange={(e) => setField('condition', e.target.value)}
                      className={`${inputClass} pl-10`}
                    >
                      {CONDITIONS.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="pickup" className="mb-1.5 block text-sm font-medium text-slate-700">
                    Pickup location
                  </label>
                  <div className="relative">
                    <MapPin className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      id="pickup"
                      type="text"
                      value={form.pickupLocation}
                      onChange={(e) => setField('pickupLocation', e.target.value)}
                      placeholder="e.g. Central Library"
                      className={`${inputClass} pl-10`}
                    />
                  </div>
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="flex-1 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={posting}
                  className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {posting && <Loader2 className="h-4 w-4 animate-spin" />}
                  Post item
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {requesting && (
        <RequestModal
          item={requesting}
          onClose={() => setRequesting(null)}
          onSubmit={handleRequest}
        />
      )}

      {viewing && <DetailModal item={viewing} onClose={() => setViewing(null)} />}
    </div>
  );
}

function DetailModal({ item, onClose }: { item: Item; onClose: () => void }) {
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const CatIcon = categoryIcon(item.category);
  const ex = exchangeMeta[item.exchange_type];
  const ExIcon = ex.icon;

  const details: { icon: typeof UserIcon; label: string; value: string }[] = [
    { icon: Tag, label: 'Category', value: item.category },
    { icon: ExIcon, label: 'Exchange type', value: ex.label },
    { icon: Sparkles, label: 'Condition', value: item.condition },
    { icon: MapPin, label: 'Pickup location', value: item.pickup_location || 'Not specified' },
    { icon: UserIcon, label: 'Owner', value: item.owner_name },
    { icon: Hash, label: 'Owner USN', value: item.owner_usn },
    { icon: Phone, label: 'Contact', value: item.mobile },
  ];

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Details for ${item.title}`}
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-xl font-bold leading-snug tracking-tight text-slate-900">{item.title}</h2>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${categoryClasses[item.category]}`}
              >
                <CatIcon className="h-3.5 w-3.5" />
                {item.category}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${ex.classes}`}
              >
                <ExIcon className="h-3.5 w-3.5" />
                {ex.label}
              </span>
              <span
                className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${
                  item.status === 'Available'
                    ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/20'
                    : 'bg-indigo-50 text-indigo-700 ring-indigo-600/20'
                }`}
              >
                {item.status}
              </span>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
            aria-label="Close details"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5">
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-400">
            <Info className="h-3.5 w-3.5" />
            Description
          </p>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
            {item.description || 'No description provided.'}
          </p>
        </div>

        <dl className="mt-5 grid grid-cols-1 gap-x-6 gap-y-3 rounded-xl bg-slate-50 p-4 sm:grid-cols-2">
          {details.map(({ icon: Icon, label, value }) => (
            <div key={label} className="flex items-center gap-3">
              <Icon className="h-4 w-4 shrink-0 text-indigo-500" />
              <div className="min-w-0">
                <dt className="text-xs text-slate-400">{label}</dt>
                <dd className="truncate text-sm font-medium text-slate-800">{value}</dd>
              </div>
            </div>
          ))}
        </dl>

        {item.status === 'Requested' && item.requester_name && (
          <div className="mt-4 rounded-lg border border-indigo-100 bg-indigo-50/70 px-4 py-3 text-sm leading-relaxed text-indigo-900">
            Requested by <span className="font-semibold">{item.requester_name}</span> (USN{' '}
            {item.requester_usn})
          </div>
        )}

        <button
          onClick={onClose}
          className="mt-6 w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:ring-offset-2"
        >
          Close
        </button>
      </div>
    </div>
  );
}

function RequestModal({
  item,
  onClose,
  onSubmit,
}: {
  item: Item;
  onClose: () => void;
  onSubmit: (item: Item, name: string, usn: string) => void;
}) {
  const [name, setName] = useState('');
  const [usn, setUsn] = useState('');
  const [errors, setErrors] = useState<FormErrors>({});

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const next: FormErrors = {};
    if (name.trim().length < 2) next.name = 'Enter your full name';
    if (!/^[a-zA-Z0-9]{6,15}$/.test(usn.trim()))
      next.usn = 'USN must be 6-15 letters or numbers';
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    onSubmit(item, name.trim(), usn.trim());
  }

  return (
    <div className="fixed inset-0 z-30 flex items-end justify-center bg-slate-900/50 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="w-full max-w-md rounded-t-2xl bg-white p-6 shadow-2xl sm:rounded-2xl">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-lg font-bold tracking-tight text-slate-900">Request item</h2>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <p className="mb-5 rounded-lg bg-slate-50 px-3.5 py-2.5 text-sm text-slate-600">
          {item.title}
        </p>
        <form onSubmit={submit} className="space-y-4" noValidate>
          <div>
            <label htmlFor="rname" className="mb-1.5 block text-sm font-medium text-slate-700">
              Your name
            </label>
            <input
              id="rname"
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setErrors((er) => ({ ...er, name: undefined }));
              }}
              placeholder="Full name"
              className={inputClass}
            />
            <FieldError message={errors.name} />
          </div>
          <div>
            <label htmlFor="rusn" className="mb-1.5 block text-sm font-medium text-slate-700">
              Your USN
            </label>
            <input
              id="rusn"
              type="text"
              value={usn}
              onChange={(e) => {
                setUsn(e.target.value);
                setErrors((er) => ({ ...er, usn: undefined }));
              }}
              placeholder="e.g. 1RV22CS045"
              className={inputClass}
            />
            <FieldError message={errors.usn} />
          </div>
          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex-1 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
            >
              Confirm request
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
