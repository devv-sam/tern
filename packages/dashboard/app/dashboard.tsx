"use client";

import { useCallback, useEffect, useRef, useState, type MouseEvent, type RefObject } from "react";
import { APP_NAME, RANGES, type Filters, type Stats } from "common";
import { Alert, AlertAction, AlertTitle } from "@/components/glaze/ui/alert";
import { Button } from "@/components/glaze/ui/button";
import { Chart } from "@/components/glaze/ui/chart";
import { Chip, ChipGroup } from "@/components/glaze/ui/chip";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyRetry, EmptyTitle } from "@/components/glaze/ui/empty-state";
import { Field, FieldError, FieldLabel, Form, FormActions } from "@/components/glaze/ui/field";
import { Input } from "@/components/glaze/ui/input";
import { SegmentedControl, SegmentedControlItem } from "@/components/glaze/ui/segmented-control";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/glaze/ui/select";
import {
  Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableLoading, TableRow,
} from "@/components/glaze/ui/table";
import { EMPTY_VALUE } from "@/lib/glaze/data";
import { cn } from "@/lib/glaze/utils";
import { Morph } from "./morph";
import { ThemeMenu } from "./theme-menu";

// Next prefixes pages and assets with basePath but not fetch URLs.
const API = `${process.env.NEXT_PUBLIC_BASE_PATH}/api`;
const count = (n: number) => n.toLocaleString();
// Whole seconds read better than the shared helper's "0.4min" for page times.
const seconds = (ms: number) => `${Math.round(ms / 1000).toLocaleString()}s`;
// Lets a long path wrap after "/" or "-" on phones instead of pushing the number columns off screen.
const breakable = (path: string) =>
  path.split(/(?<=[/-])/).flatMap((part, i) => (i ? [<wbr key={i} />, part] : [part]));
type Delta = { text: string; tone: string; spoken?: string };
const NO_CHANGE: Delta = { text: "–", spoken: "no change", tone: "text-text-2" };

// Change against the previous period, green when it went the good way. Nothing when the previous period had no
// data, which mostly means it predates tracking, so a percentage would be meaningless.
function change(now: number, before: number, lowerIsBetter = false): Delta | undefined {
  if (!before) return now ? undefined : NO_CHANGE;
  const pct = Math.round(((now - before) / before) * 100);
  if (!pct) return NO_CHANGE;
  const better = lowerIsBetter ? pct < 0 : pct > 0;
  return { text: `${pct > 0 ? "+" : ""}${pct}%`, tone: better ? "text-ok-text" : "text-fail-text" };
}

// A rate's change in percentage points, since "+25%" on a 40% rate is easy to misread.
function pointsChange(now: number, before: number | null): Delta | undefined {
  if (before === null) return undefined;
  const pts = Math.round((now - before) * 100);
  if (!pts) return NO_CHANGE;
  return { text: `${pts > 0 ? "+" : ""}${pts} pts`, tone: pts < 0 ? "text-ok-text" : "text-fail-text" };
}

// Stacked on phones so three fit side by side; min-h-lh holds each line's height while a value is still empty.
function Metric({ value, label, delta, days }: { value: string; label: string; delta?: Delta; days: number }) {
  return (
    <p className="flex min-w-0 flex-col sm:flex-row sm:flex-wrap sm:items-baseline sm:gap-x-2">
      <Morph className="min-h-lh type-heading data">{value}</Morph>
      <span className="type-body-sm text-text-2">{label}</span>
      <span className={cn("min-h-lh type-label data", delta?.tone)}>
        {delta && <Morph spoken={`${delta.spoken ?? delta.text} vs the previous ${span(days)}`}>{delta.text}</Morph>}
      </span>
    </p>
  );
}
const percent = (part: number, whole: number) => (whole ? `${Math.round((part / whole) * 100)}%` : EMPTY_VALUE);
// Hourly buckets (YYYY-MM-DDTHH:00) show the hour; daily ones the date.
const dayLabel = (day: unknown) =>
  String(day).length > 10
    ? new Date(String(day)).toLocaleTimeString(undefined, { hour: "numeric" })
    : new Date(`${day}T00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric" });
const span = (days: number) => (days === 1 ? "24 hours" : `${days} days`);

export function Dashboard() {
  // The app and filters live in the URL so a reload or a bookmark keeps them; ref present but empty means direct.
  // Read after mount: reading during render would differ from the static HTML and make React rebuild the document.
  const [site, setSite] = useState<string | null>(null);
  const [filters, setFilters] = useState<Filters>({ source: null, path: null });
  const [urlRead, setUrlRead] = useState(false);
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    setSite(q.get("site"));
    setFilters({ source: q.get("ref"), path: q.get("page") });
    setUrlRead(true);
  }, []);
  const [days, setDays] = useState<number>(30);
  const [chartMetric, setChartMetric] = useState<"traffic" | "bounce">("traffic");
  const heading = useRef<HTMLHeadingElement>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [signedOut, setSignedOut] = useState(false);

  // Rejects on failure so EmptyRetry can report a failed retry.
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const query = new URLSearchParams({ days: String(days), tz: String(new Date().getTimezoneOffset()) });
      if (site) query.set("site", site);
      if (filters.source !== null) query.set("ref", filters.source);
      if (filters.path !== null) query.set("page", filters.path);
      const res = await fetch(`${API}/stats?${query}`);
      if (res.status === 401) return setSignedOut(true);
      if (!res.ok) throw new Error((await res.text()) || `HTTP ${res.status}`);
      setStats(await res.json());
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      throw e;
    } finally {
      setLoading(false);
    }
  }, [site, days, filters]);

  useEffect(() => {
    if (urlRead) load().catch(() => {});
  }, [load, urlRead]);

  // Titles drop the domain suffix ("devvsam.com" reads "devvsam"); the switcher keeps the full hostname.
  const name = stats?.sites.find((s) => s.key === stats.site)?.label.replace(/\.[^.]+$/, "");
  useEffect(() => {
    document.title = name ? `${name} analytics` : APP_NAME;
  }, [name]);

  function setUrl(params: Record<string, string | null>) {
    const url = new URL(location.href);
    for (const [k, v] of Object.entries(params)) {
      if (v === null) url.searchParams.delete(k);
      else url.searchParams.set(k, v);
    }
    history.replaceState(null, "", url);
  }

  function filter(next: Filters) {
    setFilters(next);
    setUrl({ ref: next.source, page: next.path });
  }

  // Filter labels are links to the filtered URL: a plain click filters in place, a modified one opens a new tab.
  function filterLink(next: Filters) {
    const url = new URL(location.href);
    for (const [k, v] of [["ref", next.source], ["page", next.path]] as const) {
      if (v === null) url.searchParams.delete(k);
      else url.searchParams.set(k, v);
    }
    return {
      href: url.search || "?",
      onClick(e: MouseEvent) {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        e.preventDefault();
        filter(next);
      },
    };
  }

  function chooseSite(key: string) {
    setSite(key);
    setFilters({ source: null, path: null });
    setUrl({ site: key, ref: null, page: null });
  }

  async function signOut() {
    await fetch(`${API}/logout`, { method: "POST" });
    setStats(null);
    setSignedOut(true);
  }

  if (signedOut) {
    return <SignIn onSignedIn={() => { setSignedOut(false); load().catch(() => {}); }} />;
  }

  if (error && !stats) {
    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col justify-center px-3 sm:px-4">
        <Empty reason="error">
          <EmptyHeader>
            <EmptyTitle>Stats did not load</EmptyTitle>
            <EmptyDescription>{error}</EmptyDescription>
          </EmptyHeader>
          <EmptyContent><EmptyRetry onRetry={load} /></EmptyContent>
        </Empty>
      </main>
    );
  }

  const totals = stats?.totals;
  const previous = stats?.previous;
  const pages = stats?.pages ?? [];

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-3 py-6 sm:px-4">
      <header className="flex flex-wrap items-center gap-3">
        {/* Full width on phones, so the controls get their own row under the title. */}
        <h1 ref={heading} tabIndex={-1} className="min-h-lh w-full type-title sm:me-auto sm:w-auto">
          <Morph>{name ?? ""}</Morph>
        </h1>
        {stats && stats.sites.length > 1 && (
          <Select
            items={stats.sites.map((s) => ({ value: s.key, label: s.label }))}
            value={stats.site}
            onValueChange={(key) => key && chooseSite(key)}
          >
            <SelectTrigger size="sm" aria-label="App" className="min-w-0 flex-1 sm:w-40 sm:flex-none">
              <SelectValue />
            </SelectTrigger>
            <SelectContent size="sm">
              {stats.sites.map((s) => <SelectItem key={s.key} value={s.key}>{s.label}</SelectItem>)}
            </SelectContent>
          </Select>
        )}
        <ThemeMenu />
        <Button size="sm" variant="secondary" onClick={signOut}>Sign out</Button>
      </header>

      {error && (
        <Alert status="fail">
          <AlertTitle>Stats did not refresh: {error}</AlertTitle>
          <AlertAction><Button size="sm" variant="secondary" onClick={() => load().catch(() => {})}>Retry</Button></AlertAction>
        </Alert>
      )}

      {/* Fixed equal columns, so one value changing width never moves the others. Values morph in from empty. */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="grid w-full grid-cols-3 gap-x-4 sm:w-auto sm:min-w-0 sm:flex-1">
          <Metric
            value={totals ? count(totals.visitors) : ""}
            label="visitors"
            delta={totals && previous ? change(totals.visitors, previous.visitors) : undefined}
            days={days}
          />
          <Metric
            value={totals ? count(totals.pageviews) : ""}
            label="pageviews"
            delta={totals && previous ? change(totals.pageviews, previous.pageviews) : undefined}
            days={days}
          />
          <Metric
            value={totals ? percent(totals.bounces, totals.sessions) : ""}
            label="bounce rate"
            delta={totals && previous && totals.sessions
              ? pointsChange(totals.bounces / totals.sessions, previous.sessions ? previous.bounces / previous.sessions : null)
              : undefined}
            days={days}
          />
        </div>
        <SegmentedControl size="sm" aria-label="Date range" value={String(days)} onValueChange={(v) => setDays(Number(v))}>
          {RANGES.map((r) => (
            <SegmentedControlItem key={r} value={String(r)} aria-label={span(r)}>{r === 1 ? "24h" : `${r}d`}</SegmentedControlItem>
          ))}
        </SegmentedControl>
      </div>

      {/* Bounce rate is a percentage, so it gets its own view rather than a second y-axis. */}
      <Chart
        type="line"
        title={chartMetric === "traffic" ? "Visitors and pageviews" : "Bounce rate"}
        actions={<>
          <SegmentedControl
            size="sm"
            aria-label="Chart metric"
            value={chartMetric}
            onValueChange={(v) => setChartMetric(v as "traffic" | "bounce")}
          >
            <SegmentedControlItem value="traffic">Traffic</SegmentedControlItem>
            <SegmentedControlItem value="bounce">Bounce</SegmentedControlItem>
          </SegmentedControl>
          {(filters.source !== null || filters.path !== null) && <ChipGroup aria-label="Filters">
            {filters.path !== null && (
              <Chip
                onRemove={() => filter({ ...filters, path: null })}
                removeLabel={`Remove page filter ${filters.path}`}
                focusAfterEmpty={heading as RefObject<HTMLElement>}
              >
                Page: {filters.path}
              </Chip>
            )}
            {filters.source !== null && (
              <Chip
                onRemove={() => filter({ ...filters, source: null })}
                removeLabel={`Remove referrer filter ${filters.source || "direct"}`}
                focusAfterEmpty={heading as RefObject<HTMLElement>}
              >
                Ref: {filters.source || "direct"}
              </Chip>
            )}
          </ChipGroup>}
        </>}
        data={totals?.pageviews ? stats!.daily : []}
        xKey="day"
        xFormat={dayLabel}
        height={220}
        // Kept in both views, even for bounce's one series, so switching never changes the chart's height.
        legend
        loading={!stats}
        empty="No pageviews in this range"
        {...(chartMetric === "traffic"
          ? {
            label: `Visitors and pageviews, last ${span(stats?.days ?? days)}`,
            unit: "count" as const,
            config: { day: { label: days === 1 ? "Hour" : "Day" }, visitors: { label: "Visitors" }, pageviews: { label: "Pageviews" } },
          }
          : {
            label: `Bounce rate, last ${span(stats?.days ?? days)}`,
            // Glaze's units are counts and durations only, so a percentage formats itself.
            valueFormat: (v: number) => `${v}%`,
            config: { day: { label: days === 1 ? "Hour" : "Day" }, bounce_rate: { label: "Bounce rate" } },
          })}
      />

      <Table
        title="Pages"
        footer="Select a page or referrer to filter. Time is the average per view while the page is visible. Read means scrolled at least 75%."
      >
        <TableHeader>
          <TableRow>
            <TableHead>Path</TableHead>
            <TableHead numeric>Views</TableHead>
            <TableHead numeric className="hidden sm:table-cell">Visitors</TableHead>
            <TableHead numeric>Time</TableHead>
            <TableHead numeric>Read</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {!stats ? (
            <TableLoading columns={[{}, { numeric: true }, { numeric: true }, { numeric: true }]} />
          ) : pages.length ? (
            pages.map((p) => (
              <TableRow key={p.path} open={filters.path === p.path}>
                <TableCell mono className="whitespace-normal">
                  <a
                    {...filterLink({ ...filters, path: filters.path === p.path ? null : p.path })}
                    aria-current={filters.path === p.path || undefined}
                    className="hover:underline"
                  >
                    {breakable(p.path)}
                  </a>
                </TableCell>
                <TableCell numeric>{count(p.pageviews)}</TableCell>
                <TableCell numeric className="hidden sm:table-cell">{count(p.visitors)}</TableCell>
                <TableCell numeric>{p.engaged ? seconds(p.avg_ms) : EMPTY_VALUE}</TableCell>
                <TableCell numeric>{percent(p.read75, p.engaged)}</TableCell>
              </TableRow>
            ))
          ) : (
            <TableEmpty colSpan={5} title="No pageviews in this range" />
          )}
        </TableBody>
      </Table>

      <Table title="Referrers">
        <TableHeader>
          <TableRow>
            <TableHead>Source</TableHead>
            <TableHead numeric>Visits</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {!stats ? (
            <TableLoading columns={[{}, { numeric: true }]} />
          ) : stats.referrers.length ? (
            stats.referrers.map((r) => (
              <TableRow key={r.source ?? ""} open={filters.source === (r.source ?? "")}>
                <TableCell className="whitespace-normal">
                  <a
                    {...filterLink({ ...filters, source: filters.source === (r.source ?? "") ? null : r.source ?? "" })}
                    aria-current={filters.source === (r.source ?? "") || undefined}
                    className="hover:underline"
                  >
                    {r.source ?? "Direct or unknown"}
                  </a>
                </TableCell>
                <TableCell numeric>{count(r.visits)}</TableCell>
              </TableRow>
            ))
          ) : (
            <TableEmpty colSpan={2} title="No visits in this range" />
          )}
        </TableBody>
      </Table>

      <Table title="Devices">
        <TableHeader>
          <TableRow>
            <TableHead>Device</TableHead>
            <TableHead numeric>Visits</TableHead>
            <TableHead numeric>Share</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {!stats ? (
            <TableLoading columns={[{}, { numeric: true }, { numeric: true }]} />
          ) : stats.devices.length ? (
            stats.devices.map((d) => (
              <TableRow key={d.device ?? ""}>
                <TableCell className="capitalize">{d.device ?? "Unknown"}</TableCell>
                <TableCell numeric>{count(d.visits)}</TableCell>
                <TableCell numeric>{percent(d.visits, stats.devices.reduce((n, x) => n + x.visits, 0))}</TableCell>
              </TableRow>
            ))
          ) : (
            <TableEmpty colSpan={3} title="No visits in this range" />
          )}
        </TableBody>
      </Table>
    </main>
  );
}

function SignIn({ onSignedIn }: { onSignedIn: () => void }) {
  const [pending, setPending] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  async function submit(values: Record<string, unknown>) {
    setPending(true);
    try {
      const res = await fetch(`${API}/login`, { method: "POST", body: JSON.stringify({ password: values.password }) });
      if (res.ok) return onSignedIn();
      setErrors({
        password: res.status === 401 ? "That password is not right. Check DASHBOARD_PASSWORD." : await res.text(),
      });
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center gap-6 px-3 sm:px-4">
      <h1 className="type-title">Sign in to {APP_NAME}</h1>
      <Form errors={errors} pending={pending} onFormSubmit={submit}>
        <Field name="password">
          <FieldLabel>Dashboard password</FieldLabel>
          <Input mode="password" autoComplete="current-password" required autoFocus />
          <FieldError />
        </Field>
        <FormActions>
          <Button type="submit" pending={pending} pendingLabel="Signing in">Sign in</Button>
        </FormActions>
      </Form>
    </main>
  );
}
