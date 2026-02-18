import { useEffect, useMemo, useState } from "react";
import {
  Autocomplete,
  Box,
  CircularProgress,
  TextField,
  Typography,
} from "@mui/material";
import type { AutocompleteRenderInputParams } from "@mui/material/Autocomplete";
import type { HTMLAttributes, SyntheticEvent } from "react";
import {
  buildPropertyOptions,
  getSelectionPropertyId,
  normalizeValues,
} from "../services/unomi";
import { useProfileCardTranslation } from "../i18n/translation";
import styles from "./UnomiPropertySelector.module.css";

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

type Status = "loading" | "ready" | "error";
type Option = { label: string; value: string; group: string };

export const UnomiPropertySelector: React.FC<UnomiPropertySelectorProps> = ({
  field,
  id,
  value,
  onChange,
}) => {
  const { t } = useProfileCardTranslation();
  const [status, setStatus] = useState<Status>("loading");
  const [options, setOptions] = useState<Option[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const selectedValues = useMemo(() => normalizeValues(value), [value]);
  const selectedOptions = useMemo(() => {
    if (options.length === 0 || selectedValues.length === 0) {
      return [];
    }
    const optionMap = new Map(options.map((option) => [option.value, option]));
    const optionByPropertyId = new Map(
      options.map((option) => [getSelectionPropertyId(option.value), option]),
    );
    return selectedValues
      .map((valueKey) => optionMap.get(valueKey) || optionByPropertyId.get(valueKey))
      .filter((option): option is Option => Boolean(option));
  }, [options, selectedValues]);

  useEffect(() => {
    let isMounted = true;

    const loadOptions = async () => {
      setStatus("loading");
      setErrorMessage(null);
      try {
        const result = await buildPropertyOptions();
        if (!isMounted) {
          return;
        }
        setOptions(result);
        setStatus("ready");
      } catch (error) {
        if (!isMounted) {
          return;
        }
        setStatus("error");
        setErrorMessage(
          error instanceof Error ? error.message : t("selector.error", "Unable to load properties"),
        );
      }
    };

    loadOptions();

    return () => {
      isMounted = false;
    };
  }, []);

  const handleChange = (_: SyntheticEvent, value: Option[]) => {
    onChange(value.map((option) => option.value));
  };
  const isLoading = status === "loading";
  const renderOption = (
    optionProps: HTMLAttributes<HTMLLIElement>,
    option: Option,
    state: { selected: boolean },
  ) => {
    const { className, ...restProps } = optionProps;

    return (
      <li {...restProps} className={`${styles.option} ${className || ""}`}>
        <span className={styles.checkbox} aria-hidden="true">
          <input type="checkbox" checked={state.selected} readOnly />
        </span>
        <span className={styles.optionLabel}>{option.label}</span>
      </li>
    );
  };

  return (
    <div className={styles.container} data-selector-id={id}>
      {status === "loading" && (
        <Typography className={styles.message}>
          {t("selector.loading", "Loading Unomi properties...")}
        </Typography>
      )}
      {status === "error" && (
        <Typography className={`${styles.message} ${styles.error}`}>
          {errorMessage || t("selector.error", "Unable to load properties")}
        </Typography>
      )}
      {status === "ready" && (
        <Box>
          {options.length === 0 ? (
            <Typography className={styles.message}>
              {t("selector.empty", "No properties available")}
            </Typography>
          ) : (
            <Autocomplete<Option, true, false, false>
              multiple
              disableCloseOnSelect
              options={options}
              groupBy={(option: Option) => option.group}
              getOptionLabel={(option: Option) => option.label}
              isOptionEqualToValue={(option: Option, value: Option) => option.value === value.value}
              value={selectedOptions}
              onChange={handleChange}
              disabled={field.readOnly}
              loading={isLoading}
              renderTags={(
                _tagValue: Option[],
                _getTagProps: (args: { index: number }) => Record<string, unknown>,
              ) => null}
              renderOption={renderOption}
              renderInput={(params: AutocompleteRenderInputParams) => (
                <TextField
                  {...params}
                  label={t("selector.label", "Unomi properties")}
                  placeholder={t("selector.placeholder", "Select properties")}
                  InputProps={{
                    ...params.InputProps,
                    endAdornment: (
                      <>
                        {isLoading ? (
                          <CircularProgress color="inherit" size={18} />
                        ) : null}
                        {params.InputProps.endAdornment}
                      </>
                    ),
                  }}
                />
              )}
            />
          )}
        </Box>
      )}
    </div>
  );
};
