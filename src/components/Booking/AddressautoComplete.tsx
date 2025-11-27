import Select from "react-select";
import { useEffect, useState, useRef } from "react";
import { regionCountryMap } from "@/utils/regionMap";

// ============================================
// Types
// ============================================
type Place = {
  address: string;
  lat: number;
  lng: number;
};

type Option = {
  label: string;
  value: string;
};

type Props = {
  onSelect?: (place: Place | null) => void;
  onChange?: (val: string) => void;
  region: string;
  value: string;
};

// ============================================
// AddressAutocomplete Component
// ============================================
export default function AddressAutocomplete({
  onSelect,
  onChange,
  region,
  value
}: Props) {
  // ============================================
  // State & Refs
  // ============================================
  const [options, setOptions] = useState<Option[]>([]);
  const autocompleteService = useRef<google.maps.places.AutocompleteService | null>(null);
  const placeService = useRef<google.maps.places.PlacesService | null>(null);
  const debounceRef = useRef<NodeJS.Timeout | null>(null);

  // ============================================
  // Initialize Google Maps Services
  // ============================================
  useEffect(() => {
    if (!window.google) return;
    autocompleteService.current = new google.maps.places.AutocompleteService();
    placeService.current = new google.maps.places.PlacesService(
      document.createElement("div")
    );
  }, []);

  // ============================================
  // Handle Input with Debounce
  // ============================================
  const handleInput = (text: string) => {
    if (debounceRef.current) clearTimeout(debounceRef.current);

    debounceRef.current = setTimeout(() => {
      if (text.length < 1) {
        setOptions([]);
        return;
      }

      const countryCode = regionCountryMap[region] || undefined;

      autocompleteService.current?.getPlacePredictions(
        {
          input: text,
          ...(countryCode && {
            componentRestrictions: { country: countryCode }
          }),
        },
        (predictions) => {
          if (!predictions) return setOptions([]);

          setOptions(
            predictions.map((p) => ({
              label: p.description,
              value: p.place_id
            }))
          );
        }
      );
    }, 400);
  };

  // ============================================
  // Handle Selection
  // ============================================
  const handleSelect = (option: Option | null) => {
    if (option === null) {
      onChange?.("");
      onSelect?.(null);
      setOptions([]);
      return;
    }

    placeService.current?.getDetails({ placeId: option.value }, (place) => {
      if (!place?.geometry) return;

      const data: Place = {
        address: place.formatted_address || "",
        lat: place.geometry.location?.lat() || 0,
        lng: place.geometry.location?.lng() || 0
      };

      onSelect?.(data);
      onChange?.(data.address);
      setOptions([]);
    });
  };

  // ============================================
  // Map selected string to option
  // ============================================
  const selectedOption =
    options.find((o) => o.label === value) || (value ? { label: value, value } : null);

  // ============================================
  // Render
  // ============================================
  return (
    <Select
      options={options}
      value={selectedOption}
      onChange={handleSelect}
      placeholder="Search address..."
      isClearable
      getOptionLabel={(opt) => opt.label}
      getOptionValue={(opt) => opt.value}
      styles={{
        control: (provided) => ({
          ...provided,
          minHeight: "36px",
          height: "36px",
          fontSize: "14px",
          borderColor: "#000000ff"
        }),
      }}
      filterOption={() => true}
      onInputChange={(inputValue, meta) => {
        if (meta.action !== "input-change") return;
        onChange?.(inputValue);
        handleInput(inputValue);
      }}
    />
  );
}
