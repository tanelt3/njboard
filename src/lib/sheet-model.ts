export type SheetTable = { headers: string[]; rows: string[][] };

export type Team = {
  name: string;
  totalCents: number;
  initiatives: number;
};

export type BusinessArea = Team & { units: Team[] };

export type DashboardData = {
  teams: BusinessArea[];
  totalCents: number;
  initiativeCount: number;
  invalidValues: number;
  fetchedAt: string;
};

// Google Sheets exports formatted values, including both EU and US numbers.
export function parseMoney(value: string): number | null {
  let text = value.trim();
  if (!text) return 0;
  const accountingNegative = /^\(.*\)$/.test(text);
  if (accountingNegative) text = text.slice(1, -1);
  text = text.replace(/EUR|€/gi, "").replace(/[\s\u00a0\u202f']/g, "").replace(/−/g, "-");
  if (!/^[+-]?(?:\d[\d.,]*|[.,]\d+)$/.test(text)) return null;

  const comma = text.lastIndexOf(",");
  const dot = text.lastIndexOf(".");
  if (comma >= 0 && dot >= 0) {
    const decimal = comma > dot ? "," : ".";
    const grouping = decimal === "," ? "." : ",";
    text = text.split(grouping).join("").replace(decimal, ".");
  } else if (/^[+-]?\d{1,3}([.,]\d{3})+$/.test(text)) {
    text = text.replace(/[.,]/g, "");
  } else {
    text = text.replace(",", ".");
  }

  const amount = Number(text) * (accountingNegative ? -1 : 1);
  const cents = Math.round(amount * 100);
  return Number.isFinite(amount) && Number.isSafeInteger(cents) ? cents : null;
}

function byValue(a: Team, b: Team) {
  return b.totalCents - a.totalCents || a.name.localeCompare(b.name, "en", { numeric: true });
}

export function summarizeSheet(table: SheetTable): Omit<DashboardData, "fetchedAt"> {
  const headers = table.headers.map((header) => header.trim().replace(/\s+/g, " ").toLowerCase());
  const areaColumn = headers.findIndex((h) => /\bbusiness area$/.test(h));
  const unitColumn = headers.findIndex((h) => /\bbusiness unit$/.test(h));
  const nameColumn = areaColumn >= 0 ? areaColumn : headers.findIndex((h) => /^(team|meeskond)$/.test(h));
  const estimateColumn = headers.findIndex((h) => h.includes("annualized incremental value"));
  const valueColumn = estimateColumn >= 0 ? estimateColumn
    : headers.findIndex((h) => /^(?:total )?value\b|savings|sääst|väärtus/.test(h));
  if (headers.length && (nameColumn < 0 || valueColumn < 0)) {
    throw new Error("Missing Business Area (or Team) or value column.");
  }
  if (areaColumn >= 0 && unitColumn < 0) {
    throw new Error("Missing Business Unit column.");
  }

  // Keep units scoped to their area. A blank unit still contributes to the area.
  const groups = new Map<string, Map<string, Team>>();
  let invalidValues = 0;
  for (const row of table.rows) {
    const areaName = row[nameColumn]?.trim() || "Unassigned";
    const unitName = row[unitColumn]?.trim() || "";
    const amount = parseMoney(row[valueColumn] ?? "");
    if (amount === null) invalidValues += 1;
    const units = groups.get(areaName) ?? new Map<string, Team>();
    const unit = units.get(unitName) ?? { name: unitName, totalCents: 0, initiatives: 0 };
    unit.totalCents += amount ?? 0;
    unit.initiatives += 1;
    units.set(unitName, unit);
    groups.set(areaName, units);
  }
  const teams = Array.from(groups, ([name, group]) => {
    const units = [...group.values()].sort(byValue);
    return {
      name,
      initiatives: units.reduce((sum, unit) => sum + unit.initiatives, 0),
      totalCents: units.reduce((sum, unit) => sum + unit.totalCents, 0),
      units: unitColumn >= 0 ? units : [],
    };
  }).sort(byValue);
  return {
    teams,
    totalCents: teams.reduce((sum, area) => sum + area.totalCents, 0),
    initiativeCount: table.rows.length,
    invalidValues,
  };
}
