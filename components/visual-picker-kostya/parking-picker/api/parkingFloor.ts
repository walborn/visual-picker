import * as Sentry from '@sentry/nextjs';
import { IParkingLot } from '@/widgets/visual-picker/parking-map/model/types.ts';
import { useGetParkingLotsLazyQuery } from '@/shared/api/graphql/generated/graphql.tsx';
import { useEffect } from 'react';

export const useGetParkingLots = (setLots: (lots: Map<string, IParkingLot>) => void) => {
  const [getLots, { data, error }] = useGetParkingLotsLazyQuery();

  useEffect(() => {
    if (data && data.lots.length > 0) {
      const map = new Map<string, IParkingLot>();
      const relationReverseMap = new Map<string, string>();

      data.lots
        .map((lot) => lot.flat)
        .filter((flat) => {
          const saleStatus = flat.attributes.find((attr) => attr.name === 'СостояниеПродажи')?.value;

          return saleStatus === 'Забронировано' || saleStatus === 'Экспонирование';
        })
        .forEach((flat) => {
          const { lot, relatedIds } = convertLot(flat.flatId, flat.attributes);

          map.set(lot.code, lot);
          relatedIds.forEach((id) => relationReverseMap.set(id, lot.code));
        });

      map.forEach((lot) => {
        const parentCode = relationReverseMap.get(lot.flatId);

        if (parentCode) {
          const parentLot = map.get(parentCode);

          if (parentLot) {
            if (parentLot.relatedToCodes) {
              parentLot.relatedToCodes.push(lot.code);
            } else {
              parentLot.relatedToCodes = [lot.code];
            }

            lot.relatedFromCode = parentCode;
          }
        }
      });

      setLots(map);
    }
  }, [data]);

  useEffect(() => {
    if (error) {
      console.error('Не удалось получить лоты паркинга:', error);
      Sentry.captureException(error);
    }
  }, [error]);

  return { queryLots: getLots };
};

const convertLot = (
  flatId: string,
  attributes: { name: string; value: string }[]
): { lot: IParkingLot; relatedIds: string[] } => {
  const attributesMap = new Map(attributes.map((attr) => [attr.name, attr.value]));

  const getAttribute = (name: string, defaultValue: string = ''): string => {
    return attributesMap.get(name) ?? defaultValue;
  };

  const getNumericAttribute = (name: string, defaultValue: number = 0): number => {
    const value = attributesMap.get(name);

    return value ? Number(value) : defaultValue;
  };

  const parkingLot: IParkingLot = {
    flatId,
    type: getAttribute('ТипНедвижимости'),
    code: getAttribute('Код'),
    name: getAttribute('Наименование'),
    area: getNumericAttribute('Площадь'),
    profile: getAttribute('ПрофильСайт'),
    cost: getNumericAttribute('ЦенаЭкспонированияСоСкидкой'),
    size: getAttribute('Типоразмер'),
    parkingSpaceType: getAttribute('ТипМашиноместа'),
  };

  const relatedIdsStr = getAttribute('IDЗависимыйКеллер');
  const relatedIds = relatedIdsStr ? relatedIdsStr.split(';').map((str) => str.trim()) : [];

  return { lot: parkingLot, relatedIds };
};
