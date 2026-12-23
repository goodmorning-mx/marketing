(() => {
  function qualifies(item) {
    return Boolean(item && typeof item.name === "string" && item.name.trim() &&
      (item.kind === "product" || item.kind === "service"));
  }

  function filterOfferings(offerings, type = "all", completeness = "all") {
    return offerings.filter((item) => {
      const typeMatch = type === "all" || item.kind === type;
      const completeMatch = completeness === "all" ||
        (completeness === "complete" ? qualifies(item) : !qualifies(item));
      return typeMatch && completeMatch;
    });
  }

  const api = { qualifies, filterOfferings };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.GMOfferings = api;
})();
