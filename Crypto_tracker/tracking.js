const TrackCoins = (() => {
  const TRACK_REFRESH_INTERVAL_MS = 15 * 1000;
  const quoteAssets = ["USDT", "FDUSD", "USDC", "BUSD", "BTC", "ETH", "BNB"];
  const trackedBody = document.querySelector("#trackedCoinsBody");
  const trackedEmpty = document.querySelector("#trackedEmpty");
  const trackedStatus = document.querySelector("#trackedStatus");

  let trackedCoins = TrackStorage.loadTrackedCoins();

  function getTicker(symbol) {
    return typeof marketData !== "undefined" ? marketData.get(symbol) : null;
  }

  function getCoinName(symbol) {
    const quote = quoteAssets.find((asset) => symbol.endsWith(asset));
    return quote ? symbol.slice(0, -quote.length) : symbol;
  }

  function getNumber(value) {
    const number = Number(value);
    return Number.isFinite(number) ? number : 0;
  }

  function calculateProfitLoss(entryPrice, currentPrice, trackingSide) {
    const entry = getNumber(entryPrice);
    const current = getNumber(currentPrice);

    if (!entry) {
      return {
        amount: 0,
        percent: 0,
      };
    }

    if (trackingSide === "sell") {
      return {
        amount: entry - current,
        percent: ((entry - current) / entry) * 100,
      };
    }

    return {
      amount: current - entry,
      percent: ((current - entry) / entry) * 100,
    };
  }

  function normalizeTrackingSide(trackingSide) {
    return trackingSide === "sell" ? "sell" : "buy";
  }

  function getTrackingId(symbol, trackingSide, trackedAt = Date.now()) {
    return `${symbol}-${trackingSide}-${trackedAt}`;
  }

  function normalizeTrackedCoin(coin) {
    const trackingSide = normalizeTrackingSide(coin.trackingSide);
    const trackedAt = coin.trackedAt || Date.parse(coin.startedAt) || Date.now();
    const symbol = coin.symbol;

    return {
      id: coin.id || getTrackingId(symbol, trackingSide, trackedAt),
      name: coin.name || coin.coinName || getCoinName(symbol),
      symbol,
      entryPrice: getNumber(coin.entryPrice),
      currentPrice: getNumber(coin.currentPrice || coin.entryPrice),
      trackingSide,
      trackedAt,
    };
  }

  function showToast(message, type = "success") {
    let toast = document.querySelector("#trackToast");

    if (!toast) {
      toast = document.createElement("div");
      toast.id = "trackToast";
      toast.className = "track-toast";
      document.body.appendChild(toast);
    }

    toast.textContent = message;
    toast.className = `track-toast ${type} show`;

    window.clearTimeout(showToast.timeoutId);
    showToast.timeoutId = window.setTimeout(() => {
      toast.classList.remove("show");
    }, 2600);
  }

  function createTrackedCoin(symbol, trackingSide) {
    const ticker = getTicker(symbol);
    const entryPrice = getNumber(ticker?.lastPrice);
    const trackedAt = Date.now();

    return {
      id: getTrackingId(symbol, trackingSide, trackedAt),
      name: getCoinName(symbol),
      symbol,
      entryPrice,
      currentPrice: entryPrice,
      trackingSide,
      trackedAt,
    };
  }

  function track(symbol, trackingSide = "buy") {
    const normalizedSide = normalizeTrackingSide(trackingSide);
    const sideLabel = normalizedSide.toUpperCase();

    if (trackedCoins.some((coin) => coin.symbol === symbol && coin.trackingSide === normalizedSide)) {
      showToast(`${symbol} ${sideLabel} already being tracked.`, "warning");
      return;
    }

    const ticker = getTicker(symbol);

    if (!ticker) {
      showToast(`Price data for ${symbol} is still loading.`, "warning");
      return;
    }

    trackedCoins = [...trackedCoins, createTrackedCoin(symbol, normalizedSide)];
    TrackStorage.saveTrackedCoins(trackedCoins);
    renderTrackedCoins();
    showToast(`${symbol} ${sideLabel} tracking started.`, "success");
  }

  function remove(id) {
    const coin = trackedCoins.find((item) => item.id === id);
    trackedCoins = trackedCoins.filter((item) => item.id !== id);
    TrackStorage.saveTrackedCoins(trackedCoins);
    renderTrackedCoins();
    showToast(`${coin?.symbol || "Coin"} tracking removed.`, "warning");
  }

  function renderTrackedCoins() {
    trackedBody.innerHTML = "";
    trackedEmpty.hidden = trackedCoins.length > 0;

    for (const coin of trackedCoins) {
      const row = document.createElement("tr");
      row.dataset.id = coin.id;
      row.innerHTML = `
        <td data-label="Coin Name">${coin.name}</td>
        <td data-label="Symbol"><strong>${coin.symbol}</strong></td>
        <td data-label="Entry Price">${formatNumber(coin.entryPrice)}</td>
        <td data-label="Current Price" data-field="currentPrice">Loading...</td>
        <td data-label="Tracking Side"><span class="side-badge ${coin.trackingSide}">${coin.trackingSide.toUpperCase()}</span></td>
        <td data-label="24h Change" data-field="change24h">-</td>
        <td data-label="P/L %" data-field="profitLossPercent">-</td>
        <td data-label="P/L Amount" data-field="profitLossAmount">-</td>
        <td data-label="Tracking Start">${new Date(coin.trackedAt).toLocaleString()}</td>
        <td data-label="Action">
          <button class="remove-tracking-button" type="button" data-id="${coin.id}">Remove Tracking</button>
        </td>
      `;

      trackedBody.appendChild(row);
    }

    updateTrackedValues();
  }

  function setValue(element, value, directionClass) {
    element.textContent = value;
    element.classList.remove("positive", "negative");

    if (directionClass) {
      element.classList.add(directionClass);
    }
  }

  function updateTrackedValues() {
    for (const coin of trackedCoins) {
      const row = trackedBody.querySelector(`[data-id="${coin.id}"]`);
      const ticker = getTicker(coin.symbol);

      if (!row || !ticker) {
        continue;
      }

      const currentPrice = getNumber(ticker.lastPrice);
      const change24h = getNumber(ticker.priceChangePercent);
      const profitLoss = calculateProfitLoss(coin.entryPrice, currentPrice, coin.trackingSide);
      const directionClass = profitLoss.percent >= 0 ? "positive" : "negative";
      coin.currentPrice = currentPrice;

      setValue(row.querySelector('[data-field="currentPrice"]'), formatNumber(currentPrice), null);
      setValue(row.querySelector('[data-field="change24h"]'), formatPercent(change24h), change24h >= 0 ? "positive" : "negative");
      setValue(row.querySelector('[data-field="profitLossPercent"]'), formatPercent(profitLoss.percent), directionClass);
      setValue(row.querySelector('[data-field="profitLossAmount"]'), formatNumber(profitLoss.amount), directionClass);
    }

    if (trackedCoins.length) {
      TrackStorage.saveTrackedCoins(trackedCoins);
    }
  }

  async function refreshTrackedPrices() {
    if (!trackedCoins.length) {
      return;
    }

    try {
      await ApiService.refreshMarketData();
      updateTrackedValues();
      trackedStatus.textContent = `Tracked prices updated ${new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      })}`;
    } catch (error) {
      trackedStatus.textContent = "Could not update tracked prices.";
      console.error(error);
    }
  }

  document.addEventListener("click", (event) => {
    const trackButton = event.target.closest(".track-button");
    const removeButton = event.target.closest(".remove-tracking-button");

    if (trackButton) {
      const sideSelect = document.querySelector(`.tracking-side-select[data-symbol="${trackButton.dataset.symbol}"]`);
      track(trackButton.dataset.symbol, sideSelect?.value || "buy");
    }

    if (removeButton) {
      remove(removeButton.dataset.id);
    }
  });

  trackedCoins = trackedCoins.map(normalizeTrackedCoin);
  TrackStorage.saveTrackedCoins(trackedCoins);
  renderTrackedCoins();
  setInterval(refreshTrackedPrices, TRACK_REFRESH_INTERVAL_MS);

  return {
    track,
    refreshTrackedPrices,
    updateTrackedValues,
  };
})();
