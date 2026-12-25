// The AI marks where each command it ran sits with a "block:0" line. The commands
// themselves are shown under Steps, so the chat shows only the words.
export function replyText(answer, blocks) {
  const words = (answer || "")
    .split("\n")
    .filter((line) => !/^\s*block:\d+\s*$/.test(line))
    .join("\n")
    .trim();
  if (words || !(answer || "").trim()) return words;

  const results = Object.values(blocks || {});
  const last = results[results.length - 1];
  return last && last.success === false
    ? "That didn't work. Look under Steps to see why."
    : "Done.";
}

// A reply is a repeat if it is already on screen, or says the same thing since the
// last question. The same words answering a new question ("Done.") are not.
export function isRepeatReply(messages, reply) {
  const sinceQuestion = messages.slice(
    messages.map((m) => m.type).lastIndexOf("user") + 1
  );
  return (
    messages.some((m) => m.uid && m.uid === reply.uid) ||
    sinceQuestion.some((m) => m.content === reply.content)
  );
}
