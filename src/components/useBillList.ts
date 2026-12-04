"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  BILL_TYPE_FILTERS,
  buildBillListHref,
  getBillListCacheKey,
  parseBillListParams,
  type BillListFilters,
  type BillListPage,
  type BillListSnapshot,
  type BillTypeFilter,
} from "@/lib/billList";

function pageFilters(page: BillListPage): BillListFilters {
  return { query: page.query, typeFilter: page.typeFilter, page: page.pagination.page };
}

function makeCache(snapshot: BillListSnapshot) {
  return new Map([...snapshot.pages, snapshot.page].map((page) => [getBillListCacheKey(pageFilters(page)), page]));
}

export function useBillList(initialSnapshot: BillListSnapshot) {
  const [currentPage, setCurrentPage] = useState(initialSnapshot.page);
  const [query, setQuery] = useState(initialSnapshot.page.query);
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState("");
  const [requested, setRequested] = useState(pageFilters(initialSnapshot.page));
  const current = useRef(initialSnapshot.page);
  const cache = useRef(makeCache(initialSnapshot));
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const requestId = useRef(0);
  const requestedFilters = useRef(requested);
  const replaceHistory = useRef(false);
  const request = useRef<{ controller: AbortController; query: string; includeTabs: boolean } | null>(null);

  const showPage = useCallback((page: BillListPage, replace: boolean) => {
    current.current = page;
    setCurrentPage(page);
    const href = buildBillListHref(pageFilters(page));
    if (`${window.location.pathname}${window.location.search}` !== href) {
      window.history[replace ? "replaceState" : "pushState"](null, "", href);
    }
  }, []);

  const navigate = useCallback(async (
    nextQuery: string,
    typeFilter: BillTypeFilter,
    page: number,
    replace = false
  ) => {
    if (searchTimer.current) clearTimeout(searchTimer.current);
    const filters = { query: nextQuery.trim(), typeFilter, page };
    requestedFilters.current = filters;
    replaceHistory.current = replace;
    setRequested(filters);
    setError("");
    const cached = cache.current.get(getBillListCacheKey(filters));
    if (cached) {
      requestId.current++;
      request.current?.controller.abort();
      request.current = null;
      setIsPending(false);
      showPage(cached, replace);
      return;
    }

    // A search fetch includes all first-page tabs, so rapid tab clicks can reuse it.
    if (request.current?.includeTabs && request.current.query === filters.query && page === 1) return;

    request.current?.controller.abort();
    const id = ++requestId.current;
    const controller = new AbortController();
    const includeTabs = !BILL_TYPE_FILTERS.every((type) => cache.current.has(
      getBillListCacheKey({ query: filters.query, typeFilter: type, page: 1 })
    ));
    request.current = { controller, query: filters.query, includeTabs };
    setIsPending(true);
    try {
      const params = new URL(buildBillListHref(filters), window.location.origin).searchParams;
      if (includeTabs) params.set("tabs", "1");
      const response = await fetch(`/api/bills/list?${params}`, { signal: controller.signal, cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to load bills.");
      if (id !== requestId.current) return;
      const snapshot = data as BillListSnapshot;
      for (const entry of [...snapshot.pages, snapshot.page]) {
        cache.current.set(getBillListCacheKey(pageFilters(entry)), entry);
      }
      // Retain instant first-page tabs while limiting memory used by older pages and searches.
      for (const [key, entry] of cache.current) {
        if (cache.current.size <= 80) break;
        if (entry.query !== snapshot.page.query || entry.pagination.page !== 1) cache.current.delete(key);
      }
      const selected = cache.current.get(getBillListCacheKey(requestedFilters.current)) || snapshot.page;
      showPage(selected, replaceHistory.current);
    } catch (cause) {
      if (id === requestId.current && !controller.signal.aborted) {
        setError(cause instanceof Error ? cause.message : "Unable to load bills. Please try again.");
      }
    } finally {
      if (id === requestId.current) {
        request.current = null;
        setIsPending(false);
      }
    }
  }, [showPage]);

  useEffect(() => {
    requestId.current++;
    request.current?.controller.abort();
    request.current = null;
    if (searchTimer.current) clearTimeout(searchTimer.current);
    cache.current = makeCache(initialSnapshot);
    current.current = initialSnapshot.page;
    requestedFilters.current = pageFilters(initialSnapshot.page);
    setCurrentPage(initialSnapshot.page);
    setQuery(initialSnapshot.page.query);
    setRequested(requestedFilters.current);
    setIsPending(false);
    setError("");
  }, [initialSnapshot]);

  useEffect(() => {
    const restore = () => {
      const filters = parseBillListParams(Object.fromEntries(new URLSearchParams(window.location.search)));
      setQuery(filters.query);
      void navigate(filters.query, filters.typeFilter, filters.page, true);
    };
    window.addEventListener("popstate", restore);
    return () => {
      window.removeEventListener("popstate", restore);
      if (searchTimer.current) clearTimeout(searchTimer.current);
      requestId.current++;
      request.current?.controller.abort();
    };
  }, [navigate]);

  function selectType(type: BillTypeFilter) {
    const cached = cache.current.get(getBillListCacheKey({ query: current.current.query, typeFilter: type, page: 1 }));
    if (cached) showPage(cached, false);
    void navigate(query, type, 1, query.trim() !== current.current.query);
  }

  function search(value: string) {
    setQuery(value);
    if (searchTimer.current) clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => {
      void navigate(value, requestedFilters.current.typeFilter, 1, true);
    }, 200);
  }

  function clearSearch() {
    setQuery("");
    void navigate("", current.current.typeFilter, 1, true);
  }

  function filterVehicle(vehicleNo: string) {
    setQuery(vehicleNo);
    void navigate(vehicleNo, current.current.typeFilter, 1);
  }

  return {
    currentPage, query, isPending, error, requested,
    selectType, search, clearSearch, filterVehicle, navigate,
    retry: () => void navigate(requestedFilters.current.query, requestedFilters.current.typeFilter, requestedFilters.current.page, true),
  };
}
