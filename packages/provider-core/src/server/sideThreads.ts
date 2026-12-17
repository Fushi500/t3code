import * as Option from "effect/Option";
import * as Schema from "effect/Schema";

const decode = Schema.decodeUnknownOption(
  Schema.fromJsonString(
    Schema.Struct({
      autonomousSideThreads: Schema.Literal(true),
      maxConcurrentThreads: Schema.Int.check(Schema.isBetween({ minimum: 1, maximum: 64 })),
      reuseExistingThreads: Schema.Boolean,
    }),
  ),
);

export function readSideThreads(raw: string | undefined) {
  return raw === undefined ? undefined : Option.getOrUndefined(decode(raw));
}

// The host supplies the user's standing request at startup, never a project file.
export const sideThreads = readSideThreads(process.env.T3CODE_SIDE_THREADS);

export function threadLaunchGuidance(policy: typeof sideThreads) {
  if (!policy)
    return 'only when the user asks for a new thread. "Subagent", "delegate", and "parallel" never mean one.';
  return `on request. The user also requests autonomous specialist threads across projects for substantial independent work needing ongoing dialogue. Only the lead may start them, in its own project. ${policy.reuseExistingThreads ? "First list and read relevant peers, then reuse a suitable one with `t3_thread_send`. " : ""}For a new autonomous specialist use only \`t3_thread_launch\` with \`sideThread:true\`, a stable \`clientRequestId\`, and a scoped message. At most ${policy.maxConcurrentThreads} active across the host. Never retry a full limit as a manual launch. No recursive launches. Honor user restrictions, spending limits and provider preferences. One-off subagent requests still use delegation.`;
}
