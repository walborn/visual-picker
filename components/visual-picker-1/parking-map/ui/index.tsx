import { FC, MouseEventHandler, useEffect, useMemo, useRef, useState } from 'react';
import styles from './styles.module.css';
import {
  IBox,
  IDragStartInfo,
  ILotLabel,
  ILotLayerData,
  IMergedLots,
  IParkingLot,
  ParkingLot,
} from '@/widgets/visual-picker/parking-map/model/types.ts';
import {
  getMergedLots,
  handleLayerHover,
  handleMouseMove,
  handleWheelData,
  placeLotLabels,
  setAndParseSvg,
  showLots,
  updateSvgViewBox,
} from '../utils/render-functions';
import { ParkingPickerPopup } from '@/entities/parking-picker-popup';

interface ParkingMapProps {
  svg: string | undefined;
  colorParkingSpace: string;
  colorKeller: string;
  parkingLots: Record<string, ParkingLot>;
  lotsToShow: Set<string>;
}

export const ParkingMap: FC<ParkingMapProps> = ({ svg, colorParkingSpace, colorKeller, parkingLots, lotsToShow }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [svgBox, setSvgBox] = useState<IBox | null>(null);
  const [offsetScale, setOffsetScale] = useState({ offsetX: 0, offsetY: 0, scale: 1 });
  const [dragStartInfo, setDragStartInfo] = useState<IDragStartInfo | null>(null);

  const [lotsLayers, setLotsLayers] = useState(new Map<Element, ILotLayerData>());
  const [lotsLabels, setLotLabels] = useState<ILotLabel[]>([]);
  const [hoveredLayer, setHoveredLayer] = useState<Element | null>(null);
  const [hoveredLots, setHoveredLots] = useState<IMergedLots | null>(null);
  const [hoveredLotBox, setHoveredLotBox] = useState<IBox>({ x: 0, y: 0, width: 0, height: 0 });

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

  useEffect(() => {
    if (!svg) {
      return;
    }

    lotsLayers.forEach((data) => {
      data.layer.removeEventListener('mouseenter', () => setHoveredLayer(data.layer));
      data.layer.removeEventListener('mouseleave', () => setHoveredLayer(null));
    });

    const res = setAndParseSvg(containerRef.current, svg);

    if (res) {
      setSvgBox(res.svgBox);
      setOffsetScale({ offsetX: res.svgBox.x, offsetY: res.svgBox.y, scale: res.defaultScale });
      setLotsLayers(res.layersMap);

      res.layersMap.forEach((data) => {
        data.layer.addEventListener('mouseenter', () => setHoveredLayer(data.layer));
        data.layer.addEventListener('mouseleave', () => setHoveredLayer(null));
      });
    }
  }, [svg]);

  useEffect(() => {
    showLots(lotsLayers, lots, lotsToShow, colorParkingSpace, colorKeller);
    setLotLabels(
      placeLotLabels(containerRef.current, canvasRef.current, lotsLayers, (code) =>
        lotsToShow.has(code) ? lots.get(code)?.name : undefined
      )
    );
  }, [lotsToShow]);

  useEffect(() => {
    updateSvgViewBox(offsetScale, containerRef.current);
    setLotLabels(
      placeLotLabels(containerRef.current, canvasRef.current, lotsLayers, (code) =>
        lotsToShow.has(code) ? lots.get(code)?.name : undefined
      )
    );
  }, [offsetScale]);

  useEffect(() => {
    const res = handleLayerHover(hoveredLayer, lotsLayers, lots);

    if (res) {
      setHoveredLots(getMergedLots(lots, res.code));
      setHoveredLotBox(res.lotBox);

      return res.offFunction;
    }

    setHoveredLots(null);
  }, [hoveredLayer]);

  const mouseDownHandler: MouseEventHandler = (e) => {
    setDragStartInfo({
      offsetX: offsetScale.offsetX,
      offsetY: offsetScale.offsetY,
      clientX: e.clientX,
      clientY: e.clientY,
    });
  };

  const mouseUpHandler: MouseEventHandler = () => {
    setDragStartInfo(null);
  };

  const mouseMoveHandler: MouseEventHandler = (e) => {
    if (!dragStartInfo) {
      return;
    }

    const newOffsetScale = handleMouseMove(
      dragStartInfo,
      offsetScale,
      e.clientX,
      e.clientY,
      containerRef.current,
      svgBox
    );

    setOffsetScale(newOffsetScale);
  };

  const [wheelData, setWheelData] = useState<{ delta: number; x: number; y: number } | null>(null);

  useEffect(() => {
    if (wheelData) {
      setHoveredLayer(null);
      const newOffsetScale = handleWheelData(offsetScale, wheelData, containerRef.current, svgBox);

      setOffsetScale(newOffsetScale);
      setWheelData(null);
    }
  }, [wheelData]);

  // Перехватываем ивент скролла при инициализации компонента
  useEffect(() => {
    const container = containerRef.current;

    if (!container) {
      return;
    }

    const preventScroll = (e: WheelEvent) => {
      e.preventDefault();
      setWheelData({ delta: e.deltaY, x: e.clientX, y: e.clientY });
    };

    container.addEventListener('wheel', preventScroll, { passive: false });

    return () => {
      container.removeEventListener('wheel', preventScroll);
    };
  }, []);

  return (
    <>
      <canvas style={{ display: 'none' }} ref={canvasRef}></canvas>
      <div
        className={styles.content}
        ref={containerRef}
        onMouseDown={mouseDownHandler}
        onMouseUp={mouseUpHandler}
        onMouseLeave={mouseUpHandler}
        onMouseMove={mouseMoveHandler}
      />
      {lotsLabels.map((lotLabel) => (
        <span
          className={styles.lotLabel}
          style={{
            left: `${lotLabel.x}px`,
            top: `${lotLabel.y}px`,
            width: `${lotLabel.width}px`,
          }}
          key={lotLabel.label}
        >
          {lotLabel.label}
        </span>
      ))}
      {hoveredLots && !dragStartInfo && (
        <ParkingPickerPopup lots={hoveredLots} lotBox={hoveredLotBox} container={containerRef.current} />
      )}
    </>
  );
};
