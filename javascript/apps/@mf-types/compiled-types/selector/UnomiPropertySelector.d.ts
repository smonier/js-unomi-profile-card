interface SelectorField {
    readOnly?: boolean;
    name: string;
}
interface UnomiPropertySelectorProps {
    field: SelectorField;
    id: string;
    value?: string[] | string | null;
    onChange: (value: string[] | string) => void;
}
export declare const UnomiPropertySelector: React.FC<UnomiPropertySelectorProps>;
export {};
