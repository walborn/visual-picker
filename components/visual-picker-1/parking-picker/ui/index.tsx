import styles from './styles.module.css';
import { FC, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { ParkingMap } from '@/widgets/visual-picker/parking-map';
import { ParkingFilter } from '@/widgets/visual-picker/parking-filter';
import { IParkingLot } from '@/widgets/visual-picker/parking-map/model/types.ts';
import { fetchSvg } from '../api/getSvg';
import { useGetParkingLots } from '../api/parkingFloor';
import { IParkingFloor } from '@/widgets/visual-picker/parking-picker/model/types.ts';
import { extractData, parseSvg } from '@/widgets/visual-picker/parking-map/utils/render-functions.ts';

/*
Упрощена логика связей - теперь используется простая структура parent/children
Убрана сложная манипуляция с Map - работа с объектом проще
Хук стал более реактивным - данные возвращаются напрямую
Улучшена типизация - четко определен интерфейс ParkingLot
*/

interface VisualParkingPickerProps {
  colorParkingSpace: string;
  colorKeller: string;
  floors: IParkingFloor[];
}

export const VisualParkingPicker: FC<VisualParkingPickerProps> = ({ colorParkingSpace, colorKeller, floors }) => {
  const [floor, setFloor] = useState(0);
  const [svg, setSvg] = useState<string>();
  const [codes, setCodes] = useState<string[]>([]);
  const [lotsToShow, setLotsToShow] = useState<Set<string>>(new Set());

  // 1. Загрузка SVG: по выбранному этажу получаем его SVG
  useLayoutEffect(() => {
    const parkingFloor = floors[floor];

    if (!parkingFloor) return;

    fetchSvg(parkingFloor.svgUrl).then(setSvg);
  }, [floor]);

  // 2. Парсинг SVG: получаем коды лотов по атрибутам data-name
  useLayoutEffect(() => {
    const svgElement = parseSvg(svg);

    if (svgElement) setCodes(extractData(svgElement, 'name'));
  }, [svg]);

  // 3. Получаем информацию о лотах по кодам
  const { parkingLots } = useGetParkingLots(codes);

  return (
    <div className={styles.wrapper}>
      <ParkingFilter
        floors={floors}
        setFloor={setFloor}
        colorParkingSpace={colorParkingSpace}
        colorKeller={colorKeller}
        parkingLots={parkingLots}
        setLotsToShow={setLotsToShow}
      />
      <ParkingMap
        svg={svg}
        colorParkingSpace={colorParkingSpace}
        colorKeller={colorKeller}
        parkingLots={parkingLots}
        lotsToShow={lotsToShow}
      />
    </div>
  );
};
