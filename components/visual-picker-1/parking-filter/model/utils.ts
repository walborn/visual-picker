import { IFilterItem } from '@/entities/checkbox-group/model/types.ts';
import { IParkingLot } from '@/widgets/visual-picker/parking-map/model/types.ts';
import {
  FILTER_KELLER_WITH_RELATED,
  FILTER_KELLER_WITHOUT_RELATED,
  FILTER_PARKING_LOT_FAMILY,
  FILTER_PARKING_LOT_FAMILY_WITH_KELLER,
  FILTER_PARKING_LOT_WITH_KELLER,
} from '@/widgets/visual-picker/parking-filter/model/constants.ts';
import { LOT_TYPE_KELLER, LOT_TYPE_PARKING_SPACE } from '@/widgets/visual-picker/parking-map';

export const SIZES_ORDER = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL'];
export const FUNCTIONS_ORDER = [
  FILTER_PARKING_LOT_WITH_KELLER,
  FILTER_PARKING_LOT_FAMILY,
  FILTER_PARKING_LOT_FAMILY_WITH_KELLER,
  FILTER_KELLER_WITHOUT_RELATED,
  FILTER_KELLER_WITH_RELATED,
];

export const convertFilterOptions = (options: Set<string>, order: string[]): IFilterItem[] => {
  return order.filter((option) => options.has(option)).map((option) => ({ id: option, title: option }));
};

const isFilterOn = (filterTitle: string, filters: IFilterItem[]) => {
  return filters.some((filter) => filter.title === filterTitle);
};

const filterKeller = (filters: IFilterItem[], lot: IParkingLot) => {
  const withRelatedFilter = isFilterOn(FILTER_KELLER_WITH_RELATED, filters);
  const withoutRelatedFilter = isFilterOn(FILTER_KELLER_WITHOUT_RELATED, filters);

  if (!withRelatedFilter && !withoutRelatedFilter) {
    return true;
  }

  if (lot.relatedFromCode) {
    return withRelatedFilter;
  }

  return withoutRelatedFilter;
};

const filterParkingLot = (filters: IFilterItem[], lot: IParkingLot) => {
  const withKellerFilter = isFilterOn(FILTER_PARKING_LOT_WITH_KELLER, filters);
  const familyFilter = isFilterOn(FILTER_PARKING_LOT_FAMILY, filters);
  const familyWithKellerFilter = isFilterOn(FILTER_PARKING_LOT_FAMILY_WITH_KELLER, filters);

  if (!withKellerFilter && !familyFilter && !familyWithKellerFilter) {
    return true;
  }

  return filters.some((item) => item.title === lot.parkingSpaceType);
};

export const filterLots = (
  lots: Map<string, IParkingLot>,
  curTab: number,
  selectedSizes: IFilterItem[],
  selectedFunctions: IFilterItem[]
) => {
  const targetType = curTab === 0 ? LOT_TYPE_PARKING_SPACE : LOT_TYPE_KELLER;
  const filteredCodes = new Set<string>();
  const mainTypeCodes = new Set<string>();

  lots.forEach((lot) => {
    if (lot.type === targetType) {
      mainTypeCodes.add(lot.code);

      const bySize =
        curTab === 1 || selectedSizes.length === 0 || selectedSizes.some((item) => item.title === lot.size);
      const byFunction =
        lot.type === LOT_TYPE_PARKING_SPACE
          ? filterParkingLot(selectedFunctions, lot)
          : filterKeller(selectedFunctions, lot);

      if (bySize && byFunction) {
        filteredCodes.add(lot.code);
      }
    }
  });
  const filteredCount = filteredCodes.size;

  lots.forEach((lot) => {
    const relatedCodes = lot.relatedToCodes || [lot.relatedFromCode];

    relatedCodes.forEach((related) => {
      if (related && filteredCodes.has(related)) {
        filteredCodes.add(lot.code);
      }
    });
  });

  return { filteredCodes, mainTypeCodes, filteredCount };
};

export const getAvailableFilters = (lots: Map<string, IParkingLot>, filteredLots: Set<string>) => {
  const lotSizes = new Set<string>();
  const functions = new Set<string>();

  filteredLots.forEach((code) => {
    const lot = lots.get(code);

    if (lot) {
      lotSizes.add(lot.size);

      if (lot.type === LOT_TYPE_PARKING_SPACE) {
        functions.add(lot.parkingSpaceType);
      } else {
        functions.add(lot.relatedFromCode ? FILTER_KELLER_WITH_RELATED : FILTER_KELLER_WITHOUT_RELATED);
      }
    }
  });

  return {
    sizesOptions: convertFilterOptions(lotSizes, SIZES_ORDER),
    functionsOptions: convertFilterOptions(functions, FUNCTIONS_ORDER),
  };
};
