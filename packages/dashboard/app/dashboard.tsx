"use client";

import { useCallback, useEffect, useState } from "react";
import { APP_NAME, RANGES, type Stats } from "common";
import { Alert, AlertAction, AlertTitle } from "@/components/glaze/ui/alert";
import { Button } from "@/components/glaze/ui/button";
import { Chart } from "@/components/glaze/ui/chart";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyRetry, EmptyTitle } from "@/components/glaze/ui/empty-state";
import { Field, FieldError, FieldLabel, Form, FormActions } from "@/components/glaze/ui/field";
import { Input } from "@/components/glaze/ui/input";
import { SegmentedControl, SegmentedControlItem } from "@/components/glaze/ui/segmented-control";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/glaze/ui/select";
import { SkeletonSwap, SkeletonText } from "@/components/glaze/ui/skeleton";
import {
  Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableLoading, TableRow,
} from "@/components/glaze/ui/table";
import { EMPTY_VALUE } from "@/lib/glaze/data";
import { ThemeMenu } from "./theme-menu";

const count = (n: number) => n.toLocaleString();
// Whole seconds read better than the shared helper's "0.4min" for page times.
const seconds = (ms: number) => `${Math.round(ms / 1000).toLocaleString()}s`;
// Lets a long path wrap after "/" or "-" on phones instead of pushing the number columns off screen.
const breakable = (path: string) =>
  path.split(/(?<=[/-])/).flatMap((part, i) => (i ? [<wbr key={i} />, part] : [part]));
const percent = (part: number, whole: number) => (whole ? `${Math.round((part / whole) * 100)}%` : EMPTY_VALUE);
const dayLabel = (day: unknown) =>
  new Date(`${day}T00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric" });

export function Dashboard() {
  // The chosen app lives in the URL, so a reload or a bookmark keeps it.
  const [site, setSite] = useState<string | null>(() =>
    typeof window === "undefined" ? null : new URLSearchParams(location.search).get("site"),
  );
  const [days, setDays] = useState<number>(30);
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
      const res = await fetch(`/api/stats?${query}`);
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
  }, [site, days]);

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  // Titles drop the domain suffix ("devvsam.com" reads "devvsam"); the switcher keeps the full hostname.
  const name = stats?.sites.find((s) => s.key === stats.site)?.label.replace(/\.[^.]+$/, "");
  useEffect(() => {
    document.title = name ? `${name} analytics` : APP_NAME;
  }, [name]);

  function chooseSite(key: string) {
    setSite(key);
    const url = new URL(location.href);
    url.searchParams.set("site", key);
    history.replaceState(null, "", url);
  }

  async function signOut() {
    await fetch("/api/logout", { method: "POST" });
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
  const pages = stats?.pages ?? [];

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-3 py-6 sm:px-4">
      <header className="flex flex-wrap items-center gap-3">
        {/* Full width on phones, so the controls get their own row under the title. */}
        <h1 className="w-full type-title sm:me-auto sm:w-auto">{name ?? APP_NAME}</h1>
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

      <div className="flex flex-wrap items-center justify-between gap-3">
        <SkeletonSwap
          className="min-w-0 flex-1 basis-sm"
          loading={!totals}
          label="Loading totals"
          fallback={<SkeletonText type="heading" className="max-w-md" />}
        >
          {totals && (totals.visitors ? (
            <p className="flex flex-wrap items-baseline gap-x-2">
              <span className="type-heading data">{count(totals.visitors)}</span>
              <span className="type-body-sm text-text-2 data">
                visitors, {count(totals.pageviews)} pageviews, {count(totals.sessions)} visits.{" "}
                {count(totals.returning)} came back for another visit ({percent(totals.returning, totals.visitors)}).
              </span>
            </p>
          ) : (
            <p className="type-body-sm text-text-2">No visitors in this range.</p>
          ))}
        </SkeletonSwap>
        <SegmentedControl size="sm" aria-label="Date range" value={String(days)} onValueChange={(v) => setDays(Number(v))}>
          {RANGES.map((r) => <SegmentedControlItem key={r} value={String(r)}>{r} days</SegmentedControlItem>)}
        </SegmentedControl>
      </div>

      <Chart
        type="line"
        title="Visitors and pageviews"
        label={`Visitors and pageviews, last ${stats?.days ?? days} days`}
        data={totals?.pageviews ? stats!.daily : []}
        xKey="day"
        xFormat={dayLabel}
        unit="count"
        legend
        height={220}
        loading={!stats}
        empty="No pageviews in this range"
        config={{ day: { label: "Day" }, visitors: { label: "Visitors" }, pageviews: { label: "Pageviews" } }}
      />

      <Table
        title="Pages"
        footer="Time is the average per view, counted only while the page is visible. Read means scrolled at least 75%."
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
              <TableRow key={p.path}>
                <TableCell mono className="whitespace-normal">{breakable(p.path)}</TableCell>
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
              <TableRow key={r.source ?? ""}>
                <TableCell>{r.source ?? "Direct or unknown"}</TableCell>
                <TableCell numeric>{count(r.visits)}</TableCell>
              </TableRow>
            ))
          ) : (
            <TableEmpty colSpan={2} title="No visits in this range" />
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
      const res = await fetch("/api/login", { method: "POST", body: JSON.stringify({ password: values.password }) });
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
