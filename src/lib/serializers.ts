import type { Property } from "@prisma/client";
import { streetViewImageUrl } from "./streetview";
import { marketKey } from "./market";

/**
 * Public-facing property payload shown BEFORE a guess. Deliberately omits the
 * exact address and any price fields (sale price / assessed value) so gameplay
 * isn't biased. General location (city/state/zip) is included.
 */
export function serializePropertyForPlay(p: Property, showFacts: boolean) {
  return {
    id: p.id,
    city: p.city,
    state: p.state,
    zip: p.zip,
    county: p.county,
    market: marketKey(p),
    streetViewUrl: streetViewImageUrl({
      latitude: p.latitude,
      longitude: p.longitude,
      address: p.address,
    }),
    facts: showFacts
      ? {
          propertyType: p.propertyType,
          bedroomCount: p.bedroomCount,
          bathroomCount: p.bathroomCount,
          squareFootage: p.squareFootage,
          lotSize: p.lotSize,
          yearBuilt: p.yearBuilt,
        }
      : null,
  };
}

/** Full reveal payload shown AFTER a guess (address, sale price, etc.). */
export function serializePropertyReveal(p: Property) {
  return {
    id: p.id,
    address: p.address,
    city: p.city,
    state: p.state,
    zip: p.zip,
    county: p.county,
    propertyType: p.propertyType,
    bedroomCount: p.bedroomCount,
    bathroomCount: p.bathroomCount,
    squareFootage: p.squareFootage,
    lotSize: p.lotSize,
    yearBuilt: p.yearBuilt,
    lastSaleDate: p.lastSaleDate,
    lastSalePrice: p.lastSalePrice,
    assessedValue: p.assessedValue,
    latitude: p.latitude,
    longitude: p.longitude,
    publicRecordSource: p.publicRecordSource,
  };
}
