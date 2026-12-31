"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { listUserActivityAction, type UserActivityResult } from "@/lib/admin/userActivityActions";
import {
  filterUserActivity,
  formatActivityDate,
  sortUserActivity,
  type UserActivityFilter,
  type UserActivityRow,
  type UserActivitySortDir,
  type UserActivitySortKey,
} from "@/lib/admin/userActivity";

const REFRESH_MS = 60_000;
const FILTERS: {
  id: UserActivityFilter;
  label: string;
  summaryKey: "all" | "none" | "one" | "twoPlus" | "unconfirmed";
}[] = [
  { id: "all", label: "All registered users", summaryKey: "all" },
  { id: "none", label: "0 completed sessions", summaryKey: "none" },
  { id: "one", label: "1 completed session", summaryKey: "one" },
  { id: "two_plus", label: "2 or more completed sessions", summaryKey: "twoPlus" },
  { id: "unconfirmed", label: "Unconfirmed email addresses", summaryKey: "unconfirmed" },
];

const COLUMNS: { key: UserActivitySortKey; label: string }[] = [
  { key: "username", label: "Username" },
  { key: "email", label: "Email" },
  { key: "createdAt", label: "Account created" },
  { key: "completedSessions", label: "Completed sessions" },
  { key: "lastCompletedAt", label: "Most recent session" },
];

function usernameLabel(row: UserActivityRow): string {
  return row.username?.trim() || "No username yet";
}

function emailLabel(row: UserActivityRow): string {
  return row.email?.trim() || "No email";
}

export function UserActivityClient({ initial }: { initial: UserActivityResult }) {
  const [data, setData] = useState(initial);
  const [filter, setFilter] = useState<UserActivityFilter>("all");
  const [query, setQuery] = useState("");
  const [sortKey, setSortKey] = useState<UserActivitySortKey>("createdAt");
  const [sortDir, setSortDir] = useState<UserActivitySortDir>("desc");

  useEffect(() => {
    const timer = window.setInterval(() => {
      void listUserActivityAction().then((next) => {
        if (next.ok) setData(next);
      });
    }, REFRESH_MS);
    return () => window.clearInterval(timer);
  }, []);

  const visible = useMemo(() => {
    if (!data.ok) return [];
    return sortUserActivity(filterUserActivity(data.rows, filter, query), sortKey, sortDir);
  }, [data, filter, query, sortKey, sortDir]);

  function toggleSort(key: UserActivitySortKey) {
    if (sortKey === key) {
      setSortDir((current) => (current === "asc" ? "desc" : "asc"));
      return;
    }
    setSortKey(key);
    setSortDir(key === "username" || key === "email" ? "asc" : "desc");
  }

  return (
    <main className="mx-auto max-w-6xl px-5 py-12 sm:px-8">
      <p className="text-sm">
        <Link href="/admin" className="font-semibold text-[var(--violet)]">
          Owner review
        </Link>
      </p>
      <h1
        className="mt-3 font-[family-name:var(--font-fraunces)] text-3xl"
        style={{
          fontVariationSettings: '"opsz" 72, "SOFT" 50, "WONK" 1, "wght" 550',
        }}
      >
        User activity
      </h1>
      <p className="mt-3 text-sm leading-relaxed" style={{ color: "var(--foreground-muted)" }}>
        Registered accounts and completed practice sessions. This page is private.
      </p>

      {!data.ok ? (
        <p className="mt-6 text-sm">{data.message}</p>
      ) : (
        <>
          <section className="mt-8" aria-labelledby="activity-summary-heading">
            <h2 id="activity-summary-heading" className="sr-only">
              Summary
            </h2>
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {FILTERS.map((item) => {
                const selected = filter === item.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setFilter(item.id)}
                      className="flex min-h-24 w-full flex-col rounded-2xl border px-4 py-4 text-left"
                      style={{
                        borderColor: selected ? "var(--violet)" : "var(--hairline)",
                        background: selected ? "var(--surface)" : "transparent",
                      }}
                    >
                      <span className="text-2xl font-semibold tabular-nums">
                        {data.summary[item.summaryKey]}
                      </span>
                      <span className="mt-2 text-sm" style={{ color: "var(--foreground-muted)" }}>
                        {item.label}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-end">
            <label className="block min-w-0 flex-1 text-sm font-semibold">
              Search
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Username or email"
                className="mt-2 min-h-11 w-full rounded-2xl border bg-transparent px-4 text-sm font-normal"
                style={{ borderColor: "var(--hairline)" }}
              />
            </label>
            <p className="text-sm" style={{ color: "var(--foreground-muted)" }} aria-live="polite">
              {visible.length} shown
            </p>
          </div>

          <div className="mt-4 flex gap-3 md:hidden">
            <label className="block min-w-0 flex-1 text-sm font-semibold">
              Sort by
              <select
                value={sortKey}
                onChange={(event) => {
                  const key = event.target.value as UserActivitySortKey;
                  setSortKey(key);
                  setSortDir(key === "username" || key === "email" ? "asc" : "desc");
                }}
                className="mt-2 min-h-11 w-full rounded-2xl border bg-transparent px-4 text-sm font-normal"
                style={{ borderColor: "var(--hairline)" }}
              >
                {COLUMNS.map((column) => (
                  <option key={column.key} value={column.key}>
                    {column.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm font-semibold">
              Order
              <select
                value={sortDir}
                onChange={(event) => setSortDir(event.target.value as UserActivitySortDir)}
                className="mt-2 min-h-11 w-full rounded-2xl border bg-transparent px-4 text-sm font-normal"
                style={{ borderColor: "var(--hairline)" }}
              >
                <option value="asc">Ascending</option>
                <option value="desc">Descending</option>
              </select>
            </label>
          </div>

          <div className="mt-6 hidden overflow-x-auto md:block">
            <table className="w-full min-w-[44rem] border-collapse text-left text-sm">
              <caption className="sr-only">Registered users and completed sessions</caption>
              <thead>
                <tr className="border-b" style={{ borderColor: "var(--hairline)" }}>
                  {COLUMNS.map((column) => {
                    const active = sortKey === column.key;
                    return (
                      <th
                        key={column.key}
                        scope="col"
                        aria-sort={active ? (sortDir === "asc" ? "ascending" : "descending") : "none"}
                        className="py-3 pr-4 font-semibold"
                      >
                        <button
                          type="button"
                          className="inline-flex min-h-11 items-center gap-1"
                          onClick={() => toggleSort(column.key)}
                        >
                          {column.label}
                          <span aria-hidden="true">{active ? (sortDir === "asc" ? "↑" : "↓") : ""}</span>
                        </button>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {visible.map((row) => (
                  <tr key={row.userId} className="border-b" style={{ borderColor: "var(--hairline)" }}>
                    <td className="py-3 pr-4">{usernameLabel(row)}</td>
                    <td className="py-3 pr-4 break-all">
                      {emailLabel(row)}
                      {!row.emailConfirmed ? (
                        <span className="mt-1 block text-xs" style={{ color: "var(--foreground-muted)" }}>
                          Email not confirmed
                        </span>
                      ) : null}
                    </td>
                    <td className="py-3 pr-4 whitespace-nowrap">{formatActivityDate(row.createdAt)}</td>
                    <td className="py-3 pr-4 tabular-nums">{row.completedSessions}</td>
                    <td className="py-3 whitespace-nowrap">{formatActivityDate(row.lastCompletedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="mt-6 space-y-3 md:hidden">
            {visible.map((row) => (
              <li
                key={row.userId}
                className="rounded-2xl border px-4 py-4"
                style={{ borderColor: "var(--hairline)" }}
              >
                <p className="font-semibold">{usernameLabel(row)}</p>
                <p className="mt-1 break-all text-sm">{emailLabel(row)}</p>
                <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
                  <div>
                    <dt style={{ color: "var(--foreground-muted)" }}>Account created</dt>
                    <dd>{formatActivityDate(row.createdAt)}</dd>
                  </div>
                  <div>
                    <dt style={{ color: "var(--foreground-muted)" }}>Completed sessions</dt>
                    <dd className="tabular-nums">{row.completedSessions}</dd>
                  </div>
                  <div className="col-span-2">
                    <dt style={{ color: "var(--foreground-muted)" }}>Most recent session</dt>
                    <dd>{formatActivityDate(row.lastCompletedAt)}</dd>
                  </div>
                </dl>
                {!row.emailConfirmed ? (
                  <p className="mt-3 text-sm" style={{ color: "var(--foreground-muted)" }}>
                    Email not confirmed
                  </p>
                ) : null}
              </li>
            ))}
          </ul>

          {visible.length === 0 ? (
            <p className="mt-6 text-sm" style={{ color: "var(--foreground-muted)" }}>
              No users match this filter.
            </p>
          ) : null}
        </>
      )}
    </main>
  );
}
