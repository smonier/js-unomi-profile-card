export interface UnomiProfileCardProps {
  "jcr:title"?: string;
  unomiProperties?: string[] | string;
  formatedProperties?: string;
}

export interface UnomiProfileCardContextProps {
  siteKey?: string;
  locale: string;
  workspace: string;
  isEdit: boolean;
  nodeUuid?: string;
}

export interface UnomiProfileCardClientProps {
  unomiProperties: string[] | string;
  layout: string;
  formatedProperties?: string;
  context: UnomiProfileCardContextProps;
}
