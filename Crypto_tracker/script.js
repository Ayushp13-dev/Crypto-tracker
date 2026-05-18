const API_URLS = [
  "https://api.binance.com/api/v3/ticker/24hr",
  "https://api.binance.us/api/v3/ticker/24hr",
];
const REFRESH_INTERVAL_MS = 5 * 60 * 1000;
const STORAGE_KEY = "crypto-watchlist-symbols";

const defaultWatchlist = ["BTCUSDT", "ETHUSDT", "BNBUSDT"];
const form = document.querySelector("#coinForm");
const coinInput = document.querySelector("#coinInput");
const quoteSelect = document.querySelector("#quoteSelect");
const watchlistBody = document.querySelector("#watchlistBody");
const emptyState = document.querySelector("#emptyState");
const statusText = document.querySelector("#statusText");
const timerText = document.querySelector("#timerText");
const refreshButton = document.querySelector("#refreshButton");

let watchlist = loadWatchlist();
let marketData = new Map();
let nextRefreshAt = Date.now() + REFRESH_INTERVAL_MS;

function loadWatchlist() {
  const saved = localStorage.getItem(STORAGE_KEY);

  if (!saved) {
    return defaultWatchlist;
  }

  try {
    const symbols = JSON.parse(saved);
    return Array.isArray(symbols) && symbols.length ? symbols : defaultWatchlist;
  } catch {
    return defaultWatchlist;
  }
}

function saveWatchlist() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(watchlist));
}

function normalizePair(coin, quote) {
  const cleanedCoin = coin.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");

  if (cleanedCoin.endsWith(quote)) {
    return cleanedCoin;
  }

  return `${cleanedCoin}${quote}`;
}

function formatNumber(value, maximumFractionDigits = 8) {
  const number = Number(value);

  if (!Number.isFinite(number)) {
    return "-";
  }

  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits,
  }).format(number);
}

function formatPercent(value) {
  const number = Number(value);

  if (!Number.isFinite(number)) {
    return "-";
  }

  const sign = number > 0 ? "+" : "";
  return `${sign}${number.toFixed(2)}%`;
}

function renderWatchlist() {
  watchlistBody.innerHTML = "";
  emptyState.hidden = watchlist.length > 0;

  for (const symbol of watchlist) {
    const data = marketData.get(symbol);
    const change = data ? Number(data.priceChangePercent) : 0;
    const row = document.createElement("tr");

    row.innerHTML = `
      <td>
        <div class="pair-cell">
          <strong>${symbol}</strong>
          <span>Binance spot</span>
        </div>
      </td>
      <td>${data ? formatNumber(data.lastPrice) : "Loading..."}</td>
      <td class="${change >= 0 ? "positive" : "negative"}">${data ? formatPercent(change) : "-"}</td>
      <td>${data ? formatNumber(data.highPrice) : "-"}</td>
      <td>${data ? formatNumber(data.lowPrice) : "-"}</td>
      <td>
        <select class="tracking-side-select" data-symbol="${symbol}" aria-label="Tracking side for ${symbol}">
          <option value="buy">BUY</option>
          <option value="sell">SELL</option>
        </select>
        <button class="track-button" type="button" data-symbol="${symbol}" ${data ? "" : "disabled"}>Track</button>
        <button class="remove-button" type="button" data-symbol="${symbol}">Remove</button>
      </td>
    `;

    watchlistBody.appendChild(row);
  }
}

async function fetchMarketData() {
  statusText.textContent = "Refreshing Binance prices...";
  refreshButton.disabled = true;

  try {
    const response = await fetchFirstAvailableTicker();
    const tickers = await response.json();
    marketData = new Map(tickers.map((ticker) => [ticker.symbol, ticker]));
    nextRefreshAt = Date.now() + REFRESH_INTERVAL_MS;
    statusText.textContent = `Updated ${new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    })}`;
    renderWatchlist();

    if (typeof TrackCoins !== "undefined") {
      TrackCoins.updateTrackedValues();
    }
  } catch (error) {
    statusText.textContent = "Could not load Binance data. Check internet access and try refresh.";
    console.error(error);
  } finally {
    refreshButton.disabled = false;
  }
}

async function fetchFirstAvailableTicker() {
  let lastError;

  for (const url of API_URLS) {
    try {
      const response = await fetch(url);

      if (response.ok) {
        return response;
      }

      lastError = new Error(`${url} returned ${response.status}`);
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError;
}

function addCoin(symbol) {
  if (!symbol) {
    return;
  }

  if (!marketData.has(symbol)) {
    statusText.textContent = `${symbol} was not found on Binance spot markets.`;
    return;
  }

  if (watchlist.includes(symbol)) {
    statusText.textContent = `${symbol} is already in your watchlist.`;
    return;
  }

  watchlist = [...watchlist, symbol];
  saveWatchlist();
  renderWatchlist();
  statusText.textContent = `${symbol} added to your watchlist.`;
}

function removeCoin(symbol) {
  watchlist = watchlist.filter((item) => item !== symbol);
  saveWatchlist();
  renderWatchlist();
  statusText.textContent = `${symbol} removed from your watchlist.`;
}

function updateTimer() {
  const remaining = Math.max(0, nextRefreshAt - Date.now());
  const minutes = Math.floor(remaining / 60000);
  const seconds = Math.floor((remaining % 60000) / 1000);
  timerText.textContent = `Next refresh in ${minutes}:${seconds.toString().padStart(2, "0")}`;
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const symbol = normalizePair(coinInput.value, quoteSelect.value);

  if (marketData.size === 0) {
    await fetchMarketData();
  }

  addCoin(symbol);
  coinInput.value = "";
  coinInput.focus();
});

watchlistBody.addEventListener("click", (event) => {
  const button = event.target.closest(".remove-button");

  if (button) {
    removeCoin(button.dataset.symbol);
  }
});

refreshButton.addEventListener("click", fetchMarketData);

renderWatchlist();
fetchMarketData();
setInterval(fetchMarketData, REFRESH_INTERVAL_MS);
setInterval(updateTimer, 1000);
