import * as Sentry from '@sentry/nextjs';
import { Flat, ParkingLot } from '@/widgets/visual-picker/parking-map/model/types.ts';
import { useGetParkingLotsLazyQuery } from '@/shared/api/graphql/generated/graphql.tsx';
import { useEffect, useLayoutEffect, useMemo } from 'react';

const ALLOWED_SALE_STATUSES = ['Забронировано', 'Экспонирование'];

const convertLot = (flat: Flat): ParkingLot => {
  const attributes = Object.fromEntries(flat.attributes.map(({ name, value }) => [name, value]));

  const getAttribute = (name: string): string => attributes[name] || '';

  return {
    flatId: flat.flatId,
    type: getAttribute('ТипНедвижимости'),
    code: getAttribute('Код'),
    name: getAttribute('Наименование'),
    area: Number(getAttribute('Площадь')),
    profile: getAttribute('ПрофильСайт'),
    cost: Number(getAttribute('ЦенаЭкспонированияСоСкидкой')),
    size: getAttribute('Типоразмер'),
    saleStatus: getAttribute('СостояниеПродажи'),
    parkingSpaceType: getAttribute('ТипМашиноместа'),
    children: getAttribute('IDЗависимыйКеллер')
      .split(';')
      .map((str) => str.trim())
      .filter(Boolean),
  };
};

export const useGetParkingLots = (codes: string[]) => {
  const [fetchParkingLots, { data, error, loading }] = useGetParkingLotsLazyQuery();

  useLayoutEffect(() => {
    if (!codes?.length) return;

    fetchParkingLots({
      variables: {
        codes,
      },
    });
  }, [codes, fetchParkingLots]);

  useEffect(() => {
    if (error) {
      console.error('Не удалось получить лоты паркинга:', error);
      Sentry.captureException(error);
    }
  }, [error]);

  const parkingLots = useMemo<Record<string, ParkingLot>>(() => {
    if (!data?.lots?.length) return {};

    const lots = data.lots
      .map(({ flat }) => convertLot(flat))
      .filter(({ saleStatus }) => ALLOWED_SALE_STATUSES.includes(saleStatus));

    const result: Record<string, ParkingLot> = {};

    for (const lot of lots) result[lot.code] = lot;

    for (const lot of lots) {
      for (const childCode of lot.children) if (result[childCode]) result[childCode].parent = lot.code;
    }

    return result;
  }, [data?.lots]);

  return {
    parkingLots,
    loading,
    error,
    refetch: fetchParkingLots,
  };
};
