// server er ntfy.sh. Testene av påminnelsen gir en falsk server (NTFY_SERVER i scripts/remind.mjs).
export async function publish(topics, message, server = "https://ntfy.sh/") {
  const { sent, failed } = await publishEach(topics, message, server);
  return sent.length > 0 && failed.length === 0;
}

// Som publish, men sier hvilke emner som fikk varselet, og hvilke som ikke gjorde det. Påminnelsen
// bruker det til å prøve igjen bare for dem som ikke fikk det (fra 1.19.0, NOTIFY-01).
export async function publishEach(topics, { title, body, tags = "hatched_chick" }, server = "https://ntfy.sh/") {
  const unique = [...new Set((topics || []).map((topic) => String(topic || "").trim()).filter(Boolean))];
  const tagList = String(tags)
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean);
  const results = await Promise.all(
    unique.map(async (topic) => {
      try {
        const response = await fetch(server, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ topic, title, message: body, tags: tagList }),
        });
        return response.ok;
      } catch {
        return false;
      }
    }),
  );
  return {
    sent: unique.filter((_, index) => results[index]),
    failed: unique.filter((_, index) => !results[index]),
  };
}
