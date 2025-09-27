export interface Flat {
  flatId: string;
  attributes: { name: string; value: string }[];
}

export interface ParkingLot {
  flatId: string;
  type: string;
  code: string;
  name: string;
  area: number;
  profile: string;
  cost: number;
  size: string;
  saleStatus: string;
  parkingSpaceType: string;
  parent?: string; // parent code
  children: string[]; // children codes
}

export interface IParkingLot {
  flatId: string;
  code: string;
  name: string;
  area: number;
  profile: string;
  type: string;
  cost: number;
  size: string;
  parkingSpaceType: string;
  relatedToCodes?: string[];
  relatedFromCode?: string;
}

export interface IOffsetAndScale {
  offsetX: number;
  offsetY: number;
  scale: number;
}

export interface ILotLayerData {
  code: string;
  layer: Element;
  shapes: Element[];
  fillColor: string;
  isEnabled: boolean;
}

export interface ILotLabel {
  label: string;
  x: number;
  y: number;
  width: number;
}

export interface IBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface IDragStartInfo {
  clientX: number;
  clientY: number;
  offsetX: number;
  offsetY: number;
}

export interface ISvgParseResult {
  svgBox: DOMRect;
  defaultScale: number;
  layersMap: Map<Element, ILotLayerData>;
}

export interface IHoveredLayerData {
  code: string;
  lotBox: IBox;
  offFunction: () => void;
}

export interface IMergedLots {
  main: IParkingLot;
  related: IParkingLot[];
}
