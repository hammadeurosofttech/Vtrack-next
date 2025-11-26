// import { regionCountryMap } from "@/utils/regionMap";
// import { useEffect, useRef } from "react";

// type Props = {
//   onSelect?: (place: { address: string; lat: number; lng: number }) => void;
//   onChange?: (val: string) => void; // NEW
//   region: string;
//   value: string;
//   /* disabledPickup: boolean; */
// };

// export default function AddressAutocomplete({ onSelect, onChange, region, value  }: Props) {
//   const inputRef = useRef<HTMLInputElement>(null);
// console.log("sss", onSelect, onChange, region, value);
//   useEffect(() => {
//     if (!window.google || !inputRef.current) return;
//     const countryCode = regionCountryMap[region] || undefined;

//     const autocomplete = new window.google.maps.places.Autocomplete(inputRef.current, {
//       types: ["geocode"],
//       ...(countryCode && { componentRestrictions: { country: countryCode } }),
//     });

//     autocomplete.addListener("place_changed", () => {
//       const place = autocomplete.getPlace();
//       if (!place.geometry) return;
//       const result = {
//         address: place.formatted_address,
//         lat: place.geometry.location.lat(),
//         lng: place.geometry.location.lng(),
//       };
        
//       console.log("asasc", result);
//       onSelect?.(result);
//     });
//   }, [region]);

//   return (
//     <input
//       ref={inputRef}
//       type="text"
//       value={value}
//       onChange={(e) => onChange?.(e.target.value)} // ✅ update parent state
//       placeholder="Search address..."
//       className="w-full border p-2 rounded-md text-sm"
//     />
//   );
// }


import Select from "react-select";
import { useEffect, useState, useRef } from "react";
import { regionCountryMap } from "@/utils/regionMap";

type Props = {
  onSelect?: (place: { address: string; lat: number; lng: number }) => void;
  onChange?: (val: string) => void;
  region: string;
  value: string; // parent-controlled text value
};

export default function AddressAutocomplete({
  onSelect,
  onChange,
  region,
  value
}: Props) {
  const [options, setOptions] = useState<any[]>([]);
  const autocompleteService = useRef<google.maps.places.AutocompleteService | null>(null);
  const placeService = useRef<google.maps.places.PlacesService | null>(null);
  const debounceRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (!window.google) return;
    autocompleteService.current = new google.maps.places.AutocompleteService();
    placeService.current = new google.maps.places.PlacesService(
      document.createElement("div")
    );
  }, []);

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

  const handleSelect = (option: any) => {

  // ✅ Handle clearing (clicking the ❌ icon)
  if (option === null) {
    onChange?.("");
    onSelect?.(null as any);
    setOptions([]);
    return;
  }

  // Normal selection
  placeService.current?.getDetails({ placeId: option.value }, (place) => {
    if (!place?.geometry) return;

    const data = {
      address: place.formatted_address!,
      lat: place.geometry.location?.lat()!,
      lng: place.geometry.location?.lng()!
    };

    onSelect?.(data);
    onChange?.(data.address);

    setOptions([]);
  });
};


  // Fix: Map selected string to option
  const selectedOption =
    options.find((o) => o.label === value) || (value ? { label: value, value } : null);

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
      filterOption={() => true} // allow displaying value not in options

      // FIX: ignore blur actions
      onInputChange={(inputValue, meta) => {
        if (meta.action !== "input-change") return;
        onChange?.(inputValue);
        handleInput(inputValue);
      }}
    />
  );
}
