/**
 * Tiny in-memory stand-in for the Supabase query builder, for testing server
 * actions. Records every write and answers reads from `responses`.
 */
export type FakeResult = { data: unknown; error: { message: string } | null };

export interface RecordedCall {
  table: string;
  op: "select" | "update" | "upsert" | "insert" | "delete";
  values?: unknown;
  filters: Array<[string, string, unknown]>;
  range?: [number, number];
}

export function createFakeSupabase(options: {
  userId?: string;
  /** Answer for a call; return undefined for `{ data: null, error: null }`. */
  respond?: (call: RecordedCall) => FakeResult | undefined;
}) {
  const calls: RecordedCall[] = [];

  const from = (table: string) => {
    const call: RecordedCall = { table, op: "select", filters: [] };
    let recorded = false;
    const record = () => {
      if (!recorded) calls.push(call);
      recorded = true;
    };
    const builder = {
      select: () => builder,
      order: () => builder,
      range: (start: number, end: number) => {
        call.range = [start, end];
        return builder;
      },
      single: () => builder,
      maybeSingle: () => builder,
      eq: (column: string, value: unknown) => {
        call.filters.push(["eq", column, value]);
        return builder;
      },
      in: (column: string, value: unknown) => {
        call.filters.push(["in", column, value]);
        return builder;
      },
      update: (values: unknown) => {
        call.op = "update";
        call.values = values;
        return builder;
      },
      upsert: (values: unknown) => {
        call.op = "upsert";
        call.values = values;
        return builder;
      },
      insert: (values: unknown) => {
        call.op = "insert";
        call.values = values;
        return builder;
      },
      delete: () => {
        call.op = "delete";
        return builder;
      },
      then<R>(resolve: (value: FakeResult) => R, reject?: (reason: unknown) => R) {
        record();
        try {
          return Promise.resolve(resolve(options.respond?.(call) ?? { data: null, error: null }));
        } catch (error) {
          return reject ? Promise.resolve(reject(error)) : Promise.reject(error);
        }
      },
    };
    return builder;
  };

  const client = {
    auth: {
      getUser: async () => ({
        data: { user: { id: options.userId ?? "user-1", is_anonymous: false } },
        error: null,
      }),
    },
    from,
  };

  return { client, calls };
}

export function formData(values: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.append(key, value);
  return data;
}
