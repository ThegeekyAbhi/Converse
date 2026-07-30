"use client";

import { useMutation } from "@tanstack/react-query";

import { createRoomToken } from "@/lib/api/rooms";
import type { TokenRequest } from "@/lib/api/types";

export function useCreateRoomToken() {
  return useMutation({
    mutationFn: (body?: TokenRequest) => createRoomToken(body),
  });
}
