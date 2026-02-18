import { useEffect, useMemo, useState } from "react";
import type { FC } from "react";
import styles from "./UnomiProfileCard.module.css";
import {
  buildSelectionMetadataMap,
  fetchFormattedPropertiesFromJahia,
  fetchProfileContext,
  getSelectionPropertyId,
  normalizeValues,
  resolvePropertiesMetadata,
  setUnomiRuntimeConfig,
} from "../../services/unomi";
import { ProfileCardTranslationProvider, useProfileCardTranslation } from "../../i18n/translation";
import type { UnomiProfileCardClientProps } from "./types";

const CORE_PROPERTIES = ["firstName", "lastName", "email", "profilePictureUrl"];

type Status = "loading" | "ready" | "error";

type PropertyMeta = {
  propertyId: string;
  propertyName: string;
  cardName: string;
  type: string;
};

const ISO_DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const ISO_DATETIME =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})?$/;

const inferTypeFromValue = (value: unknown) => {
  if (typeof value !== "string") {
    return null;
  }
  if (ISO_DATE_ONLY.test(value)) {
    return "date";
  }
  if (ISO_DATETIME.test(value)) {
    return "datetime";
  }
  return null;
};

const humanizePropertyId = (propertyId: string) => {
  if (!propertyId) {
    return "";
  }
  const lastSegment = propertyId.split(/[.:/]/).pop() || propertyId;
  const withSpaces = lastSegment
    .replace(/[_-]+/g, " ")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z0-9]+)/g, "$1 $2");
  const normalized = withSpaces.replace(/\s+/g, " ").trim();
  if (!normalized) {
    return propertyId;
  }
  return normalized.charAt(0).toUpperCase() + normalized.slice(1);
};

const formatValue = (
  value: unknown,
  type: string,
  locale: string,
  t: (key: string, fallback?: string) => string,
): string => {
  if (value === null || value === undefined) {
    return "";
  }

  if (Array.isArray(value)) {
    return value
      .map((item) => formatValue(item, type, locale, t))
      .filter(Boolean)
      .join(", ");
  }

  const normalizedType = typeof type === "string" ? type.toLowerCase() : "string";
  const inferredType = normalizedType === "string" ? inferTypeFromValue(value) : null;
  const effectiveType = inferredType || normalizedType;

  if (typeof value === "boolean" || effectiveType === "boolean") {
    const boolValue = typeof value === "boolean" ? value : String(value) === "true";
    return boolValue ? t("yes", "Yes") : t("no", "No");
  }

  if (effectiveType === "date" || effectiveType === "datetime") {
    const isDateOnly = effectiveType === "date";
    const date = new Date(value as string);
    if (!Number.isNaN(date.getTime())) {
      const options: Intl.DateTimeFormatOptions = {
        year: "numeric",
        month: "short",
        day: "2-digit",
      };
      if (!isDateOnly) {
        options.hour = "2-digit";
        options.minute = "2-digit";
      }
      return new Intl.DateTimeFormat(locale || undefined, options).format(date);
    }
  }

  return String(value);
};

const useUnomiProfile = ({
  propertyIds,
  formatedProperties,
  selectionMetadata,
}: {
  propertyIds: string[];
  formatedProperties?: string;
  selectionMetadata: Map<string, PropertyMeta>;
}) => {
  const [status, setStatus] = useState<Status>("loading");
  const [error, setError] = useState<string | null>(null);
  const [profileProps, setProfileProps] = useState<Record<string, unknown> | null>(null);
  const [metadata, setMetadata] = useState<Map<string, PropertyMeta>>(new Map());

  useEffect(() => {
    let isMounted = true;

    const loadProfile = async () => {
      setStatus("loading");
      setError(null);
      try {
        const uniqueUnomiProperties = Array.from(new Set(propertyIds)).filter(Boolean);
        const requiredProperties = Array.from(
          new Set([...uniqueUnomiProperties, ...CORE_PROPERTIES]),
        );
        const profile = await fetchProfileContext(requiredProperties);
        const meta = await resolvePropertiesMetadata(
          uniqueUnomiProperties,
          formatedProperties,
          selectionMetadata,
        );
        if (!isMounted) {
          return;
        }
        setProfileProps(profile);
        setMetadata(meta);
        setStatus("ready");
      } catch (e) {
        if (!isMounted) {
          return;
        }
        setError(e instanceof Error ? e.message : "Failed to load profile");
        setStatus("error");
      }
    };

    if (propertyIds.length > 0) {
      loadProfile();
    } else {
      setStatus("ready");
      setProfileProps(null);
      setMetadata(new Map());
    }

    return () => {
      isMounted = false;
    };
  }, [formatedProperties, propertyIds, selectionMetadata]);

  return { status, error, profileProps, metadata };
};

const ProfileCardContent: FC<UnomiProfileCardClientProps> = ({
  unomiProperties,
  layout,
  formatedProperties,
  context,
}) => {
  if (typeof window !== "undefined" && context.siteKey) {
    setUnomiRuntimeConfig({ siteKey: context.siteKey });
  }
  const { t, language } = useProfileCardTranslation();
  const selectionValues = useMemo(() => normalizeValues(unomiProperties), [unomiProperties]);
  const [resolvedFormattedProperties, setResolvedFormattedProperties] = useState<
    string | undefined
  >(formatedProperties || undefined);

  useEffect(() => {
    setResolvedFormattedProperties(formatedProperties || undefined);
  }, [formatedProperties]);

  useEffect(() => {
    if (resolvedFormattedProperties) {
      return;
    }
    if (!context.nodeUuid) {
      return;
    }
    let isMounted = true;
    const loadFormatted = async () => {
      const formatted = await fetchFormattedPropertiesFromJahia(
        context.nodeUuid || "",
        context.workspace || "LIVE",
        context.locale,
      );
      if (!isMounted || !formatted) {
        return;
      }
      setResolvedFormattedProperties(formatted);
    };
    loadFormatted();
    return () => {
      isMounted = false;
    };
  }, [context.locale, context.nodeUuid, context.workspace, resolvedFormattedProperties]);
  const propertyIds = useMemo(() => {
    const seen = new Set<string>();
    return selectionValues
      .map((value) => getSelectionPropertyId(value))
      .filter((propertyId) => {
        if (!propertyId || seen.has(propertyId)) {
          return false;
        }
        seen.add(propertyId);
        return true;
      });
  }, [selectionValues]);
  const selectionMetadata = useMemo(
    () => buildSelectionMetadataMap(selectionValues),
    [selectionValues],
  );
  const { status, error, profileProps, metadata } = useUnomiProfile({
    propertyIds,
    formatedProperties: resolvedFormattedProperties,
    selectionMetadata,
  });

  const groupedProperties = useMemo(() => {
    const grouped = new Map<string, Array<{ name: string; value: unknown; type: string }>>();
    if (!profileProps) {
      return grouped;
    }

    propertyIds
      .filter((property) => property && !CORE_PROPERTIES.includes(property))
      .forEach((propertyId) => {
        const value = profileProps[propertyId];
        if (value === undefined) {
          return;
        }
        const meta = metadata.get(propertyId);
        const fallbackCardName = t("defaultCard", "Main Data");
        const cardName = meta?.cardName || fallbackCardName;
        const rawName = meta?.propertyName;
        const name =
          rawName && rawName !== propertyId ? rawName : humanizePropertyId(propertyId);
        const type = meta?.type || "string";
        if (!grouped.has(cardName)) {
          grouped.set(cardName, []);
        }
        grouped.get(cardName)?.push({ name, value, type });
      });

    return grouped;
  }, [metadata, profileProps, propertyIds, t]);

  const [expandedState, setExpandedState] = useState<Record<string, boolean>>({});
  const [activeTab, setActiveTab] = useState(0);

  useEffect(() => {
    const initialState: Record<string, boolean> = {};
    Array.from(groupedProperties.keys()).forEach((cardName) => {
      initialState[cardName] = false;
    });
    setExpandedState(initialState);
    setActiveTab(0);
  }, [groupedProperties]);

  const getStringProp = (key: string) => {
    const value = profileProps?.[key];
    return typeof value === "string" ? value : "";
  };

  const firstName = getStringProp("firstName");
  const lastName = getStringProp("lastName");
  const profileName = `${firstName} ${lastName}`.trim();
  const avatarLetter = profileName ? profileName.slice(0, 1) : "?";
  const email = getStringProp("email") || undefined;
  const avatarUrl = getStringProp("profilePictureUrl") || undefined;

  if (status === "loading") {
    return <div className={styles.message}>{t("loading", "Loading profile...")}</div>;
  }

  if (status === "error") {
    return (
      <div className={`${styles.message} ${styles.error}`}>
        {t("profileError", "Unable to load profile data.")}
        {error ? ` (${error})` : ""}
      </div>
    );
  }

  if (!propertyIds.length) {
    return <div className={styles.message}>{t("emptySelection", "No properties selected.")}</div>;
  }

  if (!profileProps) {
    return (
      <div className={styles.message}>
        {t("profileUnavailable", "Profile data is not available.")}
      </div>
    );
  }

  const cardNames = Array.from(groupedProperties.keys());

  const renderPropertyRows = (properties: Array<{ name: string; value: unknown; type: string }>) => (
    <div className={styles.accordionContent}>
      {properties.map(({ name, value, type }, index) => (
        <div key={`${name}-${index}`} className={styles.propertyRow}>
          <span className={styles.propertyName}>{name}</span>
          <span className={styles.propertyValue}>{
            formatValue(value, type, language, t)
          }</span>
        </div>
      ))}
    </div>
  );

  if (layout === "tabs") {
    const activeCard = cardNames[activeTab] || cardNames[0];
    const activeProps = activeCard ? groupedProperties.get(activeCard) || [] : [];

    return (
      <div className={styles.card}>
        <div className={styles.tabsLayout}>
          <aside className={styles.sidePanel}>
            <div className={styles.avatar}>
              {avatarUrl ? <img src={avatarUrl} alt={profileName} /> : avatarLetter}
            </div>
            <div className={styles.title}>{profileName || t("unknownName", "Unknown Name")}</div>
            <div className={styles.subtitle}>{email || t("emailNotAvailable", "Email not available")}</div>
          </aside>
          <section>
            <div className={styles.tabList}>
              {cardNames.map((cardName, index) => (
                <button
                  key={cardName}
                  className={`${styles.tabButton} ${
                    index === activeTab ? styles.tabButtonActive : ""
                  }`}
                  type="button"
                  onClick={() => setActiveTab(index)}
                >
                  {cardName}
                </button>
              ))}
            </div>
            {activeProps.length ? renderPropertyRows(activeProps) : null}
          </section>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.card}>
      <div className={styles.header}>
        <div className={styles.avatar}>
          {avatarUrl ? <img src={avatarUrl} alt={profileName} /> : avatarLetter}
        </div>
        <div className={styles.title}>{profileName || t("unknownName", "Unknown Name")}</div>
        <div className={styles.subtitle}>{email || t("emailNotAvailable", "Email not available")}</div>
      </div>

      <div className={styles.toolbar}>
        <button
          type="button"
          className={styles.button}
          onClick={() =>
            setExpandedState(
              cardNames.reduce((acc, cardName) => ({ ...acc, [cardName]: true }), {}),
            )
          }
        >
          {t("expandAll", "Expand all")}
        </button>
        <button
          type="button"
          className={styles.button}
          onClick={() =>
            setExpandedState(
              cardNames.reduce((acc, cardName) => ({ ...acc, [cardName]: false }), {}),
            )
          }
        >
          {t("collapseAll", "Collapse all")}
        </button>
      </div>

      {cardNames.map((cardName) => (
        <div key={cardName} className={styles.accordion}>
          <div
            className={styles.accordionHeader}
            role="button"
            tabIndex={0}
            onClick={() =>
              setExpandedState((prev) => ({ ...prev, [cardName]: !prev[cardName] }))
            }
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                setExpandedState((prev) => ({ ...prev, [cardName]: !prev[cardName] }));
              }
            }}
          >
            <span>{cardName}</span>
            <span>{expandedState[cardName] ? "−" : "+"}</span>
          </div>
          {expandedState[cardName] &&
            renderPropertyRows(groupedProperties.get(cardName) || [])}
        </div>
      ))}
    </div>
  );
};

const UnomiProfileCard: FC<UnomiProfileCardClientProps> = (props) => {
  const normalizedProps = {
    ...props,
    unomiProperties: normalizeValues(props.unomiProperties),
    layout: props.layout || "card",
  };

  return (
    <ProfileCardTranslationProvider locale={props.context.locale}>
      <div className={styles.root}>
        <ProfileCardContent {...normalizedProps} />
      </div>
    </ProfileCardTranslationProvider>
  );
};

export default UnomiProfileCard;
