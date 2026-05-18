const TrackStorage = (() => {
  const TRACKED_STORAGE_KEY = "crypto-tracked-coins";

  function loadTrackedCoins() {
    const saved = localStorage.getItem(TRACKED_STORAGE_KEY);

    if (!saved) {
      return [];
    }

    try {
      const coins = JSON.parse(saved);
      return Array.isArray(coins) ? coins : [];
    } catch {
      return [];
    }
  }

  function saveTrackedCoins(coins) {
    localStorage.setItem(TRACKED_STORAGE_KEY, JSON.stringify(coins));
  }

  return {
    loadTrackedCoins,
    saveTrackedCoins,
  };
})();
