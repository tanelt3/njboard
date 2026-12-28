import assert from "node:assert/strict";
import test from "node:test";
import { parseSheetCsv } from "../src/lib/sheet-csv.ts";
import { parseMoney, summarizeSheet } from "../src/lib/sheet-model.ts";

test("rolls up business units within each area, including missing units, using the L0 estimate", () => {
  const table = parseSheetCsv([
    "Ajatempel,Please select your Business Area,Please select your Business Unit,Initiative name/title,Estimated (L0) annualized incremental value vs. 2026,Initiative owner",
    "1,North,Sales,One,120.50,A",
    "2,South,Sales,Two,40,B",
    "3,North, Sales ,Three,\"1 000,50 €\",C",
    "4,North,,Four,10,D",
    "5,South,Production,Five,0,E",
    "6,Central,,Six,300,F",
    ",,,,,",
  ].join("\n"));
  const summary = summarizeSheet(table);
  assert.equal(summary.totalCents, 147100);
  assert.equal(summary.initiativeCount, 6);
  assert.equal(summary.invalidValues, 0);
  assert.deepEqual(summary.teams, [
    { name: "North", initiatives: 3, totalCents: 113100, units: [
      { name: "Sales", initiatives: 2, totalCents: 112100 },
      { name: "", initiatives: 1, totalCents: 1000 },
    ] },
    { name: "Central", initiatives: 1, totalCents: 30000, units: [
      { name: "", initiatives: 1, totalCents: 30000 },
    ] },
    { name: "South", initiatives: 2, totalCents: 4000, units: [
      { name: "Sales", initiatives: 1, totalCents: 4000 },
      { name: "Production", initiatives: 1, totalCents: 0 },
    ] },
  ]);
});

test("ignores unrelated value fields and keeps initiatives with invalid estimates in the count", () => {
  const table = parseSheetCsv("Value category,Business Unit,Business Area,Estimated (L0) annualized incremental value vs. 2026\n10,Unit,Area,#VALUE!\n20,Unit,Area,17");
  const result = summarizeSheet(table);
  assert.equal(result.invalidValues, 1);
  assert.equal(result.totalCents, 1700);
  assert.deepEqual(result.teams[0].units, [{ name: "Unit", totalCents: 1700, initiatives: 2 }]);
  assert.throws(() => summarizeSheet(parseSheetCsv("Business Area,Value\nA,10")), /Business Unit/);
});

test("groups repeated teams and counts initiatives without losing empty optional cells", () => {
  const table = parseSheetCsv('Team,Initiative topic / introduction,Value / savings (€ per year),Responsible person\r\nTeam 1,Saving time,100,\r\nTeam 2,Saving electricity,30,\r\nTeam 3,Saving on food,70,\r\nTeam 2,Saving on internet,120,');
  const summary = summarizeSheet(table);
  assert.equal(summary.totalCents, 32000);
  assert.equal(summary.initiativeCount, 4);
  assert.deepEqual(summary.teams.map((team) => [team.name, team.totalCents, team.initiatives]), [["Team 2", 15000, 2], ["Team 1", 10000, 1], ["Team 3", 7000, 1]]);
  assert.equal(table.rows[0][3], "");
});

test("preserves quoted commas, embedded newlines, quotes and UTF-8 headers", () => {
  const table = parseSheetCsv('\uFEFFTeam,Value / savings (€ per year),Notes\r\nTeam 1,"1 234,56 €","First, second\nSay ""hello"""\r\n,,,\r\n');
  assert.equal(table.headers[0], "Team");
  assert.equal(table.rows.length, 1);
  assert.equal(table.rows[0][2], 'First, second\nSay "hello"');
  assert.equal(summarizeSheet(table).totalCents, 123456);
});

test("reads European and US currency and preserves zero and negative adjustments", () => {
  for (const [text, expected] of [["€1,099", 109900], ["1.099,50 €", 109950], ["1,099.50", 109950], ["100,50", 10050], ["0", 0], ["", 0], ["−20,50", -2050], ["(10.00)", -1000], ["EUR 2 000", 200000], ["not a number", null], ["#VALUE!", null]]) {
    assert.equal(parseMoney(text), expected, text);
  }
});

test("invalid values are flagged and unassigned teams are still counted", () => {
  const result = summarizeSheet(parseSheetCsv('Team,Value / savings (€ per year)\n,20\nTeam 2,#VALUE!\nTeam 2,0'));
  assert.equal(result.totalCents, 2000);
  assert.equal(result.initiativeCount, 3);
  assert.equal(result.invalidValues, 1);
  assert.equal(result.teams[0].name, "Unassigned");
});

test("empty sheets are valid but changed required headers are rejected", () => {
  assert.deepEqual(summarizeSheet(parseSheetCsv("\n")), { teams: [], totalCents: 0, initiativeCount: 0, invalidValues: 0 });
  assert.throws(() => summarizeSheet(parseSheetCsv("Name,Unrelated\nA,5")), /Team/);
});
