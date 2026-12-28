import { findShots, makeBackup, readBackup, roomLeft } from "./library";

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

test("limits free use only when there is somewhere to pay", () => {
  expect(roomLeft(40, undefined)).toBe(Infinity);
  expect(roomLeft(28, "https://example.com/buy")).toBe(2);
  expect(roomLeft(31, "https://example.com/buy")).toBe(0);
});

test("a backup restores the same screenshot", async () => {
  const blob = new Blob(["picture"], { type: "image/png" });
  const [back] = readBackup(await makeBackup([{ id: "1", name: "a.png", added: 5, text: "hi", blob }]));
  expect(back).toMatchObject({ id: "1", name: "a.png", added: 5, text: "hi" });
  expect(back.blob.type).toBe("image/png");
  expect(back.blob.size).toBe(blob.size);
  expect(() => readBackup('{"app":"other"}')).toThrow();
});
