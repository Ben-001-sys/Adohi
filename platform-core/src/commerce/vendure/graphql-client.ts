import { invalidState, unprocessable } from "../../common/errors";

export type GraphqlResult<T> = {
  data: T;
  token?: string;
};

export async function vendureGraphql<T>(input: {
  url: string;
  query: string;
  variables?: Record<string, unknown>;
  token?: string | null;
  channelToken?: string;
  channelHeader?: string;
  authHeader?: string;
}): Promise<GraphqlResult<T>> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (input.token) {
    headers.Authorization = `Bearer ${input.token}`;
  }
  if (input.channelToken) {
    headers[input.channelHeader ?? "vendure-token"] = input.channelToken;
  }
  const response = await fetch(input.url, {
    method: "POST",
    headers,
    body: JSON.stringify({ query: input.query, variables: input.variables ?? {} }),
  });
  const authHeader = input.authHeader ?? "vendure-auth-token";
  const token = response.headers.get(authHeader) ?? undefined;
  const payload = (await response.json()) as {
    data?: T;
    errors?: Array<{ message: string }>;
  };
  if (!response.ok) {
    throw invalidState(`Vendure HTTP ${response.status}`);
  }
  if (payload.errors?.length) {
    throw unprocessable(payload.errors.map((error) => error.message).join("; "));
  }
  if (!payload.data) {
    throw invalidState("Vendure returned no data");
  }
  return { data: payload.data, token };
}

export async function vendureGraphqlUpload<T>(input: {
  url: string;
  query: string;
  files: Array<{ buffer: Buffer; filename: string; mimetype: string }>;
  token?: string | null;
  authHeader?: string;
}): Promise<GraphqlResult<T>> {
  const operations = {
    query: input.query,
    variables: { input: input.files.map(() => ({ file: null })) },
  };
  const map: Record<string, string[]> = {};
  input.files.forEach((_, index) => {
    map[String(index)] = [`variables.input.${index}.file`];
  });
  const form = new FormData();
  form.set("operations", JSON.stringify(operations));
  form.set("map", JSON.stringify(map));
  for (const [index, file] of input.files.entries()) {
    form.set(String(index), new Blob([new Uint8Array(file.buffer)], { type: file.mimetype }), file.filename);
  }
  const headers: Record<string, string> = {};
  if (input.token) {
    headers.Authorization = `Bearer ${input.token}`;
  }
  const response = await fetch(input.url, { method: "POST", headers, body: form });
  const authHeader = input.authHeader ?? "vendure-auth-token";
  const token = response.headers.get(authHeader) ?? undefined;
  const payload = (await response.json()) as {
    data?: T;
    errors?: Array<{ message: string }>;
  };
  if (!response.ok) {
    throw invalidState(`Vendure HTTP ${response.status}`);
  }
  if (payload.errors?.length) {
    throw unprocessable(payload.errors.map((error) => error.message).join("; "));
  }
  if (!payload.data) {
    throw invalidState("Vendure returned no data");
  }
  return { data: payload.data, token };
}

export function assertEngineResult<T extends { __typename?: string; errorCode?: string; message?: string }>(
  result: T,
  okTypes: string[],
): T {
  if (result.errorCode || (result.__typename && !okTypes.includes(result.__typename))) {
    throw unprocessable(result.message ?? result.errorCode ?? "Commerce operation failed", {
      errorCode: result.errorCode,
      typename: result.__typename,
    });
  }
  return result;
}
