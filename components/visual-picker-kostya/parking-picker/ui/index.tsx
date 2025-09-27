import styles from './styles.module.css';
import { FC, useEffect, useLayoutEffect, useState } from 'react';
import { ParkingMap } from '@/widgets/visual-picker/parking-map';
import { ParkingFilter } from '@/widgets/visual-picker/parking-filter';
import { IParkingLot } from '@/widgets/visual-picker/parking-map/model/types.ts';
import { fetchSvg } from '../api/getSvg';
import { useGetParkingLots } from '../api/parkingFloor';
import { IParkingFloor } from '@/widgets/visual-picker/parking-picker/model/types.ts';

interface VisualParkingPickerProps {
  colorParkingSpace: string;
  colorKeller: string;
  floors: IParkingFloor[];
}

export const VisualParkingPicker: FC<VisualParkingPickerProps> = ({ colorParkingSpace, colorKeller, floors }) => {
  const [floor, setFloor] = useState(0);
  const [svg, setSvg] = useState<string | undefined>();
  const [lotsCodes, setLotsCodes] = useState<string[]>([]);
  const [lots, setLots] = useState<Map<string, IParkingLot>>(new Map());
  const [lotsToShow, setLotsToShow] = useState<Set<string>>(new Set());
  const { queryLots } = useGetParkingLots(setLots);

  // Запрашиваем с бэка данные по лотам при получении их кодов из SVG
  useEffect(() => {
    setLots(new Map());
    setLotsToShow(new Set());
    queryLots({
      variables: { codes: lotsCodes },
    }).then();
  }, [lotsCodes]);

  const floorsNames = floors.map((floor) => floor.name);

  useLayoutEffect(() => {
    const parkingFloor = floors[floor];

    if (parkingFloor) {
      fetchSvg(parkingFloor.svgUrl).then(setSvg);
    }
  }, [floor]);

  return (
    <div className={styles.wrapper}>
      <ParkingFilter
        floors={floorsNames}
        setFloor={setFloor}
        colorParkingSpace={colorParkingSpace}
        colorKeller={colorKeller}
        lots={lots}
        setLotsToShow={setLotsToShow}
      />
      <ParkingMap
        svg={svg}
        colorParkingSpace={colorParkingSpace}
        colorKeller={colorKeller}
        setLotsCodes={setLotsCodes}
        lots={lots}
        lotsToShow={lotsToShow}
      />
    </div>
  );
};
