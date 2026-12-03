/**
 * A catalog response that started before a purchase bust must not be stored
 * or painted. Otherwise a slow get-coin-pack-details can put `coin_29` back
 * after the server has already removed it.
 */
let epoch = 0;

export function beginCatalogFetch(): number {
  return epoch;
}

export function retireInFlightCatalogFetches(): void {
  epoch += 1;
}

export function catalogFetchIsCurrent(started: number): boolean {
  return started === epoch;
}

export class StaleCatalogFetch extends Error {
  constructor() {
    super("stale catalog fetch");
    this.name = "StaleCatalogFetch";
  }
}

export function isStaleCatalogFetch(error: unknown): boolean {
  return error instanceof StaleCatalogFetch;
}
