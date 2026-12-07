// Parsing + validation for the monitored_searches create/edit form.
// Kept free of Astro/Cloudflare imports so it runs under `npm test`.

/** Raw form values as strings, used to re-fill the form after a validation error. */
export type SearchFormValues = {
  name: string;
  query: string;
  min_price: string;
  max_price: string;
  exclude_bumped: boolean;
  use_llm: boolean;
  alert_price: string;
};

/** Values ready to bind into the monitored_searches INSERT/UPDATE. */
export type SearchFields = {
  name: string;
  query: string;
  min_price: number;
  max_price: number | null;
  exclude_bumped: 0 | 1;
  use_llm: 0 | 1;
  /** null in LLM mode: the INSERT stores NULL and the UPDATE keeps the existing value. */
  alert_price: number | null;
};

export type SearchRow = {
  name: string;
  query: string;
  min_price: number | null;
  max_price: number | null;
  exclude_bumped: number;
  use_llm: number;
  alert_price: number | null;
};

export const DEFAULT_FORM: SearchFormValues = {
  name: "",
  query: "",
  min_price: "1.00",
  max_price: "",
  exclude_bumped: true,
  use_llm: true,
  alert_price: "",
};

type FormLike = { get(name: string): unknown };

const str = (data: FormLike, key: string) => {
  const v = data.get(key);
  return typeof v === "string" ? v.trim() : "";
};

export function readSearchForm(data: FormLike): SearchFormValues {
  return {
    name: str(data, "name"),
    query: str(data, "query"),
    min_price: str(data, "min_price"),
    max_price: str(data, "max_price"),
    exclude_bumped: data.get("exclude_bumped") === "on",
    use_llm: data.get("use_llm") === "on",
    alert_price: str(data, "alert_price"),
  };
}

export function rowToForm(row: SearchRow): SearchFormValues {
  const money = (v: number | null) => (v === null || v === undefined ? "" : String(v));
  return {
    name: row.name ?? "",
    query: row.query ?? "",
    min_price: money(row.min_price),
    max_price: money(row.max_price),
    exclude_bumped: !!row.exclude_bumped,
    use_llm: !!row.use_llm,
    alert_price: money(row.alert_price),
  };
}

/** Throws an Error with a user-facing message when the form is invalid. */
export function validateSearchForm(f: SearchFormValues): SearchFields {
  if (!f.name || !f.query) throw new Error("Name and Query are required.");

  const nonNegative = (raw: string, label: string) => {
    const n = Number(raw);
    if (!Number.isFinite(n) || n < 0) throw new Error(`${label} must be a number of 0 or more.`);
    return n;
  };
  // Range behaviour unchanged: empty min defaults to 1, empty max = no ceiling.
  const min_price = f.min_price === "" ? 1 : nonNegative(f.min_price, "Min Price");
  const max_price = f.max_price === "" ? null : nonNegative(f.max_price, "Max Price");

  let alert_price: number | null = null;
  if (!f.use_llm) {
    if (f.alert_price === "") {
      throw new Error("Alert price is required when LLM analysis is off. Without it the search never sends alerts.");
    }
    const n = Number(f.alert_price);
    if (!Number.isFinite(n) || n <= 0) throw new Error("Alert price must be a positive number.");
    alert_price = n;
  }

  return {
    name: f.name,
    query: f.query,
    min_price,
    max_price,
    exclude_bumped: f.exclude_bumped ? 1 : 0,
    use_llm: f.use_llm ? 1 : 0,
    alert_price,
  };
}

/** Text for the search list's mode badge. */
export function modeLabel(row: { use_llm: number; alert_price: number | null }): string {
  if (row.use_llm) return "LLM";
  if (row.alert_price === null || row.alert_price === undefined) return "Alert price missing";
  return `Alert ≤ S$${Number(row.alert_price).toFixed(2)}`;
}
