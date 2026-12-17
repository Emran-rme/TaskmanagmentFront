import { useCallback } from "react";
import { useSelector } from "react-redux";
import type { RootState } from "../store";
export function useAccess() {
  const { user, token } = useSelector((s: RootState) => s.auth);
  const api = useCallback(
    async <T = unknown>(
      path: string,
      method = "GET",
      body?: unknown,
    ): Promise<T> => {
      const r = await fetch("/api/" + path, {
        method,
        headers: {
          Authorization: "Bearer " + token,
          "Content-Type": "application/json",
        },
        cache: "no-store",
        body: JSON.stringify(body),
      });
      const val = await r.json().catch(() => null);
      if (!r.ok)
        throw new Error(
          val?.message || "مورد یافت نشد یا در نقش و شرکت فعلی دسترسی ندارید.",
        );
      return val;
    },
    [token],
  );
  return { api, user, token };
}
