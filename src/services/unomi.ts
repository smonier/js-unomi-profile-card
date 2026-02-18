export interface UnomiPropertyMetadata {
  propertyId: string;
  propertyName: string;
  cardName: string;
  type: string;
}

interface UnomiPropertyType {
  metadata?: {
    id?: string;
    name?: string;
    systemTags?: unknown;
  };
  valueTypeId?: string;
  type?: string;
}

const DEFAULT_CARD_NAME = "Main Data";
const DEFAULT_TIMEOUT_MS = 8000;
const CARD_TAG_PREFIX = "cardDataTag";
const SELECTION_PREFIX = "unomi::";
const SELECTION_PARTS = 4;

type UnomiRuntimeConfig = {
  siteKey?: string;
  serverBaseUrl?: string;
  baseUrl?: string;
};

let runtimeConfig: UnomiRuntimeConfig = {};

export const setUnomiRuntimeConfig = (config: UnomiRuntimeConfig) => {
  runtimeConfig = { ...runtimeConfig, ...config };
};

const getSiteKey = () => {
  if (typeof window === "undefined") {
    return runtimeConfig.siteKey || "";
  }
  return (
    runtimeConfig.siteKey ||
    window.contextJsParameters?.siteKey ||
    window.contextJsParameters?.site?.key ||
    window.digitalData?.scope ||
    ""
  );
};

const getServerBaseUrl = () => {
  if (typeof window === "undefined") {
    return runtimeConfig.serverBaseUrl || "";
  }
  if (runtimeConfig.serverBaseUrl) {
    return runtimeConfig.serverBaseUrl;
  }
  const protocol = window.location?.protocol || "";
  const host = window.location?.host || "";
  if (protocol && host) {
    return `${protocol}//${host}`;
  }
  return window.location?.origin || "";
};

const getProxyBaseUrl = () => {
  if (typeof window === "undefined") {
    return "";
  }
  const siteKey = getSiteKey();
  if (!siteKey) {
    return "";
  }
  const origin = getServerBaseUrl();
  if (!origin) {
    return "";
  }
  return `${origin}/modules/jexperience/proxy/${siteKey}`.replace(/\/$/, "");
};

const getPublicContextServerUrl = () => {
  if (typeof window === "undefined") {
    return "";
  }
  const publicUrl = window.digitalData?.contextServerPublicUrl;
  if (!publicUrl) {
    return "";
  }
  return publicUrl.replace(/\/$/, "");
};

const getBaseUrl = () => {
  return runtimeConfig.baseUrl || getPublicContextServerUrl() || getProxyBaseUrl();
};

const getGraphqlUrl = () => {
  if (typeof window === "undefined") {
    return "";
  }
  const contextPath = window.contextJsParameters?.contextPath || "";
  return `${contextPath}/modules/graphql`;
};

const withAbortTimeout = (timeoutMs: number, signal?: AbortSignal) => {
  const controller = new AbortController();

  const onAbort = () => {
    controller.abort();
  };

  if (signal) {
    if (signal.aborted) {
      controller.abort();
    } else {
      signal.addEventListener("abort", onAbort, { once: true });
    }
  }

  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  const cleanup = () => {
    clearTimeout(timeoutId);
    if (signal) {
      signal.removeEventListener("abort", onAbort);
    }
  };

  return { signal: controller.signal, cleanup };
};

const fetchJson = async <T>(
  url: string,
  options: RequestInit,
  timeoutMs: number = DEFAULT_TIMEOUT_MS,
  signal?: AbortSignal,
): Promise<T> => {
  const { signal: combinedSignal, cleanup } = withAbortTimeout(timeoutMs, signal);
  try {
    const response = await fetch(url, { ...options, signal: combinedSignal });
    if (!response.ok) {
      throw new Error(`Unomi request failed (${response.status})`);
    }
    return (await response.json()) as T;
  } finally {
    cleanup();
  }
};

const normalizeSystemTags = (systemTags: unknown): string[] => {
  if (Array.isArray(systemTags)) {
    return systemTags.filter((tag): tag is string => typeof tag === "string");
  }
  return [];
};

export const getCardName = (systemTags: unknown) => {
  const tags = normalizeSystemTags(systemTags);
  for (const tag of tags) {
    if (tag.startsWith(CARD_TAG_PREFIX)) {
      const parts = tag.split("/");
      if (parts.length > 3) {
        return parts[parts.length - 1];
      }
    }
  }
  return DEFAULT_CARD_NAME;
};

export const encodePropertySelection = (metadata: UnomiPropertyMetadata) => {
  const parts = [
    metadata.cardName || DEFAULT_CARD_NAME,
    metadata.propertyName || metadata.propertyId,
    metadata.type || "string",
    metadata.propertyId,
  ].map((value) => encodeURIComponent(value || ""));

  return `${SELECTION_PREFIX}${parts.join("|")}`;
};

export const decodePropertySelection = (value: string) => {
  if (!value.startsWith(SELECTION_PREFIX)) {
    return { propertyId: value } as { propertyId: string; metadata?: UnomiPropertyMetadata };
  }
  const payload = value.slice(SELECTION_PREFIX.length);
  const parts = payload.split("|");
  if (parts.length < SELECTION_PARTS) {
    const fallbackId = decodeURIComponent(parts[parts.length - 1] || "");
    return {
      propertyId: fallbackId || value,
    } as { propertyId: string; metadata?: UnomiPropertyMetadata };
  }
  const [cardNameRaw, propertyNameRaw, typeRaw, propertyIdRaw] = parts;
  const propertyId = decodeURIComponent(propertyIdRaw || "");
  if (!propertyId) {
    return { propertyId: value } as { propertyId: string; metadata?: UnomiPropertyMetadata };
  }
  const cardName = decodeURIComponent(cardNameRaw || "") || DEFAULT_CARD_NAME;
  const propertyName =
    decodeURIComponent(propertyNameRaw || "") || propertyId;
  const type = decodeURIComponent(typeRaw || "") || "string";

  return {
    propertyId,
    metadata: {
      propertyId,
      propertyName,
      cardName,
      type,
    },
  };
};

export const getSelectionPropertyId = (value: string) =>
  decodePropertySelection(value).propertyId;

export const buildSelectionMetadataMap = (values: string[]) => {
  const map = new Map<string, UnomiPropertyMetadata>();
  values.forEach((value) => {
    const decoded = decodePropertySelection(value);
    if (decoded.metadata) {
      map.set(decoded.propertyId, decoded.metadata);
    }
  });
  return map;
};

type JahiaProperty = {
  name?: string;
  value?: string | null;
  values?: Array<string | null> | null;
};

type JahiaFormattedPropertiesResponse = {
  data?: {
    jcr?: {
      nodeById?: {
        properties?: JahiaProperty[] | null;
      } | null;
    } | null;
  };
  errors?: Array<{ message?: string }> | null;
};

export const fetchFormattedPropertiesFromJahia = async (
  nodeUuid: string,
  workspace: string,
  language?: string,
) => {
  if (typeof window === "undefined") {
    return null;
  }
  const graphqlUrl = getGraphqlUrl();
  if (!graphqlUrl) {
    return null;
  }
  const query = `
    query getFormattedProperties($workspace: Workspace!, $id: String!, $language: String) {
      jcr(workspace: $workspace) {
        nodeById(uuid: $id) {
          properties(names: ["formatedProperties"], language: $language) {
            name
            value
            values
          }
        }
      }
    }
  `;
  try {
    const response = await fetchJson<JahiaFormattedPropertiesResponse>(
      graphqlUrl,
      {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          operationName: "getFormattedProperties",
          query,
          variables: {
            workspace,
            id: nodeUuid,
            language,
          },
        }),
      },
    );
    if (response?.errors?.length) {
      return null;
    }
    const property = response?.data?.jcr?.nodeById?.properties?.find(
      (item) => item?.name === "formatedProperties",
    );
    if (!property) {
      return null;
    }
    if (property.value) {
      return property.value;
    }
    if (property.values?.length) {
      return property.values.find((value) => typeof value === "string") || null;
    }
    return null;
  } catch {
    return null;
  }
};

export const parseFormattedProperties = (raw?: string | null) => {
  if (!raw) {
    return new Map<string, UnomiPropertyMetadata>();
  }
  const parseJson = (value: string) => {
    const parsed = JSON.parse(value);
    if (!Array.isArray(parsed)) {
      return new Map<string, UnomiPropertyMetadata>();
    }
    const entries = parsed
      .filter((item) => item && typeof item === "object")
      .map((item) => {
        const propertyId = typeof item.propertyId === "string" ? item.propertyId : "";
        const rawPropertyName =
          typeof item.propertyName === "string" ? item.propertyName : "";
        const rawCardName = typeof item.cardName === "string" ? item.cardName : "";
        const propertyName = rawPropertyName.trim() ? rawPropertyName : propertyId;
        const cardName = rawCardName.trim() ? rawCardName : DEFAULT_CARD_NAME;
        const type = typeof item.type === "string" ? item.type : "string";
        if (!propertyId) {
          return null;
        }
        return [propertyId, { propertyId, propertyName, cardName, type }] as const;
      })
      .filter(Boolean) as Array<readonly [string, UnomiPropertyMetadata]>;

    return new Map(entries);
  };

  const normalizeRichText = (value: string) =>
    value
      .replace(/<\/?p[^>]*>/gi, "")
      .replace(/<br\s*\/?>/gi, "")
      .replace(/&nbsp;/gi, " ")
      .replace(/&quot;|&#34;/gi, "\"")
      .replace(/&amp;/gi, "&")
      .replace(/&lt;/gi, "<")
      .replace(/&gt;/gi, ">")
      .trim();

  try {
    return parseJson(raw);
  } catch {
    try {
      const normalized = normalizeRichText(raw);
      const match = normalized.match(/\[[\s\S]*\]/);
      if (!match) {
        return new Map<string, UnomiPropertyMetadata>();
      }
      return parseJson(match[0]);
    } catch {
      return new Map<string, UnomiPropertyMetadata>();
    }
  }
};

export const fetchProfileProperties = async () => {
  const baseUrl = getBaseUrl();
  if (!baseUrl) {
    throw new Error("Unomi base URL is not configured");
  }

  const siteKey = getSiteKey();
  const url = `${baseUrl}/cxs/profiles/properties/targets/profiles`;
  return fetchJson<UnomiPropertyType[]>(
    url,
    {
      method: "GET",
      headers: {
        Accept: "application/json",
        ...(siteKey ? { "Site-Key": siteKey } : {}),
      },
      credentials: "include",
    },
  );
};

const propertyCache = new Map<string, UnomiPropertyMetadata>();

export const fetchPropertyById = async (propertyId: string) => {
  if (propertyCache.has(propertyId)) {
    return propertyCache.get(propertyId) || null;
  }

  const baseUrl = getBaseUrl();
  if (!baseUrl) {
    throw new Error("Unomi base URL is not configured");
  }

  const siteKey = getSiteKey();
  const url = `${baseUrl}/cxs/profiles/properties/${encodeURIComponent(propertyId)}`;
  const property = await fetchJson<UnomiPropertyType>(
    url,
    {
      method: "GET",
      headers: {
        Accept: "application/json",
        ...(siteKey ? { "Site-Key": siteKey } : {}),
      },
      credentials: "include",
    },
  );

  const metadata = property?.metadata;
  const resolved = {
    propertyId: metadata?.id || propertyId,
    propertyName: metadata?.name || propertyId,
    cardName: getCardName(metadata?.systemTags),
    type: property?.valueTypeId || property?.type || "string",
  };

  propertyCache.set(propertyId, resolved);
  return resolved;
};

const getCookie = (name: string) => {
  if (typeof document === "undefined") {
    return null;
  }
  const value = `; ${document.cookie}`;
  const parts = value.split(`; ${name}=`);
  if (parts.length === 2) {
    return parts.pop()?.split(";").shift() || null;
  }
  return null;
};

const getSessionId = () => {
  if (typeof window === "undefined") {
    return null;
  }
  return window.cxs?.sessionId || getCookie("wem-session-id");
};

const buildSource = () => {
  if (typeof window === "undefined") {
    return null;
  }
  const siteKey = getSiteKey() || "unknown";
  return {
    itemId: window.digitalData?.page?.pageInfo?.pageID || document?.location?.pathname || "unknown",
    itemType: "page",
    scope: siteKey,
  };
};

export const fetchProfileContext = async (propertiesToDisplay: string[]) => {
  const baseUrl = getBaseUrl();
  if (!baseUrl) {
    throw new Error("Unomi base URL is not configured");
  }

  const sessionId = getSessionId();
  if (!sessionId) {
    throw new Error("Missing Unomi session ID");
  }

  const uniqueProperties = Array.from(new Set(propertiesToDisplay));

  const url = `${baseUrl}/context.json`;
  const siteKey = getSiteKey();
  const source = buildSource();
  const body = {
    requiredProfileProperties: uniqueProperties,
    sessionId,
    ...(source ? { source } : {}),
  };

  const data = await fetchJson<{ profileProperties?: Record<string, unknown> }>(
    url,
    {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        ...(siteKey ? { "Site-Key": siteKey } : {}),
      },
      credentials: "include",
      body: JSON.stringify(body),
    },
  );

  return data?.profileProperties || null;
};

export const resolvePropertiesMetadata = async (
  propertyIds: string[],
  formattedProperties?: string | null,
  seedMetadata?: Map<string, UnomiPropertyMetadata>,
) => {
  const cache = parseFormattedProperties(formattedProperties);
  if (seedMetadata) {
    seedMetadata.forEach((metadata, propertyId) => {
      if (!cache.has(propertyId)) {
        cache.set(propertyId, metadata);
      }
    });
  }
  const missingIds = propertyIds.filter((id) => !cache.has(id));
  const missingIdSet = new Set(missingIds);

  if (missingIds.length > 0) {
    try {
      const properties = await fetchProfileProperties();
      properties.forEach((property) => {
        const metadata = property?.metadata;
        if (!metadata?.id) {
          return;
        }
        const resolved = {
          propertyId: metadata.id,
          propertyName: metadata.name || metadata.id,
          cardName: getCardName(metadata.systemTags),
          type: property?.valueTypeId || property?.type || "string",
        };
        propertyCache.set(metadata.id, resolved);
        if (missingIdSet.has(metadata.id)) {
          cache.set(metadata.id, resolved);
        }
      });
    } catch {
      // Ignore and fallback to per-property fetch below.
    }
  }

  const remainingIds = propertyIds.filter((id) => !cache.has(id));
  if (remainingIds.length > 0) {
    const fetched: Array<[string, UnomiPropertyMetadata] | null> = await Promise.all(
      remainingIds.map(async (id) => {
        try {
          const metadata = await fetchPropertyById(id);
          return metadata ? ([id, metadata] as [string, UnomiPropertyMetadata]) : null;
        } catch {
          return null;
        }
      }),
    );

    fetched.forEach((entry) => {
      if (!entry) {
        return;
      }
      const [propertyId, metadata] = entry;
      cache.set(propertyId, metadata);
    });
  }

  return cache;
};

export const buildPropertyOptions = async () => {
  const properties = await fetchProfileProperties();
  return properties
    .map((property) => {
      const metadata = property?.metadata;
      if (!metadata?.id || !metadata?.name) {
        return null;
      }
      const cardName = getCardName(metadata.systemTags);
      const type = property?.valueTypeId || property?.type || "string";
      const optionMetadata: UnomiPropertyMetadata = {
        propertyId: metadata.id,
        propertyName: metadata.name,
        cardName,
        type,
      };
      return {
        group: cardName,
        label: `${cardName} - ${metadata.name}`,
        value: encodePropertySelection(optionMetadata),
      };
    })
    .filter(
      (item): item is { label: string; value: string; group: string } =>
        Boolean(
          item &&
            typeof item.label === "string" &&
            typeof item.value === "string" &&
            typeof item.group === "string",
        ),
    )
    .sort((a, b) => a.label.localeCompare(b.label));
};

export const normalizeValues = (value: string[] | string | null | undefined) => {
  if (!value) {
    return [] as string[];
  }
  return Array.isArray(value) ? value : [value];
};
