/**
 * @fileOverview US Cities data service
 * Provides a list of major US cities (population >50k) for location-focused keyword generation
 */

export interface USCity {
  name: string;
  state: string;
  population: number;
}

/**
 * List of top 50 US cities by population
 */
export const US_CITIES: USCity[] = [
  { name: 'New York', state: 'NY', population: 8336817 },
  { name: 'Los Angeles', state: 'CA', population: 3979576 },
  { name: 'Chicago', state: 'IL', population: 2693976 },
  { name: 'Houston', state: 'TX', population: 2320268 },
  { name: 'Phoenix', state: 'AZ', population: 1680992 },
  { name: 'Philadelphia', state: 'PA', population: 1584064 },
  { name: 'San Antonio', state: 'TX', population: 1547253 },
  { name: 'San Diego', state: 'CA', population: 1423851 },
  { name: 'Dallas', state: 'TX', population: 1343573 },
  { name: 'San Jose', state: 'CA', population: 1021795 },
  { name: 'Austin', state: 'TX', population: 978908 },
  { name: 'Jacksonville', state: 'FL', population: 911507 },
  { name: 'Fort Worth', state: 'TX', population: 918915 },
  { name: 'Columbus', state: 'OH', population: 905748 },
  { name: 'Charlotte', state: 'NC', population: 885708 },
  { name: 'San Francisco', state: 'CA', population: 873965 },
  { name: 'Indianapolis', state: 'IN', population: 876384 },
  { name: 'Seattle', state: 'WA', population: 753675 },
  { name: 'Denver', state: 'CO', population: 727211 },
  { name: 'Washington', state: 'DC', population: 705749 },
  { name: 'Boston', state: 'MA', population: 692600 },
  { name: 'El Paso', state: 'TX', population: 681728 },
  { name: 'Nashville', state: 'TN', population: 670820 },
  { name: 'Detroit', state: 'MI', population: 672662 },
  { name: 'Oklahoma City', state: 'OK', population: 655057 },
  { name: 'Portland', state: 'OR', population: 654741 },
  { name: 'Las Vegas', state: 'NV', population: 651319 },
  { name: 'Memphis', state: 'TN', population: 651073 },
  { name: 'Louisville', state: 'KY', population: 617638 },
  { name: 'Baltimore', state: 'MD', population: 602495 },
  { name: 'Milwaukee', state: 'WI', population: 592025 },
  { name: 'Albuquerque', state: 'NM', population: 560513 },
  { name: 'Tucson', state: 'AZ', population: 548073 },
  { name: 'Fresno', state: 'CA', population: 542107 },
  { name: 'Sacramento', state: 'CA', population: 525041 },
  { name: 'Kansas City', state: 'MO', population: 508090 },
  { name: 'Mesa', state: 'AZ', population: 518012 },
  { name: 'Atlanta', state: 'GA', population: 506811 },
  { name: 'Omaha', state: 'NE', population: 486051 },
  { name: 'Colorado Springs', state: 'CO', population: 478221 },
  { name: 'Raleigh', state: 'NC', population: 474069 },
  { name: 'Virginia Beach', state: 'VA', population: 457672 },
  { name: 'Miami', state: 'FL', population: 442241 },
  { name: 'Oakland', state: 'CA', population: 433031 },
  { name: 'Minneapolis', state: 'MN', population: 429606 },
  { name: 'Tulsa', state: 'OK', population: 401190 },
  { name: 'Cleveland', state: 'OH', population: 383793 },
  { name: 'Wichita', state: 'KS', population: 397532 },
  { name: 'Arlington', state: 'TX', population: 398854 },
  { name: 'Tampa', state: 'FL', population: 384959 },
  { name: 'New Orleans', state: 'LA', population: 390144 },
];

/**
 * Search cities by name (case-insensitive, partial match)
 */
export function searchCities(query: string): USCity[] {
  if (!query || query.trim().length === 0) {
    return US_CITIES;
  }

  const lowerQuery = query.toLowerCase().trim();
  return US_CITIES.filter(
    city =>
      city.name.toLowerCase().includes(lowerQuery) ||
      city.state.toLowerCase().includes(lowerQuery) ||
      `${city.name}, ${city.state}`.toLowerCase().includes(lowerQuery)
  );
}

/**
 * Get city by exact name and state
 */
export function getCityByName(name: string, state?: string): USCity | undefined {
  if (state) {
    return US_CITIES.find(
      city => city.name.toLowerCase() === name.toLowerCase() && city.state.toLowerCase() === state.toLowerCase()
    );
  }
  return US_CITIES.find(city => city.name.toLowerCase() === name.toLowerCase());
}

/**
 * Format city as "City, State"
 */
export function formatCity(city: USCity): string {
  return `${city.name}, ${city.state}`;
}

