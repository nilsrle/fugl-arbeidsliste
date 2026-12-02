export async function publish(topics, { title, body, tags = "hatched_chick" }) {
  const unique = [...new Set((topics || []).map((topic) => String(topic || "").trim()).filter(Boolean))];
  if (!unique.length) return false;
  const results = await Promise.all(
    unique.map(async (topic) => {
      try {
        const response = await fetch(`https://ntfy.sh/${encodeURIComponent(topic)}`, {
          method: "POST",
          headers: {
            Title: title,
            Tags: tags,
            "Content-Type": "text/plain; charset=utf-8",
          },
          body,
        });
        return response.ok;
      } catch {
        return false;
      }
    }),
  );
  return results.every(Boolean);
}
