import { CSSProperties, FC, useEffect, useMemo, useState } from 'react';
import styles from './styles.module.css';
import { ParkingPickerSwitcher } from '@/entities/parking-picker-switcher';
import { CheckBoxGroup } from '@/entities/checkbox-group';
import { ParkingPickerLegend } from '@/entities/parking-picker-legend';
import { IFilterItem } from '@/entities/checkbox-group/model/types.ts';
import { convertFilterOptions, filterLots, getAvailableFilters } from '../model/utils';
import {
  FILTER_KELLER_WITH_RELATED,
  FILTER_KELLER_WITHOUT_RELATED,
  FILTER_PARKING_LOT_FAMILY,
  FILTER_PARKING_LOT_FAMILY_WITH_KELLER,
  FILTER_PARKING_LOT_WITH_KELLER,
} from '../model/constants';
import type { IParkingLot, ParkingLot } from '@/widgets/visual-picker/parking-map/model/types.ts';
import type { IParkingFloor } from '@/widgets/visual-picker/parking-picker/model/types.ts';

interface ParkingFilterProps {
  floors: IParkingFloor[];
  setFloor: (floorIndex: number) => void;
  colorParkingSpace: string;
  colorKeller: string;
  parkingLots: Record<string, ParkingLot>;
  setLotsToShow: (lotsToShow: Set<string>) => void;
}

const SIZES_ORDER = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL'];
const FUNCTIONS_ORDER = [
  FILTER_PARKING_LOT_WITH_KELLER,
  FILTER_PARKING_LOT_FAMILY,
  FILTER_PARKING_LOT_FAMILY_WITH_KELLER,
  FILTER_KELLER_WITHOUT_RELATED,
  FILTER_KELLER_WITH_RELATED,
];

export const ParkingFilter: FC<ParkingFilterProps> = ({
  floors,
  setFloor,
  colorParkingSpace,
  colorKeller,
  parkingLots,
  setLotsToShow,
}) => {
  const [curTab, setCutTab] = useState(0);
  const [totalLotsCount, setTotalLotsCount] = useState(0);
  const [filteredLotsCount, setFilteredLotsCount] = useState(0);
  const [sizes, setSizes] = useState<IFilterItem[]>([]);
  const [selectedSizes, setSelectedSizes] = useState<IFilterItem[]>([]);
  const [functions, setFunctions] = useState<IFilterItem[]>([]);
  const [selectedFunctions, setSelectedFunctions] = useState<IFilterItem[]>([]);

  const floorsNames = useMemo(() => floors.map(({ name }) => name), [floors]);

  // Todo: временная заглушка, потом надо переделать под формат parkingLots,
  // чтоб работать с ним напрямую
  const lots = useMemo<Map<string, IParkingLot>>(() => {
    const result = new Map();

    for (const [key, value] of Object.entries(parkingLots)) {
      result.set(key, {
        flatId: value.flatId,
        code: value.code,
        name: value.name,
        area: value.area,
        profile: value.profile,
        type: value.type,
        cost: value.cost,
        size: value.size,
        parkingSpaceType: value.parkingSpaceType,
        relatedToCodes: value.children,
        relatedFromCode: value.parent,
      });
    }

    return result;
  }, [parkingLots]);

  const updateAvailableFilters = (filteredLots: Set<string>) => {
    const { sizesOptions, functionsOptions } = getAvailableFilters(lots, filteredLots);

    setSizes(sizesOptions);
    setFunctions(functionsOptions);
  };

  const applyFilters = () => {
    // Получаем список лотов с учётом текущих установленных фильтров
    const { filteredCodes, filteredCount } = filterLots(lots, curTab, selectedSizes, selectedFunctions);

    setFilteredLotsCount(filteredCount);
    setLotsToShow(filteredCodes);
  };

  useEffect(() => {
    // Получаем полный список кодов лотов выбранного типа для отображения возможных наборов фильтров
    const { mainTypeCodes } = filterLots(lots, curTab, [], []);

    setTotalLotsCount(mainTypeCodes.size);
    updateAvailableFilters(mainTypeCodes);
    applyFilters();
  }, [lots, curTab]);

  useEffect(() => {
    applyFilters();
  }, [selectedSizes, selectedFunctions]);

  const handleSizesChange = (option: string) => {
    const curSelectedSizes = new Set<string>();

    selectedSizes.forEach((item) => curSelectedSizes.add(item.id));

    if (curSelectedSizes.has(option)) {
      curSelectedSizes.delete(option);
    } else {
      curSelectedSizes.add(option);
    }

    setSelectedSizes(convertFilterOptions(curSelectedSizes, SIZES_ORDER));
  };

  const handleFunctionsChange = (option: string) => {
    const curSelectedFunctions = new Set<string>();

    selectedFunctions.forEach((item) => curSelectedFunctions.add(item.id));

    if (curSelectedFunctions.has(option)) {
      curSelectedFunctions.delete(option);
    } else {
      curSelectedFunctions.add(option);
    }

    setSelectedFunctions(convertFilterOptions(curSelectedFunctions, FUNCTIONS_ORDER));
  };

  const checkBoxGroupTitleStyle: CSSProperties = {
    fontSize: 'var(--rem-desktop-1440-in-12px)',
    fontStyle: 'normal',
    fontWeight: '400',
    color: 'var(--grey-600)',
  };

  return (
    <div className={styles.container}>
      <div className={styles.block}>
        <span className={styles.quantityLabel}>
          Показано: {filteredLotsCount} из {totalLotsCount}
        </span>
        <ParkingPickerSwitcher
          options={['Машино-место', 'Келлер']}
          buttonStyle={{ width: 'var(--rem-desktop-1440-in-120px)' }}
          onChange={(tab) => setCutTab(tab)}
        />
      </div>
      <div className={styles.block}>
        <ParkingPickerSwitcher
          title={'Этаж'}
          options={floorsNames}
          buttonStyle={{ width: 'var(--rem-desktop-1440-in-36px)' }}
          onChange={(floor) => setFloor(floor)}
        />
        {sizes.length ? (
          <CheckBoxGroup
            title={'Размер'}
            selectedFilters={selectedSizes}
            availableFilters={sizes}
            filters={sizes}
            onFilterChange={handleSizesChange}
            titleStyle={checkBoxGroupTitleStyle}
            containerStyle={{ gap: 'var(--rem-desktop-1440-in-6px)' }}
            buttonStyle={{
              display: 'flex',
              borderRadius: 'var(--rem-desktop-1440-in-4px)',
              padding: '0',
              width: 'var(--rem-desktop-1440-in-36px)',
              height: 'var(--rem-desktop-1440-in-36px)',
              justifyContent: 'center',
              alignItems: 'center',
            }}
          />
        ) : null}
        {functions.length ? (
          <CheckBoxGroup
            title={'Функционал'}
            selectedFilters={selectedFunctions}
            availableFilters={functions}
            filters={functions}
            onFilterChange={handleFunctionsChange}
            titleStyle={checkBoxGroupTitleStyle}
            containerStyle={{ gap: 'var(--rem-desktop-1440-in-6px)' }}
            buttonStyle={{
              display: 'flex',
              borderRadius: 'var(--rem-desktop-1440-in-4px)',
              height: 'var(--rem-desktop-1440-in-36px)',
              width: 'auto',
              padding: '0 var(--rem-desktop-1440-in-14px)',
              alignItems: 'center',
            }}
          />
        ) : null}
      </div>
      <div className={styles.block}>
        <ParkingPickerLegend colorParkingSpace={colorParkingSpace} colorKeller={colorKeller} />
      </div>
    </div>
  );
};
