'use client';

import * as React from 'react';
import { Check, ChevronDown, Search } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { US_CITIES, searchCities, formatCity, type USCity } from '@/lib/us-cities';

interface CityAutocompleteProps {
  value?: string;
  onValueChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
}

export function CityAutocomplete({
  value,
  onValueChange,
  placeholder = 'Select or type a city...',
  disabled = false,
}: CityAutocompleteProps) {
  const [open, setOpen] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState('');

  // Find selected city object
  const selectedCity = React.useMemo(() => {
    if (!value) return null;
    // Try to find by "City, State" format
    const [cityName, state] = value.split(',').map(s => s.trim());
    return US_CITIES.find(
      city =>
        city.name.toLowerCase() === cityName?.toLowerCase() &&
        (!state || city.state.toLowerCase() === state.toLowerCase())
    );
  }, [value]);

  // Filter cities based on search query
  const filteredCities = React.useMemo(() => {
    if (!searchQuery) return US_CITIES.slice(0, 50);
    return searchCities(searchQuery).slice(0, 50);
  }, [searchQuery]);

  const handleSelect = (city: USCity) => {
    const cityString = formatCity(city);
    onValueChange(cityString);
    setOpen(false);
    setSearchQuery('');
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const inputValue = e.target.value;
    setSearchQuery(inputValue);
    // Allow manual typing - update value
    onValueChange(inputValue);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className="w-full justify-between"
          disabled={disabled}
        >
          {selectedCity ? formatCity(selectedCity) : value || placeholder}
          <ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-full p-0" align="start">
        <div className="flex flex-col">
          <div className="flex items-center border-b px-3">
            <Search className="mr-2 h-4 w-4 shrink-0 opacity-50" />
            <Input
              placeholder="Search cities..."
              value={searchQuery}
              onChange={handleInputChange}
              className="border-0 focus-visible:ring-0"
            />
          </div>
          <div className="max-h-[300px] overflow-y-auto p-1">
            {filteredCities.length === 0 ? (
              <div className="py-6 text-center text-sm text-muted-foreground">
                No city found.
              </div>
            ) : (
              <div className="space-y-1">
                {filteredCities.map((city) => {
                  const cityString = formatCity(city);
                  const isSelected = value === cityString;
                  return (
                    <div
                      key={`${city.name}-${city.state}`}
                      className={cn(
                        'relative flex cursor-default select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none hover:bg-accent hover:text-accent-foreground',
                        isSelected && 'bg-accent text-accent-foreground'
                      )}
                      onClick={() => handleSelect(city)}
                    >
                      <Check
                        className={cn(
                          'mr-2 h-4 w-4',
                          isSelected ? 'opacity-100' : 'opacity-0'
                        )}
                      />
                      {cityString}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}

