# Country Selection for Game Project

> Research date: 2026-03-18
> Data period: 2025 (IMF WEO October 2025 estimates)

## Top 10 Countries by Nominal GDP (2025)

| Rank | Country        | GDP (USD Trillions) |
|------|----------------|---------------------|
| 1    | United States  | $30.62              |
| 2    | China          | $19.40              |
| 3    | Germany        | $5.01               |
| 4    | Japan          | $4.28               |
| 5    | India          | $4.13               |
| 6    | United Kingdom | $3.96               |
| 7    | France         | $3.36               |
| 8    | Italy          | $2.54               |
| 9    | Russia         | $2.54               |
| 10   | Canada         | $2.28               |

**Total Top 10**: ~$77.6 trillion (~66% of world GDP)

## Sources

- [IMF World Economic Outlook (October 2025) - GDP, current prices](https://www.imf.org/external/datamapper/NGDPD@WEO/OEMDC/ADVEC/WEOWORLD)
- [Worldometer - GDP by Country (2025)](https://www.worldometers.info/gdp/gdp-by-country/)
- [StatRanker - Top 10 Largest Economies by Nominal GDP (2025)](https://statranker.org/economy/top-10-largest-economies-by-nominal-gdp-2025/)

## Random Selection

**Method**: Unix timestamp modulo 10, mapped to 0-indexed rank list.

```
Timestamp: 1773775840
1773775840 % 10 = 0
Index 0 -> Rank 1 -> United States
```

## Selected Country: United States

## Rationale

The United States was selected via deterministic pseudo-random method (Unix timestamp at time of research, modulo 10). As the world's largest economy at $30.62 trillion, the US represents approximately 26% of global nominal GDP. It offers rich material for game design given its economic diversity, geographic scale, and cultural variety.
