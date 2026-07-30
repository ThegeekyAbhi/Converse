import { apiFetch } from "@/lib/api/client";
import type { TokenRequest, TokenResponse } from "@/lib/api/types";

export function createRoomToken(body?: TokenRequest) {
  return apiFetch<TokenResponse>("/rooms/token", {
    method: "POST",
    body: JSON.stringify(body ?? {}),
  });
}
