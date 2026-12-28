import { findShots } from "./library";

const shots = [
  { name: "a.png", text: "Dentist appointment\n5 January 3pm" },
  { name: "receipt.jpg", text: "TOTAL RM 42.50" },
  { name: "unread.png", text: null },
];

test("finds screenshots holding every word, ignoring case", () => {
  expect(findShots(shots, "DENTIST january").map((s) => s.name)).toEqual(["a.png"]);
  expect(findShots(shots, "dentist total")).toEqual([]);
});

test("matches file names and returns everything for an empty search", () => {
  expect(findShots(shots, "receipt")).toHaveLength(1);
  expect(findShots(shots, "  ")).toHaveLength(3);
});
