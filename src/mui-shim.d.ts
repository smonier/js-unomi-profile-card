declare module "@mui/material" {
  export const Autocomplete: any;
  export const Box: any;
  export const Chip: any;
  export const CircularProgress: any;
  export const TextField: any;
  export const Typography: any;
}

declare module "@mui/material/Autocomplete" {
  export interface AutocompleteRenderInputParams {
    InputProps: {
      endAdornment?: unknown;
    };
  }
}
