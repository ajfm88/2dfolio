/**
 * coord_event_weather.ts — Port 1:1 STRICT (MIRROR) of `src/coord_event_weather.c`.
 *
 * Source of truth: `refs/pokeemeraude/src/coord_event_weather.c`.
 *
 * When the player walks onto a coord event of type "weather" (script == NULL on the
 * decomp side), `field_control_avatar.c:TryRunCoordEventScript` calls `DoCoordEventWeather(
 * coordEvent->trigger)`. This function maps the COORD_EVENT_WEATHER_* id to `SetWeather
 * (WEATHER_*)` → SetSavedWeather + SetNextWeather → weather transition.
 *
 * This is the NATURAL trigger of the Route 113 ash (header = SUNNY, but coord
 * events COORD_EVENT_WEATHER_VOLCANIC_ASH set the weather when walking in the area).
 */

import { SetWeather } from './field_weather_effect';
import { setDoCoordEventWeatherHook } from './script';
import * as WeatherConstants from '../include/constants/weather';
import {
  WEATHER_SUNNY_CLOUDS, WEATHER_SUNNY, WEATHER_RAIN, WEATHER_SNOW, WEATHER_RAIN_THUNDERSTORM,
  WEATHER_FOG_HORIZONTAL, WEATHER_FOG_DIAGONAL, WEATHER_VOLCANIC_ASH, WEATHER_SANDSTORM,
  WEATHER_SHADE, WEATHER_DROUGHT, WEATHER_ROUTE119_CYCLE, WEATHER_ROUTE123_CYCLE,
  COORD_EVENT_WEATHER_SUNNY_CLOUDS, COORD_EVENT_WEATHER_SUNNY, COORD_EVENT_WEATHER_RAIN,
  COORD_EVENT_WEATHER_SNOW, COORD_EVENT_WEATHER_RAIN_THUNDERSTORM, COORD_EVENT_WEATHER_FOG_HORIZONTAL,
  COORD_EVENT_WEATHER_FOG_DIAGONAL, COORD_EVENT_WEATHER_VOLCANIC_ASH, COORD_EVENT_WEATHER_SANDSTORM,
  COORD_EVENT_WEATHER_SHADE, COORD_EVENT_WEATHER_DROUGHT, COORD_EVENT_WEATHER_ROUTE119_CYCLE,
  COORD_EVENT_WEATHER_ROUTE123_CYCLE,
} from '../include/constants/weather';

interface CoordEventWeather {
  coordEventWeather: number;
  func: () => void;
}

/** 1:1 decomp `CoordEventWeather_Clouds` (coord_event_weather.c:43). */
function CoordEventWeather_Clouds(): void { SetWeather(WEATHER_SUNNY_CLOUDS); }
/** 1:1 decomp `CoordEventWeather_Sunny`. */
function CoordEventWeather_Sunny(): void { SetWeather(WEATHER_SUNNY); }
/** 1:1 decomp `CoordEventWeather_Rain`. */
function CoordEventWeather_Rain(): void { SetWeather(WEATHER_RAIN); }
/** 1:1 decomp `CoordEventWeather_Snow`. */
function CoordEventWeather_Snow(): void { SetWeather(WEATHER_SNOW); }
/** 1:1 decomp `CoordEventWeather_Thunderstorm`. */
function CoordEventWeather_Thunderstorm(): void { SetWeather(WEATHER_RAIN_THUNDERSTORM); }
/** 1:1 decomp `CoordEventWeather_HorizontalFog`. */
function CoordEventWeather_HorizontalFog(): void { SetWeather(WEATHER_FOG_HORIZONTAL); }
/** 1:1 decomp `CoordEventWeather_DiagonalFog`. */
function CoordEventWeather_DiagonalFog(): void { SetWeather(WEATHER_FOG_DIAGONAL); }
/** 1:1 decomp `CoordEventWeather_Ash`. */
function CoordEventWeather_Ash(): void { SetWeather(WEATHER_VOLCANIC_ASH); }
/** 1:1 decomp `CoordEventWeather_Sandstorm`. */
function CoordEventWeather_Sandstorm(): void { SetWeather(WEATHER_SANDSTORM); }
/** 1:1 decomp `CoordEventWeather_Shade`. */
function CoordEventWeather_Shade(): void { SetWeather(WEATHER_SHADE); }
/** 1:1 decomp `CoordEventWeather_Drought`. */
function CoordEventWeather_Drought(): void { SetWeather(WEATHER_DROUGHT); }
/** 1:1 decomp `CoordEventWeather_Route119Cycle`. */
function CoordEventWeather_Route119Cycle(): void { SetWeather(WEATHER_ROUTE119_CYCLE); }
/** 1:1 decomp `CoordEventWeather_Route123Cycle`. */
function CoordEventWeather_Route123Cycle(): void { SetWeather(WEATHER_ROUTE123_CYCLE); }

/** 1:1 decomp `sCoordEventWeatherFuncs[]` (coord_event_weather.c:26). */
const sCoordEventWeatherFuncs: ReadonlyArray<CoordEventWeather> = [
  { coordEventWeather: COORD_EVENT_WEATHER_SUNNY_CLOUDS, func: CoordEventWeather_Clouds },
  { coordEventWeather: COORD_EVENT_WEATHER_SUNNY, func: CoordEventWeather_Sunny },
  { coordEventWeather: COORD_EVENT_WEATHER_RAIN, func: CoordEventWeather_Rain },
  { coordEventWeather: COORD_EVENT_WEATHER_SNOW, func: CoordEventWeather_Snow },
  { coordEventWeather: COORD_EVENT_WEATHER_RAIN_THUNDERSTORM, func: CoordEventWeather_Thunderstorm },
  { coordEventWeather: COORD_EVENT_WEATHER_FOG_HORIZONTAL, func: CoordEventWeather_HorizontalFog },
  { coordEventWeather: COORD_EVENT_WEATHER_FOG_DIAGONAL, func: CoordEventWeather_DiagonalFog },
  { coordEventWeather: COORD_EVENT_WEATHER_VOLCANIC_ASH, func: CoordEventWeather_Ash },
  { coordEventWeather: COORD_EVENT_WEATHER_SANDSTORM, func: CoordEventWeather_Sandstorm },
  { coordEventWeather: COORD_EVENT_WEATHER_SHADE, func: CoordEventWeather_Shade },
  { coordEventWeather: COORD_EVENT_WEATHER_DROUGHT, func: CoordEventWeather_Drought },
  { coordEventWeather: COORD_EVENT_WEATHER_ROUTE119_CYCLE, func: CoordEventWeather_Route119Cycle },
  { coordEventWeather: COORD_EVENT_WEATHER_ROUTE123_CYCLE, func: CoordEventWeather_Route123Cycle },
];

/** 1:1 decomp `DoCoordEventWeather(u8 coordEventWeather)` (coord_event_weather.c:108). */
export function DoCoordEventWeather(coordEventWeather: number): void {
  for (let i = 0; i < sCoordEventWeatherFuncs.length; i++) {
    if (sCoordEventWeatherFuncs[i].coordEventWeather === coordEventWeather) {
      sCoordEventWeatherFuncs[i].func();
      return;
    }
  }
}

// Registers the dispatcher with script-runtime (TryRunCoordEventScript). The weather coord
// event arrives with `trigger` = string "COORD_EVENT_WEATHER_*" → we resolve it to an id
// via the weather-data module (resolveDecompConstant does NOT know these constants).
setDoCoordEventWeatherHook((coordEventWeather) => {
  const id = typeof coordEventWeather === 'number'
    ? coordEventWeather
    : ((WeatherConstants as unknown as Record<string, number>)[coordEventWeather] ?? 0);
  DoCoordEventWeather(id);
});
