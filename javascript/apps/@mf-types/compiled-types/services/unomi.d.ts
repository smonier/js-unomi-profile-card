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
type UnomiRuntimeConfig = {
    siteKey?: string;
    serverBaseUrl?: string;
    baseUrl?: string;
};
export declare const setUnomiRuntimeConfig: (config: UnomiRuntimeConfig) => void;
export declare const getCardName: (systemTags: unknown) => string;
export declare const encodePropertySelection: (metadata: UnomiPropertyMetadata) => string;
export declare const decodePropertySelection: (value: string) => {
    propertyId: string;
    metadata?: UnomiPropertyMetadata;
};
export declare const getSelectionPropertyId: (value: string) => string;
export declare const buildSelectionMetadataMap: (values: string[]) => Map<string, UnomiPropertyMetadata>;
export declare const fetchFormattedPropertiesFromJahia: (nodeUuid: string, workspace: string, language?: string) => Promise<string | null>;
export declare const parseFormattedProperties: (raw?: string | null) => Map<string, UnomiPropertyMetadata>;
export declare const fetchProfileProperties: () => Promise<UnomiPropertyType[]>;
export declare const fetchPropertyById: (propertyId: string) => Promise<UnomiPropertyMetadata | null>;
export declare const fetchProfileContext: (propertiesToDisplay: string[]) => Promise<Record<string, unknown> | null>;
export declare const resolvePropertiesMetadata: (propertyIds: string[], formattedProperties?: string | null, seedMetadata?: Map<string, UnomiPropertyMetadata>) => Promise<Map<string, UnomiPropertyMetadata>>;
export declare const buildPropertyOptions: () => Promise<{
    label: string;
    value: string;
    group: string;
}[]>;
export declare const normalizeValues: (value: string[] | string | null | undefined) => string[];
export {};
