export async function publish(topics, { title, body, tags = "hatched_chick" }) {
  const unique = [...new Set((topics || []).map((topic) => String(topic || "").trim()).filter(Boolean))];
  if (!unique.length) return false;
  const tagList = String(tags)
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean);
  const results = await Promise.all(
    unique.map(async (topic) => {
      try {
        const response = await fetch("https://ntfy.sh/", {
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
  return results.every(Boolean);
}
