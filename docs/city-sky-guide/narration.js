const clips = new Map();

export function cachedNarrationSource(id) {
  const cached = clips.get(id);
  return typeof cached === "string" ? cached : undefined;
}

export function narrationSource(id) {
  const cached = clips.get(id);
  if (typeof cached === "string") return Promise.resolve(cached);
  if (cached) return cached;
  const assetId = id === "moon-feelings-sushi" ? "moon-feelings-sushi-complete" : id;
  const url = new URL("./assets/tour/" + assetId + ".json", import.meta.url);
  if (id === "module-learn") url.searchParams.set("v", "learn-visuals");
  if (id === "moon-feelings-sushi") url.searchParams.set("v", "sushi-continuous-20261128");
  else if (id === "moon-feelings-libai") url.searchParams.set("v", "typography-story-20261128");
  else if (id.startsWith("moon-feelings-")) url.searchParams.set("v", "moon-stories-sentences-20261128");
  const pending = fetch(url).then((response) => {
    if (!response.ok) throw new Error("Narration file unavailable");
    return response.json();
  }).then((encoded) => {
    const source = "data:audio/mpeg;base64," + encoded;
    clips.set(id, source);
    return source;
  }).catch((error) => {
    clips.delete(id);
    throw error;
  });
  clips.set(id, pending);
  return pending;
}
