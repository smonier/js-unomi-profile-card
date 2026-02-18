/// <reference types="vite/client" />

declare global {
  interface Window {
    contextJsParameters?: {
      contextPath?: string;
      siteKey?: string;
      site?: {
        key?: string;
      };
    };
    jahia?: {
      i18n?: {
        language?: string;
        loadNamespaces?: (namespaces: string | string[]) => Promise<void> | void;
      };
    };
    digitalData?: {
      scope?: string;
      contextServerPublicUrl?: string;
      page?: {
        pageInfo?: {
          pageID?: string;
        };
      };
    };
    cxs?: {
      sessionId?: string;
    };
  }
}

export {};
