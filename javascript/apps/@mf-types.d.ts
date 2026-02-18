
    export type RemoteKeys = 'REMOTE_ALIAS_IDENTIFIER/init';
    type PackageType<T> = T extends 'REMOTE_ALIAS_IDENTIFIER/init' ? typeof import('REMOTE_ALIAS_IDENTIFIER/init') :any;