/**
 * 独立ミニゲームのエンジン非依存ドメイン。
 *
 * 境界（docs/game-design/minigames.md）:
 * - 通常調理（cooking の applyTechnique / TasteScore / 在庫）には一切触れない。
 * - 参加は任意。このモジュールの結果が料理・試食・在庫・店舗の状態を変えることはない。
 * - 結果は入力イベント列と定義から決定的に計算する。描画・アニメーションのタイミングは入力に含めない。
 * - キャンセルは外部状態を変えない。報酬確定は transactionId で冪等・原子的に行う。
 *
 * ゲーム固有のルール（種類・スコア式・報酬額）は仕様未決定のため、MiniGameDefinition を
 * 呼び出し側から注入する。このモジュールはゲーム内容を持たない。
 */

export type MiniGameStatus = "ready" | "playing" | "completed" | "cancelled";

export type MiniGameErrorCode =
  | "invalid_definition"
  | "invalid_session_id"
  | "invalid_status"
  | "invalid_input"
  | "input_out_of_order"
  | "input_limit_reached"
  | "not_complete"
  | "invalid_transaction_id"
  | "transaction_conflict"
  | "not_completed_result"
  | "invalid_result_context"
  | "invalid_reward_grant";

export type Outcome<T> = { ok: true; value: T } | { ok: false; code: MiniGameErrorCode };

export interface MiniGameInput {
  /** 1始まりの連番。順序と重複をこの値で検査する。 */
  readonly seq: number;
  readonly kind: string;
  /** 任意の数値入力。有限数のみ受理する。 */
  readonly value?: number;
}

export interface MiniGameDefinition<S> {
  /** 安定ID（英数字・._- のみ、英字始まり）。 */
  readonly gameId: string;
  readonly inputKinds: readonly string[];
  readonly maxInputs: number;
  initialState(): S;
  /** 純関数。同じ state と input からは常に同じ結果を返すこと。 */
  reduce(state: S, input: MiniGameInput): S;
  isComplete(state: S): boolean;
  score(state: S): number;
}

/** Optional Story acquisition context; generic/optional mini-games may omit it. */
export interface MiniGameContext {
  readonly eventId: string;
  readonly ingredientId: string;
}

export interface MiniGameSession<S> {
  readonly sessionId: string;
  readonly gameId: string;
  readonly context?: MiniGameContext;
  readonly status: MiniGameStatus;
  readonly inputs: readonly MiniGameInput[];
  readonly state: S;
}

export interface MiniGameResult {
  readonly sessionId: string;
  readonly gameId: string;
  readonly context?: MiniGameContext;
  readonly completed: boolean;
  readonly score?: number;
}

export interface RewardGrant {
  readonly kind: string;
  readonly amount: number;
}

/** 完了結果から付与内容を決める純関数。報酬額は仕様未決定のため注入する。 */
export type RewardPolicy = (result: MiniGameResult) => readonly RewardGrant[];

export interface RewardRecord {
  readonly transactionId: string;
  readonly sessionId: string;
  readonly gameId: string;
  readonly result: MiniGameResult;
  readonly grants: readonly RewardGrant[];
}

export interface RewardLedger {
  readonly records: Readonly<Record<string, RewardRecord>>;
}

export interface CommitRewardValue {
  readonly ledger: RewardLedger;
  readonly status: "applied" | "already_applied";
  readonly record: RewardRecord;
}

const GAME_ID_PATTERN = /^[A-Za-z][A-Za-z0-9._-]*$/;

export function emptyRewardLedger(): RewardLedger {
  return { records: {} };
}

export function validateDefinition<S>(definition: MiniGameDefinition<S>): Outcome<true> {
  if (typeof definition.gameId !== "string" || !GAME_ID_PATTERN.test(definition.gameId)) return fail("invalid_definition");
  if (!Array.isArray(definition.inputKinds) || definition.inputKinds.length === 0) return fail("invalid_definition");
  const kinds = new Set<string>();
  for (const kind of definition.inputKinds) {
    if (typeof kind !== "string" || kind.length === 0 || kinds.has(kind)) return fail("invalid_definition");
    kinds.add(kind);
  }
  if (!Number.isInteger(definition.maxInputs) || definition.maxInputs <= 0) return fail("invalid_definition");
  return { ok: true, value: true };
}

export function createSession<S>(definition: MiniGameDefinition<S>, sessionId: string, context?: MiniGameContext): Outcome<MiniGameSession<S>> {
  const valid = validateDefinition(definition);
  if (!valid.ok) return valid;
  if (!isNonEmptyString(sessionId)) return fail("invalid_session_id");
  if (context && (!isNonEmptyString(context.eventId) || !isNonEmptyString(context.ingredientId))) return fail("invalid_result_context");
  return {
    ok: true,
    value: {
      sessionId,
      gameId: definition.gameId,
      ...(context ? { context: { eventId: context.eventId, ingredientId: context.ingredientId } } : {}),
      status: "ready",
      inputs: [],
      state: definition.initialState(),
    },
  };
}

export function startSession<S>(session: MiniGameSession<S>): Outcome<MiniGameSession<S>> {
  if (session.status !== "ready") return fail("invalid_status");
  return { ok: true, value: { ...session, status: "playing" } };
}

export function applyInput<S>(
  definition: MiniGameDefinition<S>,
  session: MiniGameSession<S>,
  input: MiniGameInput,
): Outcome<MiniGameSession<S>> {
  if (session.status !== "playing") return fail("invalid_status");
  if (session.gameId !== definition.gameId) return fail("invalid_definition");
  if (!isValidInputShape(input) || !definition.inputKinds.includes(input.kind)) return fail("invalid_input");
  if (input.seq !== session.inputs.length + 1) return fail("input_out_of_order");
  if (session.inputs.length >= definition.maxInputs) return fail("input_limit_reached");
  const normalized: MiniGameInput = input.value === undefined
    ? { seq: input.seq, kind: input.kind }
    : { seq: input.seq, kind: input.kind, value: input.value };
  return {
    ok: true,
    value: {
      ...session,
      inputs: [...session.inputs, normalized],
      state: definition.reduce(session.state, normalized),
    },
  };
}

/** 完了条件を満たしたセッションを確定する。未達成なら拒否し、何も変えない。 */
export function completeSession<S>(
  definition: MiniGameDefinition<S>,
  session: MiniGameSession<S>,
): Outcome<{ session: MiniGameSession<S>; result: MiniGameResult }> {
  if (session.status !== "playing") return fail("invalid_status");
  if (session.gameId !== definition.gameId) return fail("invalid_definition");
  if (!definition.isComplete(session.state)) return fail("not_complete");
  const score = definition.score(session.state);
  if (!Number.isFinite(score)) return fail("invalid_definition");
  const result: MiniGameResult = {
    sessionId: session.sessionId,
    gameId: session.gameId,
    ...(session.context ? { context: { ...session.context } } : {}),
    completed: true,
    score,
  };
  return { ok: true, value: { session: { ...session, status: "completed" }, result } };
}

/** 途中・開始前のキャンセル。結果は completed:false で、スコアも報酬も生じない。 */
export function cancelSession<S>(
  session: MiniGameSession<S>,
): Outcome<{ session: MiniGameSession<S>; result: MiniGameResult }> {
  if (session.status !== "ready" && session.status !== "playing") return fail("invalid_status");
  return {
    ok: true,
    value: {
      session: { ...session, status: "cancelled" },
      result: {
        sessionId: session.sessionId,
        gameId: session.gameId,
        ...(session.context ? { context: { ...session.context } } : {}),
        completed: false,
      },
    },
  };
}

/** 同じ入力列を与えれば常に同じ結果を返す（決定性の検証にも使う）。 */
export function replaySession<S>(
  definition: MiniGameDefinition<S>,
  sessionId: string,
  inputs: readonly MiniGameInput[],
  context?: MiniGameContext,
): Outcome<MiniGameResult> {
  const created = createSession(definition, sessionId, context);
  if (!created.ok) return created;
  const started = startSession(created.value);
  if (!started.ok) return started;
  let session = started.value;
  for (const input of inputs) {
    const next = applyInput(definition, session, input);
    if (!next.ok) return next;
    session = next.value;
  }
  const completed = completeSession(definition, session);
  if (!completed.ok) return completed;
  return { ok: true, value: completed.value.result };
}

/**
 * 完了結果の報酬を transactionId で確定する。
 * - 同一 transactionId・同一 sessionId の再送は already_applied（台帳は変わらない）。
 * - 同一 transactionId で別内容は transaction_conflict。
 * - 完了していない結果には報酬を出さない。
 * 戻り値の ledger は新しいオブジェクトで、入力の台帳は変更しない。呼び出し側は
 * 付与内容を同一トランザクションで反映すること。
 */
export function commitReward(
  ledger: RewardLedger,
  transactionId: string,
  result: MiniGameResult,
  gameId: string,
  policy: RewardPolicy,
): Outcome<CommitRewardValue> {
  if (!isNonEmptyString(transactionId)) return fail("invalid_transaction_id");
  if (!result.completed || result.score === undefined || !Number.isFinite(result.score)) return fail("not_completed_result");
  if (!isNonEmptyString(result.sessionId) || result.gameId !== gameId || !isNonEmptyString(gameId)) return fail("invalid_result_context");
  const existing = Object.prototype.hasOwnProperty.call(ledger.records, transactionId)
    ? ledger.records[transactionId]
    : undefined;
  if (existing) {
    if (existing.sessionId !== result.sessionId || existing.gameId !== gameId || JSON.stringify(existing.result) !== JSON.stringify(result)) return fail("transaction_conflict");
    return { ok: true, value: { ledger, status: "already_applied", record: existing } };
  }
  const storedResult: MiniGameResult = { ...result, ...(result.context ? { context: { ...result.context } } : {}) };
  const policyResult: MiniGameResult = { ...storedResult, ...(storedResult.context ? { context: { ...storedResult.context } } : {}) };
  const grants: RewardGrant[] = [];
  for (const grant of policy(policyResult)) {
    if (!isNonEmptyString(grant.kind) || !Number.isFinite(grant.amount) || grant.amount < 0) return fail("invalid_reward_grant");
    grants.push({ kind: grant.kind, amount: grant.amount });
  }
  const record: RewardRecord = { transactionId, sessionId: storedResult.sessionId, gameId, result: storedResult, grants };
  return {
    ok: true,
    value: { ledger: { records: { ...ledger.records, [transactionId]: record } }, status: "applied", record },
  };
}

/**
 * Acquisition-specific guard. It accepts only a completed result produced for
 * the exact event, ingredient, and game configured by the caller. The returned
 * ledger/grants must be committed with Story unlock and initial stock atomically.
 */
export function commitAcquisitionReward<S>(
  ledger: RewardLedger,
  transactionId: string,
  definition: MiniGameDefinition<S>,
  session: MiniGameSession<S>,
  result: MiniGameResult,
  expected: MiniGameContext & { readonly gameId: string },
  policy: RewardPolicy,
): Outcome<CommitRewardValue> {
  if (session.status !== "completed" || session.sessionId !== result.sessionId) return fail("not_completed_result");
  if (!isNonEmptyString(expected.eventId) || !isNonEmptyString(expected.ingredientId) || !isNonEmptyString(expected.gameId) ||
      definition.gameId !== expected.gameId || session.gameId !== expected.gameId || result.gameId !== expected.gameId ||
      session.context?.eventId !== expected.eventId || session.context?.ingredientId !== expected.ingredientId ||
      result.context?.eventId !== expected.eventId || result.context?.ingredientId !== expected.ingredientId) {
    return fail("invalid_result_context");
  }
  const priorAcquisition = Object.values(ledger.records).find((record) =>
    record.result.context?.eventId === expected.eventId && record.result.context?.ingredientId === expected.ingredientId,
  );
  if (priorAcquisition) {
    if (priorAcquisition.gameId !== expected.gameId || JSON.stringify(priorAcquisition.result) !== JSON.stringify(result)) return fail("transaction_conflict");
    return { ok: true, value: { ledger, status: "already_applied", record: priorAcquisition } };
  }
  const replayed = replaySession(definition, session.sessionId, session.inputs, session.context);
  if (!replayed.ok || replayed.value.sessionId !== result.sessionId || replayed.value.gameId !== result.gameId ||
      replayed.value.completed !== result.completed || replayed.value.score !== result.score ||
      replayed.value.context?.eventId !== result.context?.eventId || replayed.value.context?.ingredientId !== result.context?.ingredientId) {
    return fail("invalid_result_context");
  }
  return commitReward(ledger, transactionId, result, expected.gameId, policy);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isValidInputShape(input: MiniGameInput): boolean {
  if (typeof input !== "object" || input === null) return false;
  if (!Number.isInteger(input.seq) || input.seq <= 0) return false;
  if (!isNonEmptyString(input.kind)) return false;
  if (input.value !== undefined && !Number.isFinite(input.value)) return false;
  return true;
}

function fail(code: MiniGameErrorCode): { ok: false; code: MiniGameErrorCode } {
  return { ok: false, code };
}
