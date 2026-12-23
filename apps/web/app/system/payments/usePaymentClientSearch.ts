"use client";

import { useEffect, useRef, useState } from "react";
import { listClients } from "@/lib/api";
import type { ClientChoice } from "@/lib/payment-utils";

export function usePaymentClientSearch(
  selected: ClientChoice | null,
  onSelect: (client: ClientChoice | null) => void,
) {
  const searchVersion = useRef(0);

  const [query, setQuery] = useState("");

  const [results, setResults] = useState<ClientChoice[]>([]);

  const [loading, setLoading] = useState(false);

  const [open, setOpen] = useState(false);

  const [active, setActive] = useState(-1);

  const [searchError, setSearchError] = useState(false);

  const [retry, setRetry] = useState(0);

  const selectedText = selected
    ? `${selected.full_name}${selected.batch_number ? ` · ${selected.batch_number}` : ""}`
    : "";

  useEffect(() => {
    if (selected) {
      setQuery(selectedText);
    }
  }, [selected, selectedText]);

  useEffect(() => {
    const term = query.trim();

    if (selected || term.length < 2) {
      setResults([]);

      setLoading(false);

      setSearchError(false);

      return;
    }

    const requestVersion = searchVersion.current;

    let cancelled = false;

    const timer = setTimeout(() => {
      setLoading(true);

      setSearchError(false);

      void listClients({ q: term })
        .then((page) => {
          if (cancelled || requestVersion !== searchVersion.current) {
            return;
          }

          setResults(page.results);

          setOpen(true);

          setActive(-1);
        })
        .catch(() => {
          if (!cancelled && requestVersion === searchVersion.current) {
            setSearchError(true);
          }
        })
        .finally(() => {
          if (!cancelled && requestVersion === searchVersion.current) {
            setLoading(false);
          }
        });
    }, 250);

    return () => {
      cancelled = true;

      clearTimeout(timer);
    };
  }, [query, retry, selected]);

  function changeQuery(value: string) {
    searchVersion.current += 1;

    setQuery(value);

    if (selected) {
      onSelect(null);
    }

    setResults([]);

    setLoading(false);

    setSearchError(false);

    setActive(-1);

    setOpen(value.trim().length >= 2);
  }
  function retrySearch() {
    searchVersion.current += 1;

    setRetry((current) => {
      return current + 1;
    });
  }
  return {
    query,
    results,
    loading,
    open,
    setOpen,
    active,
    setActive,
    searchError,
    selectedText,
    changeQuery,
    retrySearch,
  };
}
