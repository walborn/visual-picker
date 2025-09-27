import {
  IBox,
  IDragStartInfo,
  IHoveredLayerData,
  ILotLabel,
  ILotLayerData,
  IOffsetAndScale,
  IParkingLot,
  IMergedLots,
  ISvgParseResult,
} from '@/widgets/visual-picker/parking-map/model/types.ts';

const MAX_SCALE = 3;

const calcMinScale = (containerBox: IBox, svgBox: IBox) => {
  return Math.min(containerBox.width / svgBox.width, containerBox.height / svgBox.height) * 0.95;
};

/**
 * Парсит SVG и возвращает DOM-элемент SVG
 * @param svg текстовый контент SVG
 */
export const parseSvg = (svg?: string): SVGElement | void => {
  if (!svg) return;

  try {
    // Используем DOMParser для безопасного парсинга
    const parser = new DOMParser();
    const doc = parser.parseFromString(svg, 'image/svg+xml');

    const parseError = doc.querySelector('parsererror');

    if (parseError) {
      return console.error('SVG parsing error:', parseError.textContent);
    }

    const svgElement = doc.querySelector('svg');

    if (!svgElement) {
      return console.warn('No SVG element found in provided string');
    }

    return svgElement;
  } catch (error) {
    return console.error('Error parsing SVG:', error);
  }
};

/**
 * Парсит все элементы SVG с атрибутом data-<key>
 * @param svgElement DOM-элемент SVG
 * @param key ключ атрибута data-
 */
export const extractData = (svgElement: SVGElement, key: string): string[] => {
  const result: string[] = [];
  const elements = svgElement.querySelectorAll(`[data-${key}]`);

  for (const element of elements) {
    const value = element.getAttribute(`data-${key}`);

    if (value) result.push(value);
  }

  return result;
};

/**
 * Устанавливает SVG внутрь контейнера. Собирает слои лотов содержащие тег data-name, закрашивает найденные слои белым цветом.
 * Возвращает габаритные размеры SVG, масштаб при котором весь контент SVG будет видим внутри контейнера и коллекцию
 * с данными о слоях лотов
 * @param container Div элемент для SVG
 * @param svg текстовый контент SVG
 */
export const setAndParseSvg = (container: HTMLDivElement | null, svg: string): ISvgParseResult | undefined => {
  if (!svg || !container) {
    return;
  }

  const containerBox = container.getBoundingClientRect();

  container.innerHTML = svg;
  const svgElement = container.querySelector('svg');

  if (!svgElement) {
    return;
  }

  const svgBox = svgElement.getBBox();
  const defaultScale = calcMinScale(containerBox, svgBox);

  const layersByCodes = new Map<string, ILotLayerData>();

  (svgElement.querySelectorAll('[data-name]') || []).forEach((layer) => {
    const code = layer.getAttribute('data-name');

    if (code && !layersByCodes.get(code)) {
      const shapes: Element[] = [];

      const fillAttr = layer.getAttribute('fill');

      if (fillAttr && fillAttr !== 'none') {
        layer.removeAttribute('fill-opacity');
        layer.setAttribute('fill', '#FFF');
        shapes.push(layer);
      }

      for (let i = 0; i < layer.children.length; i++) {
        const child = layer.children.item(i);

        if (child) {
          const fillAttr = child.getAttribute('fill');

          if (fillAttr && fillAttr !== 'none') {
            child.removeAttribute('fill-opacity');
            child.setAttribute('fill', '#FFF');
            shapes.push(child);
          }
        }
      }

      layersByCodes.set(code, { code, layer, shapes, fillColor: '#FFF', isEnabled: false });
    }
  });

  const layersMap = new Map<Element, ILotLayerData>();

  layersByCodes.forEach((lotLayer) => layersMap.set(lotLayer.layer, lotLayer));
  updateSvgViewBox({ offsetX: svgBox.x, offsetY: svgBox.y, scale: defaultScale }, container);

  return { svgBox, defaultScale, layersMap };
};

/**
 * Позиционирует отображаемую область SVG в соответствии с текущими значениями отступов и масштаба.
 * @param offsetScale объект содержащий данные о текущих отступах и масштабе
 * @param container Div элемент содержащий SVG
 */
export const updateSvgViewBox = (offsetScale: IOffsetAndScale, container: HTMLDivElement | null) => {
  if (!container) {
    return;
  }

  const svgElement = container.querySelector('svg');

  if (!svgElement) {
    return;
  }

  const containerBox = container.getBoundingClientRect();
  const viewWidth = containerBox.width / offsetScale.scale;
  const viewHeight = containerBox.height / offsetScale.scale;

  svgElement.setAttribute('viewBox', `${offsetScale.offsetX} ${offsetScale.offsetY} ${viewWidth} ${viewHeight}`);
};

/**
 * Определяет позиции текстовых элементов с названиями лотов. Проверяет что лот находится в зоне видимости и что текст помещается в зону отображения лота.
 * Возвращает массив с объектами содержащими позицию и текст.
 * @param container Div элемент содержащий SVG
 * @param canvas канвас для измерения размеров текста
 * @param lotsLayers коллекция с объектами содержащими данные о слоях лотов в SVG
 * @param lotNameGetter функция получения названия лота по его коду. Для лотов, не подлежащих отображению, должна возвращать undefined
 */
export const placeLotLabels = (
  container: HTMLDivElement | null,
  canvas: HTMLCanvasElement | null,
  lotsLayers: Map<Element, ILotLayerData>,
  lotNameGetter: (code: string) => string | undefined
): ILotLabel[] => {
  if (!container || !canvas) {
    return [];
  }

  const containerBox = container.getBoundingClientRect();
  const labels = new Array<ILotLabel>();

  lotsLayers.forEach((lotLayer) => {
    const rect = lotLayer.layer.getBoundingClientRect();
    const num = lotNameGetter(lotLayer.code);

    if (num && canvas) {
      const ctx = canvas.getContext('2d');

      if (ctx) {
        ctx.font = '14px din2014regular';
        const metrics = ctx.measureText(num);
        const textWidth = metrics.width;
        const textHeight = metrics.fontBoundingBoxAscent - metrics.fontBoundingBoxDescent;

        if (textWidth < rect.width * 0.95 && textHeight < rect.height * 0.95) {
          const lotLabel = {
            label: num,
            x: rect.x,
            y: rect.y + (rect.height - textHeight) / 2 - textHeight,
            width: rect.width,
          };

          if (
            lotLabel.x > containerBox.x &&
            lotLabel.x + lotLabel.width < containerBox.x + containerBox.width &&
            lotLabel.y > containerBox.y &&
            lotLabel.y < containerBox.y + containerBox.height
          ) {
            labels.push(lotLabel);
          }
        }
      }
    }
  });

  return labels;
};

/**
 * Подсвечивает лоты подлежащие отображению, скрывает (закрашивает белым) остальные. Так же выставляет флаги isEnabled в данных о слоях.
 * @param lotsLayers коллекция с данными о слоях лотов в SVG
 * @param lots коллекция с данными о лотах по их коду
 * @param lotsToShow список кодов лотов подлежащих отображению
 * @param colorParkingSpace цвет закраски лота м/м
 * @param colorKeller цвет закраски лота келлера
 */
export const showLots = (
  lotsLayers: Map<Element, ILotLayerData>,
  lots: Map<string, IParkingLot>,
  lotsToShow: Set<string>,
  colorParkingSpace: string,
  colorKeller: string
) => {
  lotsLayers.forEach((lotLayer) => {
    const data = lots.get(lotLayer.code);

    if (data && lotsToShow.has(lotLayer.code)) {
      lotLayer.shapes.forEach((shape) => {
        lotLayer.layer.setAttribute('style', 'cursor: pointer;');
        lotLayer.isEnabled = true;
        lotLayer.fillColor = data.type === 'Машино-места' ? colorParkingSpace : colorKeller;
        shape.setAttribute('fill', lotLayer.fillColor);
      });
    } else {
      lotLayer.shapes.forEach((shape) => {
        lotLayer.layer.removeAttribute('style');
        lotLayer.isEnabled = false;
        lotLayer.fillColor = '#FFF';
        shape.setAttribute('fill', lotLayer.fillColor);
      });
    }
  });
};

/**
 * Определяет, принадлежит ли указанный лот к связке основной-зависимые, и возвращает структуру IMergedLot. Если указанный лот
 * не является зависимым и не имеет зависимых, то в поле main будет возвращён этот лот, массив related будет пустым. Если
 * указанный лот имеет зависимые лоты, то в поле main будет возвращён этот лот, в массиве related будут все зависимые лоты.
 * Если указанный лот является зависимым от другого, то в поле main будет возвращён тот лот, в массиве related все зависимые
 * от него лоты включая указанный.
 *
 * Возвращает undefined в случае, если по заданному коду в коллекции нет соответствующего лота.
 * @param lots коллекция с данными о лотах
 * @param lotCode код нужного лота
 */
export const getMergedLots = (lots: Map<string, IParkingLot>, lotCode: string): IMergedLots | null => {
  const lot = lots.get(lotCode);

  if (!lot) {
    return null;
  }

  if (lot.relatedToCodes) {
    const related = lot.relatedToCodes.map((code) => lots.get(code)).filter((lot) => lot !== undefined);

    return { main: lot, related };
  }

  if (lot.relatedFromCode) {
    return getMergedLots(lots, lot.relatedFromCode);
  }

  return { main: lot, related: [] };
};

const findLotLayerByCode = (lotsLayers: Map<Element, ILotLayerData>, code: string) => {
  for (const lotLayer of lotsLayers.values()) {
    if (lotLayer.code === code) {
      return lotLayer;
    }
  }

  return null;
};

const combineShapesWithColor = (layerData: ILotLayerData) => {
  return layerData.shapes.map((shape) => {
    return { element: shape, color: layerData.fillColor };
  });
};

const combineDOMRects = (rect1: DOMRect, rect2: DOMRect): DOMRect => {
  const minX = Math.min(rect1.x, rect2.x);
  const minY = Math.min(rect1.y, rect2.y);
  const maxX = Math.max(rect1.x + rect1.width, rect2.x + rect2.width);
  const maxY = Math.max(rect1.y + rect1.height, rect2.y + rect2.height);
  const width = maxX - minX;
  const height = maxY - minY;

  return new DOMRect(minX, minY, width, height);
};

/**
 * Обрабатывает событие наведения курсора на область лота. Если данный лот активен, то подсвечивает его и возвращает
 * объект содержащий код лота, координаты для отображения попапа и функцию снимающую подсветку.
 * @param hoveredLayer Element слоя SVG на который наведён курсор
 * @param lotsLayers коллекция с данными о слоях лотов
 * @param lots коллекция с данными о лотах
 */
export const handleLayerHover = (
  hoveredLayer: Element | null,
  lotsLayers: Map<Element, ILotLayerData>,
  lots: Map<string, IParkingLot>
): IHoveredLayerData | undefined => {
  const layerData = hoveredLayer ? lotsLayers.get(hoveredLayer) : undefined;

  if (layerData && layerData.isEnabled) {
    let shapes: { element: Element; color: string }[] = [];
    let rect = layerData.layer.getBoundingClientRect();
    const mergedLots = getMergedLots(lots, layerData.code);

    if (mergedLots) {
      const allLots = [mergedLots.main];

      allLots.push(...mergedLots.related);

      allLots.forEach((lot) => {
        const relatedLotLayer = findLotLayerByCode(lotsLayers, lot.code);

        if (relatedLotLayer) {
          shapes.push(...combineShapesWithColor(relatedLotLayer));
          rect = combineDOMRects(rect, relatedLotLayer.layer.getBoundingClientRect());
        }
      });
    } else {
      shapes = combineShapesWithColor(layerData);
    }

    shapes.forEach((shape) => {
      shape.element.setAttribute('fill', '#000');
    });

    return {
      code: layerData.code,
      lotBox: rect,
      offFunction: () => {
        shapes.forEach((shape) => {
          shape.element.setAttribute('fill', shape.color);
        });
      },
    };
  }
};

/**
 * Обработчик движения мыши при зажатой кнопке. Возвращает объект с новым позиционированием.
 * @param dragStartInfo данные о положении курсора и значения смещения SVG при зажатии клавиши
 * @param curOffsetScale текущее позиционирование
 * @param eventX текущая X координата курсора относительно контейнера с SVG
 * @param eventY текущая Y координата курсора относительно контейнера с SVG
 * @param container Div элемент контейнера SVG
 * @param svgBox габаритные размеры SVG
 */
export const handleMouseMove = (
  dragStartInfo: IDragStartInfo,
  curOffsetScale: IOffsetAndScale,
  eventX: number,
  eventY: number,
  container: HTMLDivElement | null,
  svgBox: IBox | null
) => {
  if (!container || !svgBox) {
    return curOffsetScale;
  }

  const deltaX = (dragStartInfo.clientX - eventX) / curOffsetScale.scale;
  const deltaY = (dragStartInfo.clientY - eventY) / curOffsetScale.scale;
  const offsetScale = {
    offsetX: dragStartInfo.offsetX + deltaX,
    offsetY: dragStartInfo.offsetY + deltaY,
    scale: curOffsetScale.scale,
  };

  return boundOffset(offsetScale, container.getBoundingClientRect(), svgBox);
};

/**
 * Обработчик изменения масштаба колесом мыши. Возвращает объект с позиционированием и масштабом
 * @param offsetScale текущее значение позиционирования и масштаба
 * @param wheelData объект содержащий данные о положении курсора в области контейнера и дельту скроллирования
 * @param container Div элемент содержащий SVG
 * @param svgBox габаритные размеры SVG
 */
export const handleWheelData = (
  offsetScale: IOffsetAndScale,
  wheelData: { delta: number; x: number; y: number },
  container: HTMLDivElement | null,
  svgBox: IBox | null
): IOffsetAndScale => {
  if (!container || !svgBox) {
    return offsetScale;
  }

  const containerBox = container.getBoundingClientRect();
  const cx = offsetScale.offsetX + (wheelData.x - containerBox.x) / offsetScale.scale;
  const cy = offsetScale.offsetY + (wheelData.y - containerBox.y) / offsetScale.scale;

  let scale = offsetScale.scale - wheelData.delta * 0.00333;

  const minScale = calcMinScale(containerBox, svgBox);

  if (scale > MAX_SCALE) {
    scale = MAX_SCALE;
  } else if (scale < minScale) {
    scale = minScale;
  }

  return boundOffset(
    {
      offsetX: cx - (wheelData.x - containerBox.x) / scale,
      offsetY: cy - (wheelData.y - containerBox.y) / scale,
      scale,
    },
    containerBox,
    svgBox
  );
};

const boundOffset = (value: IOffsetAndScale, containerBox: IBox, svgBox: IBox): IOffsetAndScale => {
  const scale = value.scale;
  let offsetX = value.offsetX;
  let offsetY = value.offsetY;

  if (offsetX + containerBox.width / scale > svgBox.x + svgBox.width) {
    offsetX = svgBox.x + svgBox.width - containerBox.width / scale;
  }

  if (offsetY + containerBox.height / scale > svgBox.y + svgBox.height) {
    offsetY = svgBox.y + svgBox.height - containerBox.height / scale;
  }

  if (offsetX < svgBox.x) {
    offsetX = svgBox.x;
  }

  if (offsetY < svgBox.y) {
    offsetY = svgBox.y;
  }

  return { offsetX, offsetY, scale };
};
