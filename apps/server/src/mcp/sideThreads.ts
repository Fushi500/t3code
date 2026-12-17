import { OrchestratorMcpFailure, type ThreadId } from "@t3tools/contracts";
import { sideThreads } from "@t3tools/provider-core/server/orchestrationInstructions";
import * as Effect from "effect/Effect";
import * as Semaphore from "effect/Semaphore";
import type * as ThreadManagement from "../orchestration-v2/ThreadManagementService.ts";
import { unavailable } from "./threadAccess.ts";

export const SIDE_THREAD_PREFIX = "mcp:side:";

// Admission and dispatch must be atomic across MCP sessions. Use the existing
// live index so a restart or a failed launch cannot leak an in-memory slot.
const admission = Semaphore.makeUnsafe(1);

export const withSideThreadSlot =
  (
    threads: Pick<ThreadManagement.ThreadManagementService["Service"], "listActiveShellIndex">,
    id: ThreadId,
    limit = sideThreads?.maxConcurrentThreads,
  ) =>
  <A, E, R>(dispatch: Effect.Effect<A, E, R>) => {
    if (!id.startsWith(SIDE_THREAD_PREFIX) || limit === undefined) return dispatch;
    return admission.withPermits(1)(
      Effect.gen(function* () {
        const index = yield* threads.listActiveShellIndex().pipe(Effect.mapError(unavailable));
        const active = index.filter(
          (entry) => entry.mayBeLive && entry.id.startsWith(SIDE_THREAD_PREFIX),
        );
        if (active.length >= limit && !active.some((entry) => entry.id === id)) {
          return yield* new OrchestratorMcpFailure({
            code: "invalid_request",
            message: `All ${limit} autonomous side thread slots are busy. Continue locally or coordinate with an active peer.`,
          });
        }
        return yield* dispatch;
      }),
    );
  };
