export interface CityCoords {
  id: string;
  name: string;
  country: string;
  lat: number;
  lng: number;
  ishaAngle: number; // Degrees below horizon (17-18.5 standard)
}

export const PRESET_CITIES: CityCoords[] = [
  { id: 'casablanca', name: 'الدار البيضاء', country: 'المغرب', lat: 33.5731, lng: -7.5898, ishaAngle: 17 },
  { id: 'rabat', name: 'الرباط', country: 'المغرب', lat: 34.0209, lng: -6.8416, ishaAngle: 17 },
  { id: 'marrakech', name: 'مراكش', country: 'المغرب', lat: 31.6295, lng: -7.9811, ishaAngle: 17 },
  { id: 'fes', name: 'فاس', country: 'المغرب', lat: 34.0331, lng: -5.0003, ishaAngle: 17 },
  { id: 'tangier', name: 'طنجة', country: 'المغرب', lat: 35.7595, lng: -5.834, ishaAngle: 17 },
  { id: 'agadir', name: 'أكادير', country: 'المغرب', lat: 30.4278, lng: -9.5981, ishaAngle: 17 },
  { id: 'oujda', name: 'وجدة', country: 'المغرب', lat: 34.6814, lng: -1.9086, ishaAngle: 17 },
  { id: 'makkah', name: 'مكة المكرمة', country: 'السعودية', lat: 21.3891, lng: 39.8579, ishaAngle: 18 },
  { id: 'riyadh', name: 'الرياض', country: 'السعودية', lat: 24.7136, lng: 46.6753, ishaAngle: 18 },
  { id: 'cairo', name: 'القاهرة', country: 'مصر', lat: 30.0444, lng: 31.2357, ishaAngle: 17.5 },
  { id: 'dubai', name: 'دبي', country: 'الإمارات', lat: 25.2048, lng: 55.2708, ishaAngle: 18 },
  { id: 'amman', name: 'عمّان', country: 'الأردن', lat: 31.9454, lng: 35.9284, ishaAngle: 18 },
  { id: 'tunis', name: 'تونس', country: 'تونس', lat: 36.8065, lng: 10.1815, ishaAngle: 18 },
  { id: 'algiers', name: 'الجزائر', country: 'الجزائر', lat: 36.7538, lng: 3.0588, ishaAngle: 17.5 },
];

function degToRad(d: number): number {
  return (d * Math.PI) / 180;
}

function radToDeg(r: number): number {
  return (r * 180) / Math.PI;
}

function normalizeMinutes(totalMinutes: number): string {
  const wrapped = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const hh = String(Math.floor(wrapped / 60)).padStart(2, '0');
  const mm = String(wrapped % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function addMinutesToHHMM(hhmm: string, deltaMinutes: number): string {
  const [h, m] = hhmm.split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return hhmm;
  return normalizeMinutes(h * 60 + m + deltaMinutes);
}

/**
 * Pure offline astronomical solar calculation for Fajr, Maghrib, and Isha
 * using the user's device timezone offset and selected city/GPS coordinates.
 */
export function computeDailyPrayerTimes(
  lat: number,
  lng: number,
  date: Date = new Date(),
  ishaAngle = 17,
  fajrAngle = 18
): { fajr: string; maghrib: string; isha: string } {
  const startOfYear = new Date(date.getFullYear(), 0, 0);
  const dayOfYear = Math.floor(
    (date.getTime() - startOfYear.getTime()) / (1000 * 60 * 60 * 24)
  );

  // Fractional year (radians)
  const gamma = ((2 * Math.PI) / 365) * (dayOfYear - 1);

  // Equation of time (minutes)
  const eqTime =
    229.18 *
    (0.000075 +
      0.001868 * Math.cos(gamma) -
      0.032077 * Math.sin(gamma) -
      0.014615 * Math.cos(2 * gamma) -
      0.040849 * Math.sin(2 * gamma));

  // Solar declination angle (radians)
  const decl =
    0.006918 -
    0.399912 * Math.cos(gamma) +
    0.070257 * Math.sin(gamma) -
    0.006758 * Math.cos(2 * gamma) +
    0.000907 * Math.sin(2 * gamma) -
    0.002697 * Math.cos(3 * gamma) +
    0.00148 * Math.sin(3 * gamma);

  const tzOffsetHours = -date.getTimezoneOffset() / 60;
  // Solar noon in local minutes
  const solarNoonMin = 720 - 4 * lng - eqTime + tzOffsetHours * 60;

  const hourAngleForZenith = (zenithDeg: number): number => {
    const latRad = degToRad(lat);
    const cosH =
      (Math.cos(degToRad(zenithDeg)) - Math.sin(latRad) * Math.sin(decl)) /
      (Math.cos(latRad) * Math.cos(decl));
    const clamped = Math.max(-0.999, Math.min(0.999, cosH));
    return radToDeg(Math.acos(clamped)) * 4; // minutes from solar noon
  };

  const fajrDelta = hourAngleForZenith(90 + fajrAngle);
  const sunsetDelta = hourAngleForZenith(90.833);
  const ishaDelta = hourAngleForZenith(90 + ishaAngle);

  return {
    fajr: normalizeMinutes(solarNoonMin - fajrDelta),
    maghrib: normalizeMinutes(solarNoonMin + sunsetDelta),
    isha: normalizeMinutes(solarNoonMin + ishaDelta),
  };
}
