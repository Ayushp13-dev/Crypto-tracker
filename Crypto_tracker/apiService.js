const ApiService = (() => {
  const fallbackUrls = [
    "https://api.binance.com/api/v3/ticker/24hr",
    "https://api.binance.us/api/v3/ticker/24hr",
  ];

  async function fetchTickers() {
    const urls = typeof API_URLS !== "undefined" ? API_URLS : fallbackUrls;
    let lastError;

    for (const url of urls) {
      try {
        const response = await fetch(url);

        if (response.ok) {
          return response.json();
        }

        lastError = new Error(`${url} returned ${response.status}`);
      } catch (error) {
        lastError = error;
      }
    }

    throw lastError;
  }

  async function refreshMarketData() {
    const tickers = await fetchTickers();
    const tickerMap = new Map(tickers.map((ticker) => [ticker.symbol, ticker]));

    if (typeof marketData !== "undefined") {
      marketData = tickerMap;
    }

    return tickerMap;
  }

  return {
    refreshMarketData,
  };
})();
