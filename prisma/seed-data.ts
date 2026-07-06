/**
 * Development seed properties. These are synthetic/plausible public-record-style
 * rows across a handful of US markets. Coordinates are approximate real street
 * locations so Street View works if a GOOGLE_MAPS_API_KEY is configured;
 * otherwise the app renders placeholders.
 *
 * NOTE: sale prices here are illustrative for gameplay, not real transactions.
 */

export interface SeedProperty {
  address: string;
  latitude: number;
  longitude: number;
  county: string;
  city: string;
  state: string;
  zip: string;
  propertyType: string;
  bedroomCount?: number;
  bathroomCount?: number;
  squareFootage?: number;
  lotSize?: number;
  yearBuilt?: number;
  lastSaleDate?: string;
  lastSalePrice?: number;
  assessedValue?: number;
}

export const SEED_PROPERTIES: SeedProperty[] = [
  // --- Austin, TX ---
  {
    address: "1200 Barton Springs Rd, Austin, TX 78704",
    latitude: 30.2617, longitude: -97.7712, county: "Travis", city: "Austin", state: "TX", zip: "78704",
    propertyType: "single_family", bedroomCount: 3, bathroomCount: 2, squareFootage: 1780, lotSize: 6500,
    yearBuilt: 1962, lastSaleDate: "2021-05-14", lastSalePrice: 685000, assessedValue: 640000,
  },
  {
    address: "4501 Avenue G, Austin, TX 78751",
    latitude: 30.3072, longitude: -97.7218, county: "Travis", city: "Austin", state: "TX", zip: "78751",
    propertyType: "single_family", bedroomCount: 4, bathroomCount: 3, squareFootage: 2450, lotSize: 7200,
    yearBuilt: 1948, lastSaleDate: "2020-09-01", lastSalePrice: 910000, assessedValue: 875000,
  },
  {
    address: "2200 S Lamar Blvd, Austin, TX 78704",
    latitude: 30.2497, longitude: -97.7818, county: "Travis", city: "Austin", state: "TX", zip: "78704",
    propertyType: "condo", bedroomCount: 2, bathroomCount: 2, squareFootage: 1100,
    yearBuilt: 2015, lastSaleDate: "2022-03-20", lastSalePrice: 520000, assessedValue: 498000,
  },
  {
    address: "8800 Research Blvd, Austin, TX 78758",
    latitude: 30.3776, longitude: -97.7191, county: "Travis", city: "Austin", state: "TX", zip: "78758",
    propertyType: "single_family", bedroomCount: 3, bathroomCount: 2, squareFootage: 1620, lotSize: 8000,
    yearBuilt: 1979, lastSaleDate: "2019-06-11", lastSalePrice: 385000, assessedValue: 410000,
  },

  // --- Denver, CO ---
  {
    address: "1500 S Pearl St, Denver, CO 80210",
    latitude: 39.6862, longitude: -104.9805, county: "Denver", city: "Denver", state: "CO", zip: "80210",
    propertyType: "single_family", bedroomCount: 4, bathroomCount: 3, squareFootage: 2600, lotSize: 6250,
    yearBuilt: 1925, lastSaleDate: "2021-08-02", lastSalePrice: 1150000, assessedValue: 1080000,
  },
  {
    address: "3200 Tejon St, Denver, CO 80211",
    latitude: 39.7623, longitude: -105.0119, county: "Denver", city: "Denver", state: "CO", zip: "80211",
    propertyType: "townhouse", bedroomCount: 3, bathroomCount: 3, squareFootage: 1900,
    yearBuilt: 2018, lastSaleDate: "2022-01-15", lastSalePrice: 765000, assessedValue: 720000,
  },
  {
    address: "890 S Monroe Way, Denver, CO 80209",
    latitude: 39.7018, longitude: -104.9469, county: "Denver", city: "Denver", state: "CO", zip: "80209",
    propertyType: "single_family", bedroomCount: 5, bathroomCount: 4, squareFootage: 3400, lotSize: 7000,
    yearBuilt: 2005, lastSaleDate: "2020-11-30", lastSalePrice: 1450000, assessedValue: 1390000,
  },
  {
    address: "2100 W 32nd Ave, Denver, CO 80211",
    latitude: 39.7615, longitude: -105.0028, county: "Denver", city: "Denver", state: "CO", zip: "80211",
    propertyType: "single_family", bedroomCount: 2, bathroomCount: 1, squareFootage: 1200, lotSize: 4700,
    yearBuilt: 1911, lastSaleDate: "2019-04-22", lastSalePrice: 560000, assessedValue: 590000,
  },

  // --- Columbus, OH ---
  {
    address: "180 Thurber Dr W, Columbus, OH 43215",
    latitude: 39.9736, longitude: -83.0102, county: "Franklin", city: "Columbus", state: "OH", zip: "43215",
    propertyType: "condo", bedroomCount: 2, bathroomCount: 2, squareFootage: 1250,
    yearBuilt: 2007, lastSaleDate: "2021-07-19", lastSalePrice: 315000, assessedValue: 298000,
  },
  {
    address: "2400 Indianola Ave, Columbus, OH 43202",
    latitude: 40.0242, longitude: -83.0021, county: "Franklin", city: "Columbus", state: "OH", zip: "43202",
    propertyType: "single_family", bedroomCount: 3, bathroomCount: 2, squareFootage: 1680, lotSize: 5200,
    yearBuilt: 1930, lastSaleDate: "2020-05-05", lastSalePrice: 289000, assessedValue: 275000,
  },
  {
    address: "700 Mohawk St, Columbus, OH 43206",
    latitude: 39.9445, longitude: -82.9963, county: "Franklin", city: "Columbus", state: "OH", zip: "43206",
    propertyType: "single_family", bedroomCount: 4, bathroomCount: 3, squareFootage: 2200, lotSize: 4000,
    yearBuilt: 1895, lastSaleDate: "2022-06-10", lastSalePrice: 512000, assessedValue: 470000,
  },
  {
    address: "5100 Olentangy River Rd, Columbus, OH 43214",
    latitude: 40.0501, longitude: -83.0299, county: "Franklin", city: "Columbus", state: "OH", zip: "43214",
    propertyType: "single_family", bedroomCount: 3, bathroomCount: 2, squareFootage: 1500, lotSize: 9000,
    yearBuilt: 1968, lastSaleDate: "2018-10-01", lastSalePrice: 215000, assessedValue: 240000,
  },

  // --- Phoenix, AZ ---
  {
    address: "3300 E Camelback Rd, Phoenix, AZ 85018",
    latitude: 33.5093, longitude: -112.0119, county: "Maricopa", city: "Phoenix", state: "AZ", zip: "85018",
    propertyType: "single_family", bedroomCount: 4, bathroomCount: 3, squareFootage: 2800, lotSize: 10000,
    yearBuilt: 1998, lastSaleDate: "2021-09-14", lastSalePrice: 980000, assessedValue: 910000,
  },
  {
    address: "1201 E Coronado Rd, Phoenix, AZ 85006",
    latitude: 33.4649, longitude: -112.0576, county: "Maricopa", city: "Phoenix", state: "AZ", zip: "85006",
    propertyType: "single_family", bedroomCount: 3, bathroomCount: 2, squareFootage: 1600, lotSize: 6800,
    yearBuilt: 1935, lastSaleDate: "2020-03-27", lastSalePrice: 465000, assessedValue: 440000,
  },
  {
    address: "4400 N 20th St, Phoenix, AZ 85016",
    latitude: 33.5006, longitude: -112.0417, county: "Maricopa", city: "Phoenix", state: "AZ", zip: "85016",
    propertyType: "condo", bedroomCount: 2, bathroomCount: 2, squareFootage: 1050,
    yearBuilt: 2010, lastSaleDate: "2022-02-08", lastSalePrice: 330000, assessedValue: 310000,
  },
  {
    address: "8000 N Central Ave, Phoenix, AZ 85020",
    latitude: 33.5533, longitude: -112.0738, county: "Maricopa", city: "Phoenix", state: "AZ", zip: "85020",
    propertyType: "single_family", bedroomCount: 5, bathroomCount: 4, squareFootage: 3600, lotSize: 14000,
    yearBuilt: 2004, lastSaleDate: "2019-12-19", lastSalePrice: 1250000, assessedValue: 1180000,
  },

  // --- Raleigh, NC ---
  {
    address: "600 Glenwood Ave, Raleigh, NC 27603",
    latitude: 35.7887, longitude: -78.6503, county: "Wake", city: "Raleigh", state: "NC", zip: "27603",
    propertyType: "townhouse", bedroomCount: 3, bathroomCount: 3, squareFootage: 1850,
    yearBuilt: 2016, lastSaleDate: "2021-10-05", lastSalePrice: 545000, assessedValue: 510000,
  },
  {
    address: "2800 Fairview Rd, Raleigh, NC 27608",
    latitude: 35.8080, longitude: -78.6431, county: "Wake", city: "Raleigh", state: "NC", zip: "27608",
    propertyType: "single_family", bedroomCount: 4, bathroomCount: 3, squareFootage: 2600, lotSize: 8500,
    yearBuilt: 1955, lastSaleDate: "2020-07-21", lastSalePrice: 720000, assessedValue: 680000,
  },
  {
    address: "1400 New Bern Ave, Raleigh, NC 27610",
    latitude: 35.7796, longitude: -78.6156, county: "Wake", city: "Raleigh", state: "NC", zip: "27610",
    propertyType: "single_family", bedroomCount: 3, bathroomCount: 2, squareFootage: 1400, lotSize: 6000,
    yearBuilt: 1948, lastSaleDate: "2019-08-30", lastSalePrice: 268000, assessedValue: 290000,
  },
  {
    address: "10100 Falls of Neuse Rd, Raleigh, NC 27614",
    latitude: 35.9169, longitude: -78.5847, county: "Wake", city: "Raleigh", state: "NC", zip: "27614",
    propertyType: "single_family", bedroomCount: 5, bathroomCount: 4, squareFootage: 3800, lotSize: 18000,
    yearBuilt: 2009, lastSaleDate: "2022-04-12", lastSalePrice: 1080000, assessedValue: 995000,
  },

  // --- A couple with NO sale price (unscored, still playable) ---
  {
    address: "515 W 6th St, Austin, TX 78701",
    latitude: 30.2712, longitude: -97.7501, county: "Travis", city: "Austin", state: "TX", zip: "78701",
    propertyType: "condo", bedroomCount: 1, bathroomCount: 1, squareFootage: 780,
    yearBuilt: 2019, assessedValue: 445000,
  },
  {
    address: "3901 N 24th St, Phoenix, AZ 85016",
    latitude: 33.4948, longitude: -112.0330, county: "Maricopa", city: "Phoenix", state: "AZ", zip: "85016",
    propertyType: "single_family", bedroomCount: 3, bathroomCount: 2, squareFootage: 1750, lotSize: 7500,
    yearBuilt: 1972, assessedValue: 520000,
  },
];
