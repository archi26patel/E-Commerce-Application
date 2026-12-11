import { cookies } from 'next/headers';
import { WarehouseStatus } from '@prisma/client';
import { LOCATION_COOKIE_NAME } from '@/constants';
import { prisma } from '@/lib/prisma';
import { calculateDistanceKm, estimateDeliveryMinutes } from '@/utils/geo';
import type { SelectedLocation } from '@/types';

export interface ServiceableWarehouseDTO {
  id: string;
  code: string;
  name: string;
  city: string;
  stateCode: string;
  pincode: string;
  distanceKm: number;
  etaMinutes: number;
}

export interface ServiceabilityResult {
  serviceable: boolean;
  location: SelectedLocation | null;
  warehouses: ServiceableWarehouseDTO[];
}

const PINCODE_COORDS_FALLBACK: Record<
  string,
  { latitude: number; longitude: number; city: string; stateCode: string; label: string }
> = {
  '400050': {
    latitude: 19.0596,
    longitude: 72.8295,
    city: 'Mumbai',
    stateCode: '27',
    label: 'Bandra West, Mumbai',
  },
  '400051': {
    latitude: 19.0607,
    longitude: 72.8465,
    city: 'Mumbai',
    stateCode: '27',
    label: 'Bandra East, Mumbai',
  },
  '560038': {
    latitude: 12.9784,
    longitude: 77.6408,
    city: 'Bengaluru',
    stateCode: '29',
    label: 'Indiranagar, Bengaluru',
  },
  '560008': {
    latitude: 12.9718,
    longitude: 77.6285,
    city: 'Bengaluru',
    stateCode: '29',
    label: 'Ulsoor, Bengaluru',
  },
  '110017': {
    latitude: 28.5245,
    longitude: 77.2066,
    city: 'New Delhi',
    stateCode: '07',
    label: 'Saket, New Delhi',
  },
};

export class LocationService {
  static async checkServiceability(input: {
    pincode?: string;
    latitude?: number;
    longitude?: number;
    label?: string;
  }): Promise<ServiceabilityResult> {
    const activeWarehouses = await prisma.warehouse.findMany({
      where: { status: WarehouseStatus.ACTIVE },
    });

    let targetLat = input.latitude;
    let targetLng = input.longitude;
    let resolvedLabel = input.label;
    let resolvedCity = '';
    let resolvedStateCode = '27';
    const resolvedPincode = input.pincode ?? '';

    if (input.pincode && (targetLat === undefined || targetLng === undefined)) {
      const exactWh = activeWarehouses.find((w) => w.pincode === input.pincode);
      const fallback = PINCODE_COORDS_FALLBACK[input.pincode];
      if (exactWh) {
        targetLat = Number(exactWh.latitude);
        targetLng = Number(exactWh.longitude);
        resolvedCity = exactWh.city;
        resolvedStateCode = exactWh.stateCode;
        resolvedLabel = resolvedLabel ?? `${exactWh.city} (${input.pincode})`;
      } else if (fallback) {
        targetLat = fallback.latitude;
        targetLng = fallback.longitude;
        resolvedCity = fallback.city;
        resolvedStateCode = fallback.stateCode;
        resolvedLabel = resolvedLabel ?? fallback.label;
      }
    }

    if (targetLat === undefined || targetLng === undefined) {
      return { serviceable: false, location: null, warehouses: [] };
    }

    const matched: ServiceableWarehouseDTO[] = [];
    for (const wh of activeWarehouses) {
      const distanceKm = calculateDistanceKm(
        targetLat,
        targetLng,
        Number(wh.latitude),
        Number(wh.longitude)
      );
      if (distanceKm <= Number(wh.serviceableRadiusKm)) {
        matched.push({
          id: wh.id,
          code: wh.code,
          name: wh.name,
          city: wh.city,
          stateCode: wh.stateCode,
          pincode: wh.pincode,
          distanceKm,
          etaMinutes: estimateDeliveryMinutes(distanceKm),
        });
      }
    }

    matched.sort((a, b) => a.distanceKm - b.distanceKm);

    if (matched.length === 0) {
      return {
        serviceable: false,
        location: {
          label: resolvedLabel ?? (resolvedPincode || 'Selected Location'),
          pincode: resolvedPincode,
          city: resolvedCity,
          stateCode: resolvedStateCode,
          latitude: targetLat,
          longitude: targetLng,
          serviceableWarehouseIds: [],
          etaMinutes: null,
        },
        warehouses: [],
      };
    }

    const primary = matched[0]!;
    const location: SelectedLocation = {
      label: resolvedLabel ?? `${primary.city} • ${primary.pincode}`,
      pincode: resolvedPincode || primary.pincode,
      city: resolvedCity || primary.city,
      stateCode: primary.stateCode,
      latitude: targetLat,
      longitude: targetLng,
      serviceableWarehouseIds: matched.map((w) => w.id),
      etaMinutes: primary.etaMinutes,
    };

    return {
      serviceable: true,
      location,
      warehouses: matched,
    };
  }

  static async persistLocationCookie(location: SelectedLocation): Promise<void> {
    const cookieStore = await cookies();
    cookieStore.set(LOCATION_COOKIE_NAME, JSON.stringify(location), {
      httpOnly: false,
      sameSite: 'lax',
      path: '/',
      maxAge: 30 * 24 * 60 * 60,
    });
  }

  static async getLocationFromCookieOrDefault(): Promise<SelectedLocation> {
    try {
      const cookieStore = await cookies();
      const raw = cookieStore.get(LOCATION_COOKIE_NAME)?.value;
      if (raw) {
        const parsed = JSON.parse(raw) as SelectedLocation;
        if (
          parsed &&
          Array.isArray(parsed.serviceableWarehouseIds) &&
          typeof parsed.latitude === 'number'
        ) {
          return parsed;
        }
      }
    } catch {
      // Fall back to default serviceable dark store
    }

    const fallback = await LocationService.checkServiceability({ pincode: '400050' });
    if (fallback.location) return fallback.location;

    return {
      label: 'Mumbai • 400050',
      pincode: '400050',
      city: 'Mumbai',
      stateCode: '27',
      latitude: 19.0596,
      longitude: 72.8295,
      serviceableWarehouseIds: [],
      etaMinutes: null,
    };
  }
}
